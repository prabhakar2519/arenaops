import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {navigationConfigURL} from './presentation-fixture.mjs';
const nav=await import(navigationConfigURL);

const base={owner:false,manager:false,staff:false,coach:false,restricted:false,recreation:true,training:false,academyEligible:false,businessOverview:false,financials:false,viewProfile:false,coachPermissions:[]};
const ctx=over=>({...base,...over});
const STAFF_DEFAULTS=['SESSION_START','SESSION_STOP','SESSION_PAUSE','FACILITY_TRANSFER','MANAGE_BOOKINGS','CUSTOMER_CHECKIN','VIEW_BILLS','COLLECT_PAYMENTS','VIEW_UNSETTLED','CUSTOMER_SEARCH','MEMBERSHIP_VERIFY'];
const staff=over=>ctx({staff:true,floorPermissions:STAFF_DEFAULTS,...over});
const owner=over=>ctx({owner:true,businessOverview:true,financials:true,viewProfile:true,...over});
const groups=c=>nav.buildNavigation(c);
const tree=c=>Object.fromEntries(groups(c).map(g=>[g.label,g.items.map(i=>i.label)]));
const ids=c=>groups(c).flatMap(g=>g.items.map(i=>i.id));
const mobile=c=>nav.mobilePrimary(c).map(i=>i.mobileLabel||i.label);
const TRAINING_IDS=['training-dashboard','students','batches','attendance','coach-batches','coach-students'];
const RECREATION_IDS=['live-floor','session-history','bookings','check-ins','customers'];

test('snooker recreational club owner sees the finalized recreational hierarchy without training items',()=>{
 assert.deepEqual(tree(owner({})),{
  'Dashboard':['Business Overview','Live Floor','Action Centre','Reports & Analytics'],
  'Operations':['Session History','Bookings & Reservations','Check-ins'],
  'Customers & Memberships':['Customers','Memberships'],
  'Setup & Management':['Business Profile','Sports & Activities','Facilities & Resources','Staff & Coaches'],
  'Finance Centre':['Finance Centre'],
  'Subscription & Billing':['Subscription & Billing']
 });
 for(const id of TRAINING_IDS)assert.equal(ids(owner({})).includes(id),false,id);
 // Even an eligible academy hides training until a training sport is enabled.
 for(const id of TRAINING_IDS)assert.equal(ids(owner({academyEligible:true})).includes(id),false,id);
});

test('Session History is owned by Operations and bookings/memberships have distinct ownership',()=>{
 const g=groups(owner({}));
 assert.equal(g.find(x=>x.id==='dashboard').items.some(i=>i.id==='session-history'),false);
 assert.equal(g.find(x=>x.id==='operations').items.some(i=>i.id==='session-history'),true);
 const bookings=g.flatMap(x=>x.items).find(i=>i.id==='bookings'),memberships=g.find(x=>x.id==='people').items.find(i=>i.id==='memberships');
 assert.equal(bookings.label,'Bookings & Reservations');assert.deepEqual(memberships.queryParams,{tab:'MEMBERSHIPS'});
});

test('training-only academy hides recreation and relabels the people group',()=>{
 const c=owner({recreation:false,training:true,academyEligible:true});
 const t=tree(c);
 assert.deepEqual(t['Dashboard'],['Business Overview','Training Dashboard','Action Centre','Reports & Analytics']);
 assert.deepEqual(t['Students & Memberships'],['Students','Memberships']);
 assert.deepEqual(t['Operations'],['Training & Batches','Attendance']);
 for(const id of RECREATION_IDS)assert.equal(ids(c).includes(id),false,id);
 assert.equal(groups(c).find(g=>g.id==='people').items.find(i=>i.id==='memberships').path,'/academy/memberships');
 assert.deepEqual(mobile(c),['Home','Training','Students','Finance']);
});

test('mixed multi-sport business shows both capability groups once',()=>{
 const c=owner({training:true,academyEligible:true});
 const t=tree(c);
 assert.deepEqual(t['Customers & Memberships'],['Customers','Students','Memberships']);
 for(const id of [...TRAINING_IDS.filter(i=>!i.startsWith('coach-')),...RECREATION_IDS])assert.equal(ids(c).includes(id),true,id);
 assert.equal(new Set(groups(c).map(g=>g.label)).size,groups(c).length);
 assert.deepEqual(mobile(c),['Home','Live Floor','Bookings','Finance']);
});

test('standard manager without financial or overview grants sees no finance, reports or billing',()=>{
 const c=ctx({manager:true,academyEligible:true});
 for(const id of ['finance','reports','billing','overview'])assert.equal(ids(c).includes(id),false,id);
 assert.equal(ids(c).includes('memberships'),false,'recreational memberships require financial authority');
 assert.deepEqual(mobile(c),['Live Floor','Bookings','Check-in','History']);
 assert.deepEqual(mobile(ctx({manager:true,academyEligible:true,training:true})),['Live Floor','Bookings','Training','Students']);
 const full=ctx({manager:true,businessOverview:true,financials:true});
 assert.deepEqual(mobile(full),['Home','Live Floor','Bookings','Finance']);
});

test('recreational staff get floor operations only and a Live Floor first mobile bar',()=>{
 const c=staff();
 assert.deepEqual(tree(c),{'Dashboard':['Live Floor','Action Centre'],'Operations':['Session History','Bookings & Reservations','Check-ins'],'Customers & Memberships':['Customers','Memberships']});
 assert.deepEqual(mobile(c),['Live Floor','Bookings','Actions']);
 assert.equal(nav.homePath(c,'/academy/dashboard'),'/academy/dashboard');
 for(const id of ['overview','finance','reports','staff','setup','billing','sports','coach-batches'])assert.equal(ids(c).includes(id),false,id);
});

test('staff navigation follows owner overrides: revoked items disappear and empty groups are hidden',()=>{
 const noCustomers=staff({floorPermissions:STAFF_DEFAULTS.filter(p=>!['CUSTOMER_SEARCH','MEMBERSHIP_VERIFY'].includes(p))});
 assert.equal(tree(noCustomers)['Customers & Memberships'],undefined);
 const noCheckin=staff({floorPermissions:STAFF_DEFAULTS.filter(p=>p!=='CUSTOMER_CHECKIN')});
 assert.equal(ids(noCheckin).includes('check-ins'),false);assert.equal(ids(noCheckin).includes('live-floor'),true);
 const bookingsOnly=staff({floorPermissions:['MANAGE_BOOKINGS']});
 assert.deepEqual(ids(bookingsOnly),['bookings']);
 assert.deepEqual(groups(staff({floorPermissions:[]})),[]);
});

test('staff with reception QR scanning stay in the staff workspace, never the coaching workspace',()=>{
 const c=staff({coachPermissions:['SCAN_ATTENDANCE']});
 assert.equal(ids(c).includes('live-floor'),true);
 for(const id of ['overview','coach-batches','coach-schedule'])assert.equal(ids(c).includes(id),false,id);
 assert.equal(nav.homePath(c,'/academy/coaching'),'/academy/dashboard');
});

test('coach sees assigned training workspace, no recreation, and Batches/Attendance/Students bar',()=>{
 const c=ctx({coach:true,training:true,academyEligible:true});
 const t=tree(c);
 assert.deepEqual(t['Dashboard'],['Coaching Overview','Training Dashboard','Action Centre']);
 assert.deepEqual(t['Operations'],['My Schedule','My Batches','Attendance','Training History']);
 assert.deepEqual(t['Customers & Memberships'],['My Students']);
 for(const id of [...RECREATION_IDS,'finance','billing','setup','reports'])assert.equal(ids(c).includes(id),false,id);
 assert.deepEqual(mobile(c),['Home','Batches','Attendance','Students']);
});

test('coach with granular facility and booking permissions gains only those operations',()=>{
 const c=ctx({coach:true,training:true,academyEligible:true,coachPermissions:['FACILITY_OPERATIONS','MANAGE_BOOKINGS']});
 for(const id of ['live-floor','bookings','check-ins','session-history'])assert.equal(ids(c).includes(id),true,id);
 for(const id of ['customers','finance','reports','staff'])assert.equal(ids(c).includes(id),false,id);
 const bookingsOnly=ctx({coach:true,coachPermissions:['MANAGE_BOOKINGS']});
 assert.equal(ids(bookingsOnly).includes('bookings'),true);assert.equal(ids(bookingsOnly).includes('live-floor'),false);
});

test('restricted accounts keep only owner subscription renewal; others get no operational navigation',()=>{
 assert.deepEqual(tree(owner({restricted:true,training:true,academyEligible:true})),{'Subscription & Billing':['Subscription & Billing']});
 assert.deepEqual(groups(ctx({manager:true,financials:true,restricted:true})),[]);
 assert.equal(nav.homePath(owner({restricted:true}),'/academy/overview'),'/billing');
});

test('mobile bar never exceeds four destinations plus More, for every role and business model',()=>{
 for(const role of [{owner:true},{manager:true},{staff:true,floorPermissions:STAFF_DEFAULTS},{coach:true}])for(const model of [{},{training:true,academyEligible:true},{recreation:false,training:true,academyEligible:true}])for(const grants of [{},{businessOverview:true,financials:true,viewProfile:true}]){
  const c=ctx({...role,...model,...grants});const primary=nav.mobilePrimary(c);
  assert.ok(primary.length<=nav.MAX_MOBILE_PRIMARY);
  const all=ids(c);for(const i of primary)assert.ok(all.includes(i.id),'mobile items come from the same authorized tree');
  assert.equal(new Set(primary.map(i=>i.path+JSON.stringify(i.queryParams||{}))).size,primary.length,'no duplicate destinations');
 }
});

test('parent groups disappear when no child remains',()=>{
 for(const c of [ctx({}),staff(),ctx({coach:true})])for(const g of groups(c))assert.ok(g.items.length>0,g.id);
 assert.deepEqual(groups(ctx({})),[],'a user without roles or floor permissions gets no workspace links');
});

test('active item resolution prefers the most specific deep link',()=>{
 const g=groups(owner({training:true,academyEligible:true}));
 assert.equal(nav.activeItemId(g,'/academy/dashboard'),'live-floor');
 assert.equal(nav.activeItemId(g,'/academy/dashboard?view=CHECKINS'),'check-ins');
 assert.equal(nav.activeItemId(g,'/academy/dashboard?view=RUNNING'),'live-floor');
 assert.equal(nav.activeItemId(g,'/academy/actions'),'action-centre');
 assert.equal(nav.activeItemId(g,'/academy/training'),'training-dashboard');
 assert.equal(nav.activeItemId(g,'/academy/students/42?section=memberships'),'students');
 assert.equal(nav.activeItemId(g,'/academy/sports/5/configure'),'sports');
 assert.equal(nav.activeItemId(g,'/academy/unknown'),null);
 const coach=groups(ctx({coach:true,training:true,academyEligible:true}));
 assert.equal(nav.activeItemId(coach,'/academy/coaching'),'overview');
 assert.equal(nav.activeItemId(coach,'/academy/coaching?view=batches'),'coach-batches');
});

test('home path keeps authorized landing and falls back without exposing unauthorized pages',()=>{
 assert.equal(nav.homePath(owner({}),'/academy/overview'),'/academy/overview');
 assert.equal(nav.homePath(staff(),'/academy/overview'),'/academy/dashboard');
 assert.equal(nav.homePath(staff(),'/academy/coaching'),'/academy/dashboard','staff are never sent to the coaching workspace');
 assert.equal(nav.homePath(ctx({coach:true,training:true,academyEligible:true}),'/academy/coaching'),'/academy/coaching');
 assert.equal(nav.homePath(ctx({manager:true,recreation:false,training:true,academyEligible:true}),'/academy/dashboard'),'/academy/training');
});

test('unfinished destinations stay out of navigation and are documented',()=>{
 const labels=groups(owner({training:true,academyEligible:true})).flatMap(g=>[g.label,...g.items.map(i=>i.label)]);
 for(const pending of ['Business Settings','Help & Support'])assert.equal(labels.includes(pending),false,pending);
 assert.ok(nav.PENDING_DESTINATIONS.some(p=>p.label==='Business Settings'));
});

test('desktop and mobile navigation render from the shared configuration only',()=>{
 const source=fs.readFileSync(new URL('../src/app/sidebar/sidebar.component.ts',import.meta.url),'utf8');
 assert.match(source,/buildNavigation\(context\)/);assert.match(source,/mobilePrimary\(context,groups\)/);
 assert.doesNotMatch(source,/routerLink="\/academy\/(bookings|history|customers|students|memberships|staff|finance)"/,'no hardcoded business destinations');
 assert.match(source,/aria-label="Mobile navigation"/);assert.match(source,/arenaops-back/);
});
