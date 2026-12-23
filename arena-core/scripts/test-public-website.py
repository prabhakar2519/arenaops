#!/usr/bin/env python3
"""Local disposable PostgreSQL test; uses only intended datasource keys, never identity credentials."""
import os,pathlib,re,subprocess,json,sys
root=pathlib.Path(__file__).resolve().parents[1]
if os.environ.get('DOCKER_HOST') not in (None,'','unix:///var/run/docker.sock'):raise SystemExit('Local Docker only')
ctx=json.loads(subprocess.check_output(['docker','context','inspect']))[0]
if ctx['Endpoints']['docker']['Host']!='unix:///var/run/docker.sock':raise SystemExit('Local Docker only')
env=dict(os.environ);config=(root/'src/main/resources/application-dev.yaml').read_text()
for key in ['USERNAME','PASSWORD','SCHEMA']:
 match=re.search(r'^ARENA_DB_'+key+r':\s*([^\n]+)',config,re.M)
 env['ARENA_WEBSITE_DB_'+key]=env.get('ARENA_DB_'+key) or match.group(1).strip().strip('\'"')
db='arena_demo_rehearsal_website_'+__import__('datetime').datetime.now().strftime('%Y%m%d%H%M%S')
# A fresh independent database avoids changing any local academy or previous rehearsal snapshot.
subprocess.run(['docker','exec','dev-postgres','createdb','-U',env['ARENA_WEBSITE_DB_USERNAME'],'--template=arena_demo_rehearsal_verified_20261215',db],check=True)
env.update(ARENA_WEBSITE_TEST_RUN='LOCAL_ONLY',ARENA_WEBSITE_TEST_DATABASE=db,JAVA_HOME='/usr/lib/jvm/jdk-17.0.17')
print('Disposable database:',db,flush=True)
log=root/'artifacts/website-postgres-test.log';log.parent.mkdir(exist_ok=True)
with log.open('w') as f:result=subprocess.run(['mvn','--offline','--batch-mode','-Dtest=WebsitePostgresTest','test'],cwd=root,env=env,stdout=f,stderr=subprocess.STDOUT)
print('Result:',result.returncode,'Log:',log,flush=True)
sys.exit(result.returncode)
