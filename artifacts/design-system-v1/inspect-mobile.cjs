const {chromium}=require(process.env.PLAYWRIGHT_MODULE || '/tmp/arena-browser/node_modules/playwright');
const fs=require('fs'),assert=require('node:assert/strict');const dir=__dirname;
const live={id:1,facilityId:1,facilityCode:'E1',facilityName:'E1',sportId:11,sport:'Snooker',facilityType:'ENGLISH',status:'STARTED',startedAt:'2026-10-30T09:00:00',totalPausedSeconds:0,pausedAt:null,ratePerHour:240,totalAmount:null,paidAmount:0,playerName:'Guest',outstandingAmount:0};
const closed={...live,id:9,status:'STOPPED',totalAmount:120,paidAmount:100,outstandingAmount:20,durationSeconds:1800};
const facility={id:2,sportId:11,sport:'SNOOKER',sportName:'Snooker',code:'E2',name:'E2',facilityType:'ENGLISH',active:true,hourlyRate:220,configured:true,available:true};
async function setup(browser,role='OWNER',eligible=true){const page=await browser.newPage({viewport:{width:1440,height:1100}});const user={username:'preview.'+role,name:role,role};const calls=[];const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.addInitScript(user=>{localStorage.setItem('currentUser',JSON.stringify(user));localStorage.setItem('arena-theme','light');Date.now=()=>new Date('2026-10-30T10:00:00+05:30').getTime()},user);
await page.route('**/api/**',async route=>{const req=route.request(),url=new URL(req.url()),path=url.pathname;calls.push({path,method:req.method(),page:url.searchParams.get('page')});let data={};
 if(path==='/api/user')data=user;
 else if(path.endsWith('/branding'))data={displayName:'Structure Academy',permissions:{viewProfile:true}};
 else if(path.endsWith('/facilities/context'))data={academyId:1,sports:[{id:11,name:'Snooker',catalogueCode:'SNOOKER',active:true,sessions:true,training:true}]};
 else if(path.endsWith('/context'))data={eligible,workspaceEligible:true,timezone:'Asia/Kolkata'};
 else if(path.endsWith('/membership'))data={roles:[role]};
 else if(path.endsWith('/dashboard'))data={running:[live],facilities:[facility,{...facility,id:3,name:'E3',code:'E3',configured:false,available:false,hourlyRate:null}],reserved:[{...live,id:5,status:'RESERVED',reservedStart:'2026-10-30T10:15:00',reservedEnd:'2026-10-30T11:15:00'}],unsettled:[{...closed,status:'UNCONFIRMED'}],recent:[closed],currentCharges:240,chargesToday:120,collectedToday:100,outstandingToday:20,facilitySummary:[{sportId:11,sport:'SNOOKER',sportName:'Snooker',activeFacilities:3,occupiedFacilities:1,availableFacilities:1}],collectionsBySport:[]};
 else if(path==='/api/business-profile')data={version:1,displayName:'Design Academy',businessType:'ACADEMY',permissions:{viewProfile:true,editProfile:true}};
 else if(path.endsWith('/facilities'))data={facilities:[{facilityId:2,registeredSportId:11,code:'E2',facilityType:'ENGLISH',displayName:null,hourlyRate:220,frameRate:80,active:true,configured:true,version:0}]};
 else if(path.endsWith('/sports'))data={content:[{id:11,name:'Snooker',catalogueCode:'SNOOKER',active:true,sessions:true,training:true}],number:0,totalPages:1,totalElements:1,size:100};
 else if(path.endsWith('/staff'))data={content:[{id:1,name:'Coach',email:'coach@example.test',role:'COACH',active:true,sportIds:[11]}],number:0,totalPages:1,totalElements:1,size:100};
 else if(path.endsWith('/students')&&!path.includes('training-sessions'))data={content:[{id:1,studentCode:'ST1',firstName:'Test',lastName:'Student',status:'ACTIVE',sportIds:[11]}],number:0,totalPages:1,totalElements:1,size:100};
 else if(path.endsWith('/attendance'))data=[{id:1,studentId:1,studentName:'Test Student',studentCode:'ST1',status:'PROVISIONAL',captureMethod:'QR',capturedAt:'2026-10-30T10:00:00',confirmedAt:null}];
 else if(path.endsWith('/charges'))data=[{id:1,studentId:1,studentName:'Test Student',studentCode:'ST1',description:'Training fee',amount:500,collected:300,outstanding:200,dueDate:'2026-10-20',status:'OVERDUE'}];
 else if(path.endsWith('/catalogue'))data=[];
 else if(path.endsWith('/batches'))data={content:[{id:1,name:'Junior batch',sportId:11,status:'ACTIVE',coachIds:[]}],number:0,totalPages:1,totalElements:1,size:100};
 else if(path.endsWith('/training-sessions'))data=[{id:10,batchId:1,batchName:'Junior batch',sportId:11,date:'2026-10-30',startTime:'10:00',endTime:'11:00',status:'SCHEDULED'}];
 else if(path.endsWith('/10/students'))data=[{studentId:1,status:'PROVISIONAL'},{studentId:2,status:'NOT_RECORDED'}];
 else if(path.endsWith('/collections/summary'))data={overdueCharges:1,outstanding:200,charged:500,collected:300,openCharges:1};
 else if(path.endsWith('/history')){const index=Number(url.searchParams.get('page')||0);data={content:[{...closed,id:index+10,paidAmount:120,outstandingAmount:0}],totalPages:2,totalElements:2};}
 await route.fulfill({json:data});});return {page,calls,errors};}

(async()=>{const b=await chromium.launch({executablePath:'/home/prabhu/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome',args:['--no-sandbox']});const {page:p}=await setup(b);await p.setViewportSize({width:390,height:1100});await p.goto('http://127.0.0.1:4205/academy/students');await p.waitForTimeout(500);console.log(await p.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,nodes:[...document.querySelectorAll('*')].filter(e=>e.getBoundingClientRect().right>innerWidth||e.scrollWidth>e.clientWidth+2).map(e=>({tag:e.tagName,cl:e.className,width:e.getBoundingClientRect().width,right:e.getBoundingClientRect().right,scroll:e.scrollWidth,client:e.clientWidth,overflow:getComputedStyle(e).overflowX})).slice(0,35)})));await p.screenshot({path:dir+'/students-mobile.png',fullPage:true});await b.close()})();
