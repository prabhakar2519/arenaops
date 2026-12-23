import {presentationAliases} from './presentation-fixture.mjs';
import '@angular/compiler';
import assert from 'node:assert/strict';import {test} from 'node:test';import fs from 'node:fs';import {createRequire} from 'node:module';import {pathToFileURL} from 'node:url';import ts from 'typescript';
import {createEnvironmentInjector,runInInjectionContext} from '@angular/core';import {of,throwError} from 'rxjs';
const require=createRequire(import.meta.url);
const facilityOperationsURL='data:text/javascript,'+encodeURIComponent('export class FacilityOperationsApi {} export const DEFAULT_OPERATIONS={upcomingMinutes:60};');
const {FacilityOperationsApi}=await import(facilityOperationsURL);
async function load(path,aliases={}){aliases={...presentationAliases,'../play/facility-operations.service':facilityOperationsURL,...aliases};let code=ts.transpileModule(fs.readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022,experimentalDecorators:true}}).outputText;code=code.replace(/from ['"]([^'"]+)['"]/g,(_m,name)=>`from '${aliases[name]||pathToFileURL(require.resolve(name)).href}'`);const url='data:text/javascript;base64,'+Buffer.from(code).toString('base64');return {url,module:await import(url)};}
const dummy=name=>'data:text/javascript;base64,'+Buffer.from(`export class ${name} {}`).toString('base64');
const authURL=dummy('AuthService'),sessionURL=dummy('RunningSessionsService'),trainingURL=dummy('TrainingService'),opsURL=dummy('AcademyOperationsService');
const {AuthService}=await import(authURL),{RunningSessionsService}=await import(sessionURL),{TrainingService}=await import(trainingURL),{AcademyOperationsService}=await import(opsURL);
const model=await load('../src/app/sessions/report-model.ts');const {reportRange,buildReport,reportWorkbook}=model.module;
const errors=await load('../src/app/api-error.ts');
const reports=await load('../src/app/sessions/reports.component.ts',{'../services/auth':authURL,'./running-sessions.service':sessionURL,'./report-model':model.url,'../api-error':errors.url});
const overdueHelper=await load('../src/app/sessions/badminton-overdue.ts');
const information=await load('../src/app/sessions/dashboard-information.service.ts',{'./badminton-overdue':overdueHelper.url,'../services/auth':authURL,'./running-sessions.service':sessionURL,'../training/training.service':trainingURL,'../students/academy-operations.service':opsURL});
const row=(id,extra={})=>({id,facilityId:1,facilityName:'E1',facilityCode:'E1',sport:'Snooker',facilityType:'ENGLISH',startedAt:'2026-10-30T10:00:00',status:'STOPPED',durationSeconds:1800,totalAmount:30,paidAmount:10,outstandingAmount:20,...extra});
test('SPMS period selection handles Monday weeks, month boundaries and leap years',()=>{assert.deepEqual(reportRange('2026-11-01','WEEKLY'),{from:'2026-10-26',to:'2026-11-01'});assert.deepEqual(reportRange('2024-02-15','MONTHLY'),{from:'2024-02-01',to:'2024-02-29'});assert.throws(()=>reportRange('2026-02-31','DAILY'));});
test('reports preserve stored charges and debt, exclude cancellations from totals and separate sports',()=>{const r=buildReport([row(1),row(2,{status:'CANCELLED',totalAmount:999,paidAmount:999,outstandingAmount:0}),row(3,{sport:'Badminton',facilityId:2,reservedStart:'2026-10-30T10:00:00'})],'2026-10-30','2026-10-30','DAILY');assert.equal(r.revenue,60);assert.equal(r.paid,20);assert.equal(r.pending,40);assert.equal(r.hours,1);assert.equal(r.sessionCount,2);assert.equal(r.reservedClosed,1);assert.equal(r.facilityStats.length,2);assert.equal(r.trend[10].sessionCount,2);assert.equal(buildReport(r.sessions,r.from,r.to,'DAILY','Badminton').sessionCount,1);});
test('Excel XML export escapes text and stores formula-looking names as strings',()=>{const r=buildReport([row(1,{playerName:'=HYPERLINK("x") <&>'})],'2026-10-30','2026-10-30','DAILY');const xml=reportWorkbook(r);assert.match(xml,/ss:Name="Facility performance"/);assert.match(xml,/<Data ss:Type="String">=HYPERLINK\(&quot;x&quot;\) &lt;&amp;&gt;<\/Data>/);assert.doesNotMatch(xml,/ss:Formula/);});
test('report fetches all history pages and sums cents without truncating the period',()=>{const pages=[];const injector=createEnvironmentInjector([{provide:FacilityOperationsApi,useValue:{context:()=>of({policies:[],notices:[],canOperate:false}),utilization:()=>of([])}},{provide:AuthService,useValue:{academyContextValue:{timezone:'Asia/Kolkata'}}},{provide:RunningSessionsService,useValue:{collections:()=>of([]),history:params=>{pages.push(params.page);return of({content:[row(params.page,{totalAmount:.1,paidAmount:.1,outstandingAmount:0})],totalPages:3,totalElements:3});}}}]);const value=runInInjectionContext(injector,()=>new reports.module.ReportsComponent());value.generate();assert.deepEqual(pages,[0,1,2]);assert.equal(value.report.revenue,.3);assert.equal(value.report.sessionCount,3);value.ngOnDestroy();injector.destroy();});
function info(role='OWNER',eligible=true,failRoster=false){let reads=0;const injector=createEnvironmentInjector([{provide:FacilityOperationsApi,useValue:{context:()=>of({policies:[],notices:[],canOperate:false}),utilization:()=>of([])}},{provide:AuthService,useValue:{hasRole:r=>r===role,academyContextValue:{eligible,timezone:'Asia/Kolkata'}}},{provide:RunningSessionsService,useValue:{inbox:()=>of({canApprove:false,requests:[]}),dashboard:()=>{reads++;return of({running:[],recent:[],facilities:[],reserved:[]});}}},{provide:TrainingService,useValue:{all:()=>{reads++;return of([{status:'ACTIVE',coachIds:[]},{status:'INACTIVE',coachIds:[]}]);}}},{provide:AcademyOperationsService,useValue:{sessions:()=>{reads++;return of([{id:1,status:'SCHEDULED'}]);},summary:()=>of({overdueCharges:1}),sessionStudents:()=>failRoster?throwError(()=>({status:503})):of([{status:'PROVISIONAL'},{status:'NOT_RECORDED'}])}}]);const value=runInInjectionContext(injector,()=>new information.module.DashboardInformationService());return {value,injector,reads:()=>reads};}
test('academy summaries and actionable alerts derive from existing records',()=>{const {value,injector}=info();value.setFacilitySnapshot({recent:[row(1,{status:'UNCONFIRMED'})],facilities:[{active:true,configured:false}],reserved:[]});assert.equal(value.training().activeBatches,1);assert.equal(value.training().recordedSessions,1);assert.equal(value.training().recordedEntries,1);assert.equal(value.training().expectedEntries,2);assert.equal(value.alerts().length,5);assert(value.alerts().every(a=>a.path.startsWith('/academy/')));value.reset();injector.destroy();});
test('staff have no management notifications and clubs do not load academy training',()=>{for(const [role,eligible] of [['STAFF',true],['OWNER',false]]){const {value,injector,reads}=info(role,eligible);value.setFacilitySnapshot({recent:[],facilities:[],reserved:[]});assert.equal(value.training(),null);assert.equal(reads(),0);value.reset();injector.destroy();}});
test('failed attendance loading is unavailable rather than a misleading zero count',()=>{const {value,injector}=info('MANAGER',true,true);value.setFacilitySnapshot({recent:[],facilities:[],reserved:[]});assert.equal(value.training().attendanceAvailable,false);assert.equal(value.loading(),false);value.reset();injector.destroy();});

test('read notifications remain unresolved actions; changed records and recurrence become unread',()=>{const {value,injector}=info('OWNER',false);const snapshot=ids=>({recent:[],facilities:[],reserved:[],unsettled:ids.map(id=>row(id))});value.setFacilitySnapshot(snapshot([1,2]));assert.equal(value.attentionCount(),2);assert.equal(value.unreadAlerts().length,1);value.markAllRead();assert.equal(value.unreadAlerts().length,0);assert.equal(value.alerts().length,1);assert.equal(value.attentionCount(),2);value.setFacilitySnapshot(snapshot([3,4]));assert.equal(value.unreadAlerts().length,1);value.markAllRead();value.setFacilitySnapshot(snapshot([]));assert.equal(value.alerts().length,0);value.setFacilitySnapshot(snapshot([3,4]));assert.equal(value.unreadAlerts().length,1);value.reset();injector.destroy();});
test('read state persists by signed-in account in this browser without storing customer details',()=>{const old=globalThis.localStorage;const storage=new Map();globalThis.localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};try{const {value,injector}=info('OWNER',false);const auth=injector.get(AuthService);auth.currentUserValue={username:'Owner-A'};const snapshot={recent:[],facilities:[],reserved:[],unsettled:[row(8)]};value.setFacilitySnapshot(snapshot);value.markAllRead();value.reset();value.setFacilitySnapshot(snapshot);assert.equal(value.unreadAlerts().length,0);assert.equal(value.alerts().length,1);auth.currentUserValue={username:'Owner-B'};value.reset();value.setFacilitySnapshot(snapshot);assert.equal(value.unreadAlerts().length,1);assert(!JSON.stringify([...storage]).includes('playerName'));value.reset();injector.destroy();}finally{globalThis.localStorage=old;}});
test('transient refresh failure does not imply pending approvals or attendance issues were resolved',()=>{const {value,injector}=info();value.setFacilitySnapshot({recent:[],facilities:[],reserved:[]});assert(value.training().provisional>0);const before=value.training();injector.get(TrainingService).all=()=>throwError(()=>({status:503}));value.refreshTraining(true);assert.equal(value.training(),before);assert.ok(value.error());value.approvals.set(2);injector.get(RunningSessionsService).inbox=()=>throwError(()=>({status:503}));value.setFacilitySnapshot({recent:[],facilities:[],reserved:[]});assert.equal(value.approvals(),2);assert(value.alerts().some(a=>a.id==='discount-approvals'));value.reset();injector.destroy();});
test('authorization denial clears cached approval and training data rather than retaining it',()=>{const {value,injector}=info();value.setFacilitySnapshot({recent:[],facilities:[],reserved:[]});assert(value.training());injector.get(TrainingService).all=()=>throwError(()=>({status:403}));value.refreshTraining(true);assert.equal(value.training(),null);value.approvals.set(3);injector.get(RunningSessionsService).inbox=()=>throwError(()=>({status:403}));value.setFacilitySnapshot({recent:[],facilities:[],reserved:[]});assert.equal(value.approvals(),0);value.reset();injector.destroy();});

test('reading one notification hides only its unread category and preserves operational records',()=>{
 const {value,injector}=info('OWNER',false);
 const snapshot={recent:[],reserved:[],unsettled:[row(1),row(2)],facilities:[{id:9,active:true,configured:false}]};
 value.setFacilitySnapshot(snapshot);
 assert.equal(value.unreadAttentionCount(),3);
 value.markRead(value.alerts().find(a=>a.id==='unsettled'));
 assert.deepEqual(value.unreadAlerts().map(a=>a.id),['configuration']);
 assert.equal(value.unreadAttentionCount(),1);
 assert.equal(value.attentionCount(),3);
 assert.equal(value.facility().unsettled.length,2);
 value.setFacilitySnapshot(snapshot);
 assert.deepEqual(value.unreadAlerts().map(a=>a.id),['configuration']);
 value.markRead(value.alerts().find(a=>a.id==='configuration'));
 assert.equal(value.unreadAlerts().length,0);
 assert.equal(value.unreadAttentionCount(),0);
 value.reset();injector.destroy();
});

test('badminton alert starts precisely five minutes after booked end and clears on extension or stop',()=>{
 const {overdueBadminton}=overdueHelper.module;
 const s={id:1,status:'STARTED',catalogueCode:'BADMINTON',plannedEndAt:'2026-11-12T12:00:30'};
 assert.equal(overdueBadminton([s],'2026-11-12T12:00:29').length,0);
 assert.equal(overdueBadminton([s],'2026-11-12T12:00:30').length,1);
 assert.equal(overdueBadminton([{...s,plannedEndAt:'2026-11-12T13:00:30'}],'2026-11-12T12:00:30').length,0);
 assert.equal(overdueBadminton([{...s,status:'STOPPED'}],'2026-11-12T12:00:30').length,0);
 assert.equal(overdueBadminton([{...s,plannedEndAt:null}],'2026-11-12T12:00:30').length,0);
 assert.equal(overdueBadminton([{...s,catalogueCode:'SNOOKER'}],'2026-11-12T12:00:30').length,0);
});
test('badminton overdue notification uses normal unread state and clears when extended',()=>{
 const {value,injector}=info('OWNER',false);const end=overdueHelper.module.academyTimestamp(Date.now()-6*60000,'Asia/Kolkata');
 const s={id:3,status:'STARTED',catalogueCode:'BADMINTON',plannedEndAt:end};
 value.setFacilitySnapshot({running:[s],recent:[],reserved:[],facilities:[]});
 assert.equal(value.alerts()[0].id,'badminton-overtime');value.markAllRead();assert.equal(value.unreadAlerts().length,0);
 value.setFacilitySnapshot({running:[{...s,plannedEndAt:overdueHelper.module.academyTimestamp(Date.now()+60000,'Asia/Kolkata')}],recent:[],reserved:[],facilities:[]});assert.equal(value.alerts().length,0);
 value.setFacilitySnapshot({running:[s],recent:[],reserved:[],facilities:[]});assert.equal(value.unreadAlerts().length,1);injector.destroy();
});
