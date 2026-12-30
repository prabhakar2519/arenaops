const { chromium } = require(process.env.PLAYWRIGHT_MODULE || '/tmp/arena-browser/node_modules/playwright');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const catalogue = JSON.parse(fs.readFileSync(__dirname+'/catalogue-fixture.json'));
const output = __dirname;
const base = process.env.ARENA_MVP_UI_URL || 'http://localhost:4202';
const seed = () => ({
 context:{eligible:true,name:'V Sports Academy',timezone:'Asia/Kolkata',setupComplete:false,skipped:false,version:1},
 sports:[{id:101,version:1,name:'Badminton',catalogueCode:'BADMINTON',training:true,sessions:true,active:true},{id:102,version:1,name:'Cricket',catalogueCode:'CRICKET',training:true,sessions:false,active:true}],
 staff:[{id:201,version:1,name:'Priya Nair',email:'priya@example.test',phone:'',role:'COACH',active:true,sportIds:[101,102]},{id:202,version:1,name:'Arjun Patel',email:'arjun@example.test',role:'STAFF',active:true,sportIds:[]},{id:203,version:1,name:'Meera Shah',email:'meera@example.test',role:'COACH',active:false,sportIds:[102]}],
 batches:[{id:301,version:1,name:'Junior badminton programme',sportId:101,code:'BD-JR-01',level:'Under 14',capacity:18,startDate:'2026-10-12',endDate:null,status:'ACTIVE',coachIds:[201],leadCoachId:201},{id:302,version:1,name:'Weekend cricket foundation',sportId:102,code:'CR-WK-01',level:'Beginner',capacity:24,startDate:'2026-10-17',status:'DRAFT',coachIds:[]}],
 schedules:[],calls:[]
});
async function setup(page,state,theme='light') {
 await page.addInitScript(theme=>{localStorage.setItem('currentUser',JSON.stringify({username:'academy.owner',name:'Academy Owner',role:'OWNER'}));localStorage.setItem('arena-theme',theme)},theme);
 await page.route('**/api/**',async route=>{
  const request=route.request(),url=new URL(request.url()),path=url.pathname,method=request.method();
  const body=request.postData()?JSON.parse(request.postData()):{};
  state.calls.push({path,method,body});
  let data={};
  if(path==='/api/user')data=state.user||{username:'academy.owner',name:'Academy Owner',role:'OWNER'};
  else if(path==='/api/academy/context')data=state.context;
  else if(path==='/api/academy/setup'){
    if(method==='PUT')Object.assign(state.setup,body);
    data=progress(state);
   }else if(path==='/api/academy/setup/confirmation'){Object.assign(state.setup,body);data=progress(state)}
   else if(path==='/api/academy/setup/profile'){state.setup.profile={...body};data=progress(state)}
   else if(path==='/api/academy/membership')data={roles:state.roles||['OWNER']};
   else if(path==='/api/academy/facilities'){
    if(method==='POST'){data={...body,id:401+state.facilities.length,version:1};state.facilities.push(data)}else data=state.facilities;
   }else if(path.match(/staff\/\d+\/login/)){
    const member=state.staff.find(m=>m.id===Number(path.split('/')[4]));
    if(path.endsWith('/disable'))Object.assign(member,{loginState:'DISABLED',loginAccessStatus:'DISABLED',version:member.version+1});
    else if(path.endsWith('/roles'))Object.assign(member,{applicationRoles:body.roles,version:member.version+1});
    else Object.assign(member,{appUserId:501,keycloakSubject:'test-subject',loginState:'PENDING',loginAccessStatus:'INVITATION_PENDING',notificationState:'SENT',loginUsername:body.username,applicationRoles:body.roles||member.applicationRoles,version:member.version+1});
    data=member;
   }else if(path==='/api/parlours')data=[];
  else if(path==='/api/parlours/registration-options')data={entitledSports:[],registeredSports:[],availableSports:[]};
  else if(path==='/api/academy/settings'){Object.assign(state.context,body,{version:state.context.version+1});data=state.context}
  else if(path.startsWith('/api/academy/')){
   const [,type,id,action]=path.split('/').slice(2);
   if(type==='catalogue')data=pageOf(catalogue,url);
   else if(type==='sports'&&method==='POST'){
    const item=catalogue.find(c=>c.code===body.catalogueCode);
    data={...body,id:100+state.sports.length+1,version:1,name:body.customName||item.label,active:true};state.sports.push(data);
   }else if(type==='staff'&&method==='POST'){data={...body,id:200+state.staff.length+1,version:1,appUserId:null,loginState:'NOT_ENABLED',loginAccessStatus:'NOT_ENABLED',active:true,sportIds:[]};state.staff.push(data)}
   else if(type==='batches'&&method==='POST'){data={...body,id:300+state.batches.length+1,version:1,coachIds:[]};state.batches.push(data)}
   else if(id){
    const record=state[type].find(x=>x.id===Number(id));
    if(method==='PUT'){
     if(action==='schedules'){state.schedules=body.schedules;record.version++;data={batch:record,schedules:state.schedules}}
     else {Object.assign(record,body,{version:record.version+1});data=record}
    }else data=type==='batches'?{batch:record,schedules:state.schedules}:record;
   }else {
    let records=state[type]||[];
    const search=(url.searchParams.get('search')||'').toLowerCase();
    records=records.filter(r=>`${r.name} ${r.email||''}`.toLowerCase().includes(search));
    if(url.searchParams.has('active'))records=records.filter(r=>r.active===(url.searchParams.get('active')==='true'));
    if(url.searchParams.get('status'))records=records.filter(r=>r.status===url.searchParams.get('status'));
    if(url.searchParams.get('sportId'))records=records.filter(r=>r.sportId===Number(url.searchParams.get('sportId')));
    data=pageOf(records,url);
   }
  }
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(data)});
 });
}
function pageOf(records,url){const size=Number(url.searchParams.get('size')||20),number=Number(url.searchParams.get('page')||0);return{content:records.slice(number*size,(number+1)*size),totalElements:records.length,totalPages:Math.ceil(records.length/size),number,size}}
async function checkSize(page,label){assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${label}: horizontal page overflow`)}

function progress(state){
 const active=state.sports.filter(s=>s.active),training=active.some(s=>s.training),booking=active.some(s=>s.sessions);
 const steps=[{key:'PROFILE',label:'Academy profile',applicable:true,complete:true,path:'/academy/setup'},{key:'SPORTS',label:'Sports & activities',applicable:true,complete:active.length>0,path:'/academy/sports'},{key:'STAFF',label:'Staff or owner-managed',applicable:true,complete:state.setup.ownerManaged||state.staff.some(m=>m.active),path:'/academy/staff'},{key:'BATCHES',label:'Training batches',applicable:training,complete:state.batches.some(b=>b.status==='ACTIVE'),path:'/academy/batches'},{key:'FACILITIES',label:'Play areas',applicable:booking,complete:state.facilities.some(f=>f.active),path:'/academy/facilities'}];
 const valid=steps.filter(s=>s.applicable).every(s=>s.complete);if(!valid)state.setup.reviewConfirmed=false;
 steps.push({key:'REVIEW',label:'Setup review',applicable:true,complete:valid&&state.setup.reviewConfirmed,path:'/academy/setup'});
 const applicable=steps.filter(s=>s.applicable),completed=applicable.filter(s=>s.complete).length;
 return {...state.setup,steps,percentage:Math.round(100*completed/applicable.length),status:completed===applicable.length?'READY':valid?'REVIEW_NEEDED':'INCOMPLETE'};
}
async function main(){
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/home/prabhu/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome'});const errors=[];
 const state=seed();state.facilities=[];state.setup={ownerManaged:false,reviewConfirmed:false,version:1,profile:{name:'V Sports Academy',ownerName:'Owner',email:'owner@example.test',phone:'9876543210',timezone:'Asia/Kolkata'}};
 state.staff=state.staff.map(m=>({...m,appUserId:null,loginState:'NOT_ENABLED',loginAccessStatus:'NOT_ENABLED',designation:m.role==='COACH'?'COACH':'GENERAL_STAFF'}));
 const page=await browser.newPage({viewport:{width:1440,height:1000}});page.on('pageerror',e=>errors.push(e.message));await setup(page,state);
 await page.goto(base+'/academy/dashboard');await page.getByText('Academy setup · 67%').waitFor();await page.screenshot({path:output+'/dashboard-incomplete.png',fullPage:true});
 await page.goto(base+'/academy/facilities');await page.getByRole('button',{name:'Add Play Area',exact:false}).click();let dialog=page.getByRole('dialog');await dialog.getByLabel('Activity').selectOption({label:'Badminton'});await dialog.getByLabel('Name',{exact:true}).fill('Badminton court 1');await dialog.getByLabel('Code').fill('COURT-1');await dialog.getByRole('button',{name:'Save play area'}).click();await dialog.waitFor({state:'hidden'});assert.equal(state.facilities.length,1);await page.screenshot({path:output+'/facilities-desktop.png',fullPage:true});
 await page.goto(base+'/academy/setup');await page.getByRole('button',{name:'Confirm setup review'}).click();await page.getByRole('dialog').getByRole('button',{name:'Confirm setup',exact:true}).click();await page.getByText('Academy setup · 100%').waitFor();assert.equal(state.setup.reviewConfirmed,true);await page.screenshot({path:output+'/setup-ready.png',fullPage:true});
 await page.goto(base+'/academy/staff');await page.getByRole('button',{name:'Add Staff',exact:false}).first().click();dialog=page.getByRole('dialog');await dialog.getByLabel(/^Name/).fill('Coach without login');await dialog.getByLabel('Designation').selectOption('COACH');await dialog.getByRole('button',{name:'Add Staff',exact:true}).click();await page.getByRole('dialog',{name:'Edit staff membership'}).waitFor();assert(!state.calls.some(c=>c.path.endsWith('/login')));await page.keyboard.press('Escape');
 const row=page.locator('tr').filter({hasText:'Coach without login'});await row.locator('summary').click();await row.getByRole('button',{name:'Enable Login Access'}).click();dialog=page.getByRole('dialog');await dialog.getByLabel('Username').fill('coach.with.login');await dialog.getByLabel('Email',{exact:true}).fill('coach.login@example.test');await dialog.getByLabel('Manager',{exact:true}).check();await dialog.getByRole('button',{name:'Send account setup email'}).click();await dialog.waitFor({state:'hidden'});const created=state.staff.find(m=>m.name==='Coach without login');assert.deepEqual(created.applicationRoles,['INSTRUCTOR','MANAGER']);assert.equal(created.loginState,'PENDING');await page.screenshot({path:output+'/staff-pending.png',fullPage:true});
 await row.locator('summary').click();await row.getByRole('button',{name:'Disable login',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Disable login',exact:true}).click();await page.getByRole('dialog').waitFor({state:'hidden'});assert.equal(created.loginState,'DISABLED');assert(state.staff.includes(created));
 for(const width of [820,390]){await page.setViewportSize({width,height:1000});for(const section of ['dashboard','setup','sports','facilities','staff','batches']){await page.goto(base+'/academy/'+section);await page.waitForTimeout(250);await checkSize(page,section+'-'+width);await page.screenshot({path:output+'/'+section+'-'+width+'.png',fullPage:true});}}
 await page.setViewportSize({width:1440,height:1000});await page.goto(base+'/academy/sports');await page.locator('.sport-choice').filter({hasText:'Cricket'}).click();dialog=page.getByRole('dialog');await dialog.getByLabel('Operating model').selectOption('BOTH');await page.waitForTimeout(300);assert.equal(state.sports.find(s=>s.id===102).sessions,true);assert.equal(state.sports.find(s=>s.id===101).sessions,true);await page.screenshot({path:output+'/sports-operating-model.png',fullPage:true});await page.keyboard.press('Escape');
 const managerState={...state,user:{username:'manager',name:'Manager',role:'MANAGER',roles:['MANAGER']},roles:['MANAGER']};const manager=await browser.newPage();await setup(manager,managerState);await manager.addInitScript(()=>localStorage.setItem('currentUser',JSON.stringify({username:'manager',role:'MANAGER',roles:['MANAGER']})));await manager.goto(base+'/academy/staff');await manager.getByRole('button',{name:'Add Staff',exact:false}).first().click();assert.equal(await manager.getByLabel('Enable login access (optional)').count(),0);assert.equal(await manager.getByRole('link',{name:'Subscription & Billing'}).count(),0);await manager.close();
 const instructorState={...state,user:{username:'instructor',name:'Instructor',role:'INSTRUCTOR',roles:['INSTRUCTOR']},roles:['INSTRUCTOR']};const instructor=await browser.newPage();await setup(instructor,instructorState);await instructor.addInitScript(()=>localStorage.setItem('currentUser',JSON.stringify({username:'instructor',role:'INSTRUCTOR',roles:['INSTRUCTOR']})));await instructor.goto(base+'/academy/staff');await instructor.getByRole('heading',{name:'Your assigned batches'}).waitFor();assert(new URL(instructor.url()).pathname==='/academy/dashboard');await instructor.close();
 const dark=await browser.newPage({viewport:{width:1440,height:1000}});await setup(dark,state,'dark-green');await dark.goto(base+'/academy/dashboard');await dark.waitForTimeout(300);await checkSize(dark,'dark dashboard');await dark.screenshot({path:output+'/dashboard-dark.png',fullPage:true});assert.deepEqual(errors,[]);await browser.close();console.log('MVP browser checks passed: dashboard progress, facility create, setup review, no-login staff, explicit multi-role access, disable retaining record, responsive screens and dark theme. Isolated API fixtures only.');
}
main().catch(e=>{console.error(e);process.exit(1)});
