import {test,expect} from '../fixtures/dashboard';
import type {Page} from '@playwright/test';
import fs from 'node:fs';

type Options={actionCount?:number;sports?:{id:number;name:string;sessions?:boolean;training?:boolean}[];allowed?:string[];training?:boolean;singleSport?:boolean;facilities?:number;display?:any};
const ALL=['financial','trend','sports','sources','live','utilization','training','batches','academy','staff','coaches','customers','insights'];

/** Comparable sample business used for every layout measurement (before and after builds). */
async function setup(page:Page,model:any,o:Options={}){
 await page.route('**/api/academy/actions?*',r=>r.fulfill({json:{scopeKey:'fictional:owner',asOf:'2026-11-12T12:00:00',timezone:'Asia/Kolkata',categories:['OPERATIONS'],priorities:{ALL:o.actionCount??5,URGENT:0,REVIEW:o.actionCount??5,UPCOMING:0},pendingCount:o.actionCount??5,complete:true,sources:[],items:[],total:0,page:0,size:1}}));
 const training=o.training!==false;const allowed=o.allowed||ALL.filter(w=>training||!['training','batches','academy','coaches'].includes(w));
 const sports=o.sports||(o.singleSport?[{id:11,name:'Snooker'}]:[{id:11,name:'Snooker'},{id:12,name:'Badminton'}]);
 const context:any={academyId:1,timezone:'Asia/Kolkata',role:model.role,owner:model.role==='OWNER',trainingEnabled:training,allowedWidgets:allowed,order:[...allowed],hidden:[],preferenceVersion:0,landingPage:'BUSINESS',landingPath:'/academy/overview',sports,...(o.display?{display:o.display}:{})};
 const calls:{path:string;params:URLSearchParams;method:string;body:any}[]=[];
 const count=o.facilities??6;const codes=['E1','E2','F1','F2','P1','SE1','E3','E4','F3','F4','P2','P3','SE2','SE3','E5','E6'];
 const facilities=Array.from({length:count},(_,i)=>({id:i+1,code:codes[i]||`X${i}`,name:`Table ${i+1}`,sport:'Snooker',facilityType:['ENGLISH','ENGLISH','FRENCH','FRENCH','POOL','SEMI_ENGLISH'][i%6],state:i===2?'running':i===4?'reserved':'available',...(i===2?{customer:'Live Guest',currentCharges:250}:{})}));
 const sportsRows=o.singleSport?[{sportId:11,sport:'Snooker',revenue:900,netCollections:800,completedSessions:6,reservations:2,facilityTypes:[{facilityType:'ENGLISH',revenue:500,completedSessions:3},{facilityType:'FRENCH',revenue:300,completedSessions:2},{facilityType:'POOL',revenue:100,completedSessions:1}]}]:[{sportId:11,sport:'Snooker',revenue:900,netCollections:800,completedSessions:6,reservations:2,facilityTypes:[{facilityType:'ENGLISH',revenue:600},{facilityType:'POOL',revenue:300}]},{sportId:12,sport:'Badminton',revenue:300,netCollections:250,completedSessions:3,reservations:1,facilityTypes:[{facilityType:'WOODEN',revenue:300}]}];
 const sources=o.singleSport?[{source:'Walk-in sessions',earnedRevenue:900,netCollections:800}]:[{source:'Walk-in sessions',earnedRevenue:700,netCollections:650},{source:'Reserved sessions',earnedRevenue:500,netCollections:400},{source:'Training fees',earnedRevenue:null,netCollections:900}];
 await page.route('**/api/academy/command-centre/**',route=>{const req=route.request(),url=new URL(req.url()),path=url.pathname.split('/').pop()!;let body:any;try{body=req.postDataJSON();}catch{}calls.push({path,params:url.searchParams,method:req.method(),body});const ok=(json:any)=>route.fulfill({json});
  if(path==='context')return ok(context);
  if(path==='preferences'){if(req.method()==='DELETE'){delete context.display;context.hidden=[];}else{Object.assign(context,{hidden:body.hidden,order:body.order,landingPage:body.landingPage,display:body.display});context.preferenceVersion++;}return ok(context);}
  if(path==='analytics'){const f={earnedRevenue:1200,collections:1950,netCollections:1900,completedSessions:9,advancesReceived:200,refunds:50,customerOutstanding:340,trainingFeesOutstanding:300,bookingRevenue:500,trainingFeesBilled:400,membershipContractValue:1000,earnedDefinition:'Net completed facility bills recognized at completion.'};
   const widgets:any={financial:{current:f,previous:{...f,earnedRevenue:1000,collections:1500}},trend:{current:[0,40,70,25,90,60,130,85].map((revenue,i)=>({bucket:`2026-11-12T${String(i+4).padStart(2,'0')}:00`,revenue,netCollections:i%3===0?revenue+20:revenue-10})),previous:[0,20,50,40,80,50,100,60].map((revenue,i)=>({bucket:`2026-11-11T${String(i+4).padStart(2,'0')}:00`,revenue,netCollections:revenue}))},
    sports:sportsRows,sources,utilization:{facilities:facilities.slice(0,5).map((x,i)=>({facilityId:x.id,code:x.code,name:x.name,sport:'Snooker',facilityType:x.facilityType,occupiedHours:[4.5,3,2.25,1,0.5][i]})),heatmap:[{weekday:4,hour:10,occupiedHours:2.5},{weekday:4,hour:11,occupiedHours:1.5},{weekday:4,hour:18,occupiedHours:3},{weekday:5,hour:19,occupiedHours:2}],historicalUtilizationPercent:null,capacityExplanation:'Historical capacity percentage unavailable.'},
    academy:{activeStudents:20,activeEnrollments:22,activeBatches:3,activeMemberships:4,expiringMemberships:2,renewals:null,renewalNote:'Renewal links unavailable.',enrollmentTrend:[],attendanceTrend:[]},
    staff:[{actor:'cashier',sessionsStarted:4,sessionsCompleted:2,reservationsCreated:null,paymentsRecorded:3,cash:200,upi:500,card:0,refunds:50,transfers:1,cancellations:0,discounts:1,overrides:0,approvals:0},{actor:'meera',sessionsStarted:1,sessionsCompleted:3,reservationsCreated:null,paymentsRecorded:1,cash:0,upi:300,card:100,refunds:0,transfers:0,cancellations:1,discounts:0,overrides:1,approvals:1}],
    coaches:[{coachId:8,name:'Coach Ravi',assignedBatches:1,recordedOccurrences:1,conducted:0,confirmedRegisters:0,pendingRegisters:1,confirmedPresent:0,confirmedMarks:0}],
    customers:{visits:5,uniqueCustomers:3,repeatVisits:2,returningCustomers:1,newCustomers:1,membershipCustomers:2,trend:[]},insights:['Completed service revenue increased 20% versus the comparison period.']};
   const requested=url.searchParams.get('widgets')!.split(',');return ok({widgets:Object.fromEntries(requested.filter(w=>widgets[w]!==undefined).map(w=>[w,widgets[w]])),errors:{},period:{from:'2026-11-12T00:00',to:'2026-11-12T12:00',previousFrom:'2026-11-11T00:00',previousTo:'2026-11-11T12:00',granularity:'hour'}});}
  if(path==='live'){const widgets:any={};if(allowed.includes('live'))widgets.live={activeFacilities:count,occupied:1,available:count-2,upcomingReservations:3,sports:[{sport:'Snooker',active:count,available:count-2,running:1,reserved:1,ending:0,overtime:0,conflict:0}],facilities};if(allowed.includes('financial'))widgets.liveFinancial={runningCharges:250};if(allowed.includes('training'))widgets.training={occurrences:1,completed:0,pendingRegisters:1};if(allowed.includes('batches'))widgets.batches={date:'2026-11-12',batches:[],executionNote:'Elapsed schedules are unverified.'};return ok({widgets,errors:{},trainingDay:'2026-11-12'});}
  if(path==='notifications')return ok({items:[],unread:0});
  if(url.pathname.includes('/details/'))return ok({rows:[{id:2,amount:700,recordedBy:'cashier'}],limit:100});
  return route.fulfill({status:404,json:{errorCode:'RESOURCE_NOT_FOUND'}});
 });
 await page.addInitScript(user=>localStorage.setItem('currentUser',JSON.stringify(user)),model.user());
 await page.goto('/academy/overview');await expect(page.getByRole('heading',{name:'Business Overview',exact:true})).toBeVisible();
 return {context,calls};
}
async function settled(page:Page){await expect(page.locator('.executive-kpi').first()).toBeVisible();await expect(page.getByText('Loading',{exact:false})).toHaveCount(0);await page.waitForTimeout(150);}
const fits=(page:Page)=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);

/* Height measurement: run against the saved pre-change build with E2E_BUILD_DIR and OVERVIEW_LABEL=before. */
for(const [width,height] of [[1440,900],[390,844]] as const)test(`measures Business Overview content height ${width}px`,async({page,model},info)=>{
 await page.setViewportSize({width,height});await setup(page,model);await settled(page);
 const measured=await page.evaluate(()=>({main:Math.round(document.querySelector('main.command-centre')!.getBoundingClientRect().height),document:document.documentElement.scrollHeight,viewport:innerHeight}));
 const label=process.env['OVERVIEW_LABEL']||'after';fs.mkdirSync('artifacts/business-overview',{recursive:true});
 fs.writeFileSync(`artifacts/business-overview/height-${label}-${width}-${info.project.name}.json`,JSON.stringify({label,width,...measured},null,1));
 await page.screenshot({path:`artifacts/business-overview/${label}-${width}-${info.project.name}.png`,fullPage:true});
 expect(measured.main).toBeGreaterThan(300);expect(await fits(page)).toBe(true);
});

test.describe('compact adaptive overview',()=>{
 test.skip(()=>!!process.env['OVERVIEW_LABEL']&&process.env['OVERVIEW_LABEL']!=='after','behaviour checks run against the new build only');

 test('Business Pulse puts trend and live arena side by side on desktop and stacks on phones',async({page,model})=>{
  await page.setViewportSize({width:1440,height:900});await setup(page,model);await settled(page);
  const pulse=page.getByRole('region',{name:'Business pulse'});const trend=pulse.getByRole('region',{name:'Revenue Trend'}),live=pulse.getByRole('region',{name:'Live arena'});
  const t=(await trend.boundingBox())!,l=(await live.boundingBox())!;expect(Math.abs(t.y-l.y)).toBeLessThan(4);expect(l.x).toBeGreaterThan(t.x+t.width-1);
  await expect(page.locator('.executive-kpi')).toHaveCount(6);const k=await page.locator('.executive-kpi').evaluateAll(e=>e.map(x=>Math.round(x.getBoundingClientRect().y)));expect(new Set(k).size,'six KPI cards on one row').toBe(1);
  await expect(live).toContainText('1 / 6 occupied');await expect(live).toContainText('Current activity · not filtered by period');await expect(live).toContainText('Estimated active session charges');
  await expect(live.getByRole('button',{name:/F1 Snooker Running/})).toBeVisible();await expect(live.getByRole('link',{name:/Manage sessions in Live Floor/})).toHaveAttribute('href','/academy/dashboard');
  await page.setViewportSize({width:390,height:844});const t2=(await trend.boundingBox())!,l2=(await live.boundingBox())!;expect(l2.y).toBeGreaterThan(t2.y+t2.height-1);expect(await fits(page)).toBe(true);
 });

 test('revenue trend switches between interval and cumulative views with optional collections',async({page,model})=>{
  await page.setViewportSize({width:1440,height:900});await setup(page,model);await settled(page);const trend=page.getByRole('region',{name:'Revenue Trend'});
  await expect(trend).toContainText('not cumulative');await expect(trend.locator('.collections-line')).toHaveCount(0);await expect(trend.locator('.previous-line')).toHaveCount(1);
  await trend.getByRole('checkbox',{name:'Collections'}).check();await expect(trend.locator('.collections-line')).toHaveCount(1);
  await trend.getByRole('button',{name:'Cumulative',exact:true}).click();await expect(trend).toContainText('Running total since period start');
  await trend.locator('circle[role=button]').last().focus();await expect(trend.locator('output')).toContainText('₹500.00 to date');
  await trend.getByRole('checkbox',{name:'Previous period'}).uncheck();await expect(trend.locator('.previous-line')).toHaveCount(0);
 });

 test('single-sport club shows facility-type performance and a one-line revenue source',async({page,model})=>{
  await page.setViewportSize({width:1440,height:900});await setup(page,model,{singleSport:true,training:false});await settled(page);
  const perf=page.getByRole('region',{name:'Performance by sport'});await expect(perf.getByRole('heading',{name:'Performance by facility type'})).toBeVisible();
  await expect(perf.getByRole('list',{name:/facility type for Snooker/})).toContainText('English');await expect(perf).toContainText('French');await expect(perf).not.toContainText('100%');
  const src=page.getByRole('region',{name:'Revenue sources'});await expect(src.locator('.bars')).toHaveCount(0);await expect(src).toContainText('Walk-in sessions');await expect(src).toContainText('₹800.00 net collected');
 });

 test('multi-source revenue offers earned versus collections bars without inventing earned values',async({page,model})=>{
  await setup(page,model);await settled(page);const src=page.getByRole('region',{name:'Revenue sources'});
  await expect(src.getByRole('list',{name:'Earned revenue by source'})).toContainText('Training fees');await expect(src.getByRole('list',{name:'Earned revenue by source'})).toContainText('Unavailable');
  await src.getByRole('button',{name:'Collections',exact:true}).click();await expect(src.getByRole('list',{name:'Net collections by source'})).toContainText('₹900.00');
  const sports=page.getByRole('region',{name:'Performance by sport'});await expect(sports.getByRole('list',{name:'Earned revenue contribution by sport'})).toContainText('75%');
 });

 test('facility performance defaults to utilization with heatmap and details on demand',async({page,model})=>{
  await setup(page,model);await settled(page);const util=page.getByRole('region',{name:'Facility occupancy'});
  await expect(util.getByRole('button',{name:'Utilization',exact:true})).toHaveAttribute('aria-pressed','true');await expect(util.getByRole('list',{name:'Recorded occupied hours by facility'})).toContainText('4.5 h');await expect(util.locator('table')).toHaveCount(0);
  await util.getByRole('button',{name:'Heatmap',exact:true}).click();const heat=util.locator('.heatmap-table');await expect(heat).toBeVisible();expect(await heat.locator('thead th').count()).toBeLessThan(15);await expect(heat.getByLabel('Thu 18:00 · 3 recorded hours')).toBeVisible();
  await util.getByRole('button',{name:'Details',exact:true}).click();await expect(util.locator('table')).toContainText('Pool');await expect(util).toContainText('Capacity % unavailable');
 });

 test('staff accountability shows current presence that ignores reporting filters and survives outages honestly',async({page,model})=>{
  await setup(page,model);await settled(page);const staff=page.getByRole('region',{name:'Staff activity'});
  await expect(staff).toContainText('1 online');await expect(staff).toContainText('current, not period-filtered');await expect(staff.getByRole('row',{name:/cashier/})).toContainText('Online');
  await staff.getByRole('button',{name:'Collections',exact:true}).click();await expect(staff.locator('thead')).toContainText('UPI');await expect(staff.locator('thead')).not.toContainText('Started');
  await staff.getByRole('button',{name:'Team now',exact:true}).click();await expect(staff).toContainText('Coach Ravi');await expect(staff).toContainText('Away');await expect(staff).toContainText('No app access');await expect(staff).toContainText('not physical attendance');
  const presenceCalls=()=>model.calls.filter((c:any)=>c.path==='/api/academy/presence').length;const before=presenceCalls();
  await page.getByRole('combobox',{name:'Reporting period',exact:true}).selectOption('LAST_MONTH');await expect(staff).toContainText('1 online');expect(presenceCalls(),'period filters do not refetch or alter presence').toBe(before);
 });

 test('presence outage reads unknown, never all offline',async({page,model})=>{
  model.presence=null;await setup(page,model);await settled(page);const staff=page.getByRole('region',{name:'Staff activity'});
  await expect(staff).toContainText('Presence unavailable · status unknown, not offline');await expect(staff).not.toContainText('0 online');
 });

 test('heartbeat carries only an opaque device id; identity and business come from the session',async({page,model})=>{
  await setup(page,model);await expect.poll(()=>model.calls.filter((c:any)=>c.path==='/api/academy/presence/heartbeat').length).toBeGreaterThan(0);
  const beat=model.calls.find((c:any)=>c.path==='/api/academy/presence/heartbeat')!;expect(Object.keys(beat.body).sort()).toEqual(['clientId','visible']);expect(beat.body.clientId).toMatch(/^[A-Za-z0-9-]{8,64}$/);
 });

 test('insights show three by default and expand on request',async({page,model})=>{
  await setup(page,model);await settled(page);const insights=page.getByRole('region',{name:'Business insights'});
  await expect(insights.locator('li')).toHaveCount(3);await expect(insights.locator('li').first()).toContainText('Attention');
  const more=insights.getByRole('button',{name:/Show \d+ more/});await more.click();await expect(insights.locator('li')).not.toHaveCount(3);await expect(insights.getByRole('button',{name:'Show top 3'})).toBeVisible();
 });

 test('larger floors preview twelve facilities with an expandable full list',async({page,model})=>{
  await setup(page,model,{facilities:16});await settled(page);const live=page.getByRole('region',{name:'Live arena'});
  await expect(live.locator('.facility-chip')).toHaveCount(12);await live.getByRole('button',{name:'View all 16 facilities'}).click();await expect(live.locator('.facility-chip')).toHaveCount(16);
 });

 test('customization persists compact/comfortable density, default period and detail expansion per user',async({page,model})=>{
  const {context,calls}=await setup(page,model);await settled(page);await expect(page.locator('main.command-centre')).not.toHaveClass(/comfortable/);await expect(page.locator('.financial-details')).not.toHaveAttribute('open','');
  await page.getByRole('button',{name:'Customize Dashboard',exact:true}).click();await page.getByRole('radio',{name:'Comfortable'}).check();await page.getByRole('combobox',{name:'Default reporting period'}).selectOption('MONTH');await page.getByRole('checkbox',{name:'Open Financial Details by default'}).check();await page.getByRole('button',{name:'Save layout',exact:true}).click();
  const put=calls.filter(c=>c.path==='preferences'&&c.method==='PUT').at(-1)!;expect(put.body.display).toEqual({mode:'COMFORTABLE',defaultPeriod:'MONTH',detailsExpanded:true});expect(context.display.mode).toBe('COMFORTABLE');
  await page.reload();await settled(page);await expect(page.locator('main.command-centre')).toHaveClass(/comfortable/);await expect(page.getByRole('combobox',{name:'Reporting period',exact:true})).toHaveValue('MONTH');await expect(page.locator('.financial-details')).toHaveAttribute('open','');
  await page.getByRole('button',{name:'Customize Dashboard',exact:true}).click();await page.getByRole('button',{name:'Restore defaults',exact:true}).click();await expect(page.locator('main.command-centre')).not.toHaveClass(/comfortable/);
 });

 test('training-only academy hides recreational metrics instead of showing empty sections',async({page,model})=>{
  await setup(page,model,{sports:[{id:21,name:'Badminton Academy',sessions:false,training:true}]});await settled(page);
  await expect(page.locator('.executive-kpi')).toHaveCount(3);await expect(page.getByRole('region',{name:'Business performance'})).not.toContainText('Facilities occupied');
  await expect(page.getByRole('region',{name:'Facility occupancy'})).toHaveCount(0);await expect(page.getByRole('region',{name:'Staff activity'}).getByRole('button',{name:'Activity',exact:true})).toHaveCount(0);
  await expect(page.getByRole('region',{name:'Staff activity'}).getByRole('button',{name:'Team now',exact:true})).toHaveAttribute('aria-pressed','true');
 });

 test('customer engagement uses compact empty states and never counts anonymous sessions',async({page,model})=>{
  await setup(page,model);await settled(page);const customers=page.getByRole('region',{name:'Customer activity'});
  await expect(customers).toContainText('Identified visits');await expect(customers).toContainText('33.3%');await expect(customers).toContainText('Anonymous Quick Start sessions are never matched');
  await customers.getByRole('button',{name:'Trends',exact:true}).click();await expect(customers).toContainText('Not enough data points');
 });
});

test('team presence appears on Live Floor for owners only, never for staff',async({page,model})=>{
 await page.addInitScript(user=>localStorage.setItem('currentUser',JSON.stringify(user)),model.user());await page.goto('/academy/dashboard');
 await expect(page.getByRole('region',{name:'Team presence'})).toContainText('1 online');await expect(page.getByRole('region',{name:'Team presence'})).toHaveAttribute('title',/not attendance/i);
 model.role='STAFF';await page.addInitScript(user=>localStorage.setItem('currentUser',JSON.stringify(user)),model.user());await page.reload();await expect(page.getByRole('heading',{name:'Live Floor',exact:true})).toBeVisible();
 await expect(page.getByRole('region',{name:'Team presence'})).toHaveCount(0);expect(model.calls.filter((c:any)=>c.path==='/api/academy/presence'&&c.method==='GET').length,'staff never request the roster').toBe(1);
});

for(const [width,height] of [[1920,1080],[1440,900],[1366,768],[820,1180],[390,844],[375,812]])test(`matched overview refinement ${width}px`,async({page,model},info)=>{await page.setViewportSize({width,height});await page.route('**/api/academy/actions?*',r=>r.fulfill({json:{scopeKey:'fixture:owner',asOf:'2026-11-12T12:00:00',timezone:'Asia/Kolkata',categories:['OPERATIONS'],priorities:{ALL:5,URGENT:2,REVIEW:3,UPCOMING:0},pendingCount:5,complete:true,sources:[],items:[],total:0,page:0,size:1}}));await setup(page,model,{training:false,facilities:50});await settled(page);await page.evaluate(()=>document.fonts.ready);const phase=process.env.OVERVIEW_LABEL||'after';const values=await page.evaluate(()=>{const rect=(s:string)=>document.querySelector(s)?.getBoundingClientRect();const staff=rect('[data-widget=staff]'),insights=rect('[data-widget=insights]');return {headerHeight:rect('.command-centre>.page-heading')?.height,kpiHeights:[...document.querySelectorAll('.executive-kpi')].map(e=>e.getBoundingClientRect().height),trendHeight:rect('.pulse-trend')?.height,liveHeight:rect('.pulse-live')?.height,pageHeight:document.documentElement.scrollHeight,staffWidth:staff?.width,insightsWidth:insights?.width,staffTop:staff?.top,insightsTop:insights?.top,noHorizontalOverflow:document.documentElement.scrollWidth<=innerWidth};});fs.mkdirSync('artifacts/business-overview',{recursive:true});fs.writeFileSync(`artifacts/business-overview/refinement-${phase}-${width}-${info.project.name}.json`,JSON.stringify({phase,width,height,...values},null,2));await page.screenshot({path:`artifacts/business-overview/refinement-${phase}-${width}-${info.project.name}.png`,fullPage:true});if(width<=760)await page.screenshot({path:`artifacts/business-overview/refinement-${phase}-${width}-${info.project.name}-viewport.png`});expect(values.noHorizontalOverflow).toBe(true);await expect(page.locator('.executive-kpi')).toHaveCount(6);if(phase==='after'){if(width<=760)await expect(page.locator('.main-header')).toHaveCSS('background-color','rgb(0, 0, 0)');await expect(page.locator('app-header ao-action-entry')).toHaveCount(0);await expect(page.locator('ao-command-centre>ao-action-entry')).toHaveCount(0);if(width>=1366){expect(values.headerHeight).toBeLessThanOrEqual(65);expect(Math.max(...values.kpiHeights)).toBeLessThanOrEqual(115);expect(Math.abs(values.staffTop!-values.insightsTop!)).toBeLessThan(3);}}});

test('overview removes duplicate action navigation and uses positive-only sidebar count',async({page,model})=>{await setup(page,model,{actionCount:0});await settled(page);await expect(page.locator('app-header ao-action-entry')).toHaveCount(0);await expect(page.locator('ao-command-centre>ao-action-entry')).toHaveCount(0);await expect(page.locator('[data-nav="action-centre"] ao-action-count b')).toHaveCount(0);await page.getByLabel('Notifications, 0 unread',{exact:true}).click();await expect(page.getByRole('link',{name:'View Action Centre',exact:true})).toBeVisible();});
test('compact KPI information is keyboard accessible and payment drill-downs remain available',async({page,model})=>{await setup(page,model);await settled(page);for(const label of ['Revenue Earned','Payments Collected','Live Charges','Outstanding Payments','Facility Occupancy','Upcoming Reservations'])await expect(page.locator('.kpi-label').getByText(label,{exact:true})).toBeVisible();const help=page.getByLabel('About Live Charges',{exact:true});await help.focus();await page.keyboard.press('Enter');await expect(page.locator('.kpi-help[open]')).toContainText('not finalized bills or collected revenue');await page.keyboard.press('Escape');await expect(page.locator('.kpi-help[open]')).toHaveCount(0);await page.getByRole('button',{name:'View payment records',exact:true}).click();await expect(page.getByRole('dialog')).toBeVisible();});

for(const [width,height] of [[1920,1080],[1440,900],[1366,768],[1280,900],[1024,900],[820,1180],[390,844],[375,812]])test(`content-aware correction ${width}px`,async({page,model},info)=>{
 await page.setViewportSize({width,height});await setup(page,model,{training:false});await settled(page);
 const geometry=await page.evaluate(()=>{
  const main=document.querySelector('.command-centre')!,style=getComputedStyle(main),rect=(s:string)=>document.querySelector(s)!.getBoundingClientRect();
  const ids=['sports','sources','utilization','customers'];const cards=ids.map(id=>{const r=rect(`[data-widget=${id}]`);return {id,x:r.x,y:r.y,width:r.width,height:r.height};});
  const svg=rect('.pulse-trend svg'),staff=rect('[data-widget=staff]'),insights=rect('[data-widget=insights]');
  return {contentWidth:main.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight),cards,plotHeight:svg.height,staffWidth:staff.width,insightsWidth:insights.width,staffTop:staff.y,insightsTop:insights.y,facilityRows:[...document.querySelectorAll('.facility-chip')].map(x=>Math.round(x.getBoundingClientRect().y)),overflow:document.documentElement.scrollWidth>innerWidth};
 });
 fs.writeFileSync(`artifacts/business-overview/correction-${width}-${info.project.name}.json`,JSON.stringify(geometry,null,2));
 const rows=new Set(geometry.cards.map(c=>Math.round(c.y)));expect(rows.size).toBe(geometry.contentWidth>=1080?1:geometry.contentWidth>=720?2:4);
 expect(geometry.plotHeight).toBeGreaterThanOrEqual(230);expect(geometry.overflow).toBe(false);
 expect(new Set(geometry.facilityRows).size).toBe(2);
 if(geometry.contentWidth>=900){expect(Math.abs(geometry.staffTop-geometry.insightsTop)).toBeLessThan(3);expect(geometry.staffWidth/geometry.insightsWidth).toBeGreaterThan(1.9);expect(geometry.staffWidth/geometry.insightsWidth).toBeLessThan(2.1);}
 fs.writeFileSync(`artifacts/business-overview/correction-${width}-${info.project.name}.json`,JSON.stringify(geometry,null,2));
 await page.screenshot({path:`artifacts/business-overview/correction-${width}-${info.project.name}.png`,fullPage:true});
});

test('KPI help escapes clipping and stays inside desktop and phone viewports',async({page,model},info)=>{
 await setup(page,model,{training:false});await settled(page);
 for(const width of [1440,390,375]){
  await page.setViewportSize({width,height:844});
  await page.locator('.executive-kpi,.executive-panel').evaluateAll(nodes=>nodes.forEach(node=>(node as HTMLElement).style.overflow='hidden'));
  for(const label of ['Revenue Earned','Upcoming Reservations']){
   const help=page.getByLabel(`About ${label}`,{exact:true});if(width===390)await help.click();else{await help.focus();await page.keyboard.press('Enter');}
   const popup=page.locator('.kpi-explanation:popover-open');await expect(popup).toBeVisible();
   const bounds=await popup.evaluate(node=>{const r=node.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,hit:node.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))};});
   expect(bounds.left).toBeGreaterThanOrEqual(11);expect(bounds.right).toBeLessThanOrEqual(width-11);expect(bounds.top).toBeGreaterThanOrEqual(11);expect(bounds.bottom).toBeLessThanOrEqual(833);expect(bounds.hit).toBe(true);
   await page.screenshot({path:`artifacts/business-overview/tooltip-${width}-${label.replaceAll(' ','-')}-${info.project.name}.png`});
   await page.keyboard.press('Escape');await expect(page.locator('.kpi-help[open]')).toHaveCount(0);await expect(help).toBeFocused();
  }
 }
});

test('sidebar collapse changes widget columns according to available content width',async({page,model})=>{
 await page.setViewportSize({width:1280,height:900});await setup(page,model,{training:false});await settled(page);
 const rows=()=>page.locator('[data-widget=sports],[data-widget=sources],[data-widget=utilization],[data-widget=customers]').evaluateAll(nodes=>new Set(nodes.map(n=>Math.round(n.getBoundingClientRect().y))).size);
 expect(await rows()).toBe(2);await page.getByRole('button',{name:'Collapse sidebar',exact:true}).click();await expect.poll(rows).toBe(1);
 await page.getByRole('button',{name:'Expand sidebar',exact:true}).click();await expect.poll(rows).toBe(2);
});
