#!/usr/bin/env python3
"""Explicit local-only entry point. Credentials never enter arguments, logs or manifests."""
import argparse,os,re,subprocess,sys,pathlib,hashlib,json,datetime
ROOT=pathlib.Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser();p.add_argument('--academy-id',type=int,required=True);p.add_argument('--owner',required=True);p.add_argument('--database',required=True);p.add_argument('--mode',choices=['dry-run','apply','verify'],default='dry-run');p.add_argument('--run-id',default='fusion-demo-v1');p.add_argument('--seed',type=int,default=20261214);p.add_argument('--students',type=int,default=72);p.add_argument('--history-days',type=int,default=90);p.add_argument('--future-days',type=int,default=30);p.add_argument('--output',type=pathlib.Path,default=ROOT/'artifacts/demo-academy1');a=p.parse_args()
if a.database!='arena_dev' and not re.fullmatch(r'arena_demo_rehearsal_[a-z0-9_]+',a.database):p.error('Only arena_dev or an explicitly named local rehearsal database is permitted.')
if not re.fullmatch(r'[a-z0-9-]{1,32}',a.run_id) or not 60<=a.students<=80 or not 30<=a.history_days<=90 or not 1<=a.future_days<=30:p.error('Invalid run identifier or bounded data volume.')
if os.environ.get('DOCKER_HOST') not in (None,'','unix:///var/run/docker.sock'):p.error('Remote Docker hosts are prohibited.')
context=json.loads(subprocess.check_output(['docker','context','inspect'],text=True))[0]
if context['Endpoints']['docker']['Host']!='unix:///var/run/docker.sock':p.error('A local Unix-socket Docker context is required.')
ports=json.loads(subprocess.check_output(['docker','inspect','--format','{{json .HostConfig.PortBindings}}','dev-postgres'],text=True))
if {'HostIp':'127.0.0.1','HostPort':'5432'} not in ports.get('5432/tcp',[]):p.error('Expected local-only development PostgreSQL binding was not found.')
a.output=a.output.resolve();a.output.mkdir(parents=True,exist_ok=True);os.chmod(a.output,0o700)
env=dict(os.environ);local=(ROOT/'src/main/resources/application-dev.yaml').read_text()
for key in ['ARENA_DB_USERNAME','ARENA_DB_PASSWORD','ARENA_DB_SCHEMA']:
 value=env.get(key) or re.search(r'^'+key+r':\s*([^\n]+)',local,re.M).group(1).strip().strip("'\"");env['ARENA_DEMO_'+key.removeprefix('ARENA_')]=value
for key,value in vars(a).items():env['ARENA_DEMO_'+key.upper().replace('-','_')]=str(value)
env['ARENA_DEMO_RUN']='LOCAL_ONLY';env['JAVA_HOME']='/usr/lib/jvm/jdk-17.0.17' if pathlib.Path('/usr/lib/jvm/jdk-17.0.17/bin/java').exists() else env['JAVA_HOME']
if a.mode=='apply':
 stamp=datetime.datetime.now().strftime('%Y%m%dT%H%M%S');backup=a.output/(a.database+'-before-'+stamp+'.dump')
 with backup.open('wb') as f:subprocess.run(['docker','exec','dev-postgres','pg_dump','-U',env['ARENA_DEMO_DB_USERNAME'],'-d',a.database,'--format=custom','--no-owner','--no-acl'],stdout=f,check=True)
 with backup.open('rb') as f:subprocess.run(['docker','exec','-i','dev-postgres','pg_restore','--list'],stdin=f,stdout=subprocess.DEVNULL,check=True)
 os.chmod(backup,0o600);digest=hashlib.sha256(backup.read_bytes()).hexdigest();(backup.with_suffix('.sha256')).write_text(digest+'  '+backup.name+'\n');env['ARENA_DEMO_BACKUP']=str(backup);print('Verified pre-population archive:',backup.name,'sha256:',digest,flush=True)
cmd=['mvn','--batch-mode','-Dtest=AcademyDemoPopulationTest','test']
log=a.output/(a.database+'-'+a.mode+'.log');print('Running local',a.mode,'for academy',a.academy_id,'owner',a.owner,'database',a.database,flush=True)
with log.open('w') as f:r=subprocess.run(cmd,cwd=ROOT,env=env,stdout=f,stderr=subprocess.STDOUT)
print('Execution log:',log,'exit:',r.returncode,flush=True)
import shutil
stamp=datetime.datetime.now().strftime('%Y%m%dT%H%M%S')
shutil.copyfile(log,a.output/(a.database+'-'+a.mode+'-'+stamp+'.log'))
summary=a.output/(a.database+'-'+a.mode+'-summary.json')
if r.returncode==0 and summary.exists():shutil.copyfile(summary,a.output/(a.database+'-'+a.mode+'-'+stamp+'-summary.json'))
if r.returncode==0 and a.mode=='apply':
 snapshot=a.output/(a.database+'-after-'+stamp+'.dump')
 with snapshot.open('wb') as f:subprocess.run(['docker','exec','dev-postgres','pg_dump','-U',env['ARENA_DEMO_DB_USERNAME'],'-d',a.database,'--format=custom','--no-owner','--no-acl'],stdout=f,check=True)
 with snapshot.open('rb') as f:subprocess.run(['docker','exec','-i','dev-postgres','pg_restore','--list'],stdin=f,stdout=subprocess.DEVNULL,check=True)
 os.chmod(snapshot,0o600);digest=hashlib.sha256(snapshot.read_bytes()).hexdigest();snapshot.with_suffix('.sha256').write_text(digest+'  '+snapshot.name+'\n')
 version=subprocess.check_output(['docker','exec','dev-postgres','psql','-U',env['ARENA_DEMO_DB_USERNAME'],'-d',a.database,'-Atc','show server_version'],text=True).strip()
 migration=subprocess.check_output(['docker','exec','dev-postgres','psql','-U',env['ARENA_DEMO_DB_USERNAME'],'-d',a.database,'-Atc','select id,filename from arena_dev.databasechangelog order by orderexecuted desc limit 1'],text=True).strip()
 commit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()
 dirty=subprocess.check_output(['git','status','--porcelain','--untracked-files=no'],cwd=ROOT)
 source_hash=hashlib.sha256()
 for source in sorted([ROOT/'pom.xml']+list((ROOT/'src/main/java').rglob('*.java'))+list((ROOT/'src/main/resources/db').rglob('*.xml'))):source_hash.update(str(source.relative_to(ROOT)).encode());source_hash.update(source.read_bytes())
 generator_hash=hashlib.sha256((ROOT/'scripts/demo-data.py').read_bytes()+(ROOT/'src/test/java/com/arena/core/demo/AcademyDemoPopulationTest.java').read_bytes()).hexdigest()
 manifest={'coreApplicationSourceSha256':source_hash.hexdigest(),'generatorSha256':generator_hash,'snapshot':snapshot.name,'sha256':digest,'postgresql':version,'liquibaseTip':migration,'appCommit':commit,'workingTreeStatusSha256':hashlib.sha256(dirty).hexdigest(),'workingTreeDirty':bool(dirty),'schema':env['ARENA_DEMO_DB_SCHEMA'],'tenant':a.academy_id,'owner':a.owner,'runId':a.run_id,'delivery':'No external jobs created; separately review adapters before any future SIT startup.'}
 snapshot.with_suffix('.json').write_text(json.dumps(manifest,indent=2)+'\n');print('Verified post-population snapshot:',snapshot.name,'sha256:',digest,flush=True)
sys.exit(r.returncode)
