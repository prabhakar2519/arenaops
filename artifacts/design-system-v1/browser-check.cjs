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
// WCAG relative luminance and contrast. Resolve modern CSS colors through canvas.
async function audit(page) { return page.evaluate(()=>{
 const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
 function rgba(css){ctx.clearRect(0,0,1,1);ctx.fillStyle=css;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data].map((v,i)=>i===3?v/255:v);}
 const blend=(a,b)=>a.slice(0,3).map((v,i)=>v*a[3]+b[i]*(1-a[3]));
 function bg(el){let chain=[];for(let e=el;e;e=e.parentElement)chain.unshift(e);let color=[255,255,255];for(const e of chain)color=blend(rgba(getComputedStyle(e).backgroundColor),color);return color;}
 const lum=c=>c.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
 const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
 let failures=[],count=0;
 for(const el of document.querySelectorAll('app-root *')){
  if(!el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})||el.closest('[disabled],button:disabled'))continue;
  const text=[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).join(' ');if(!text||!/[\p{L}\p{N}]/u.test(text))continue;
  const s=getComputedStyle(el),background=bg(el),foreground=blend(rgba(s.color),background);const cr=ratio(foreground,background);const large=parseFloat(s.fontSize)>=24||(parseFloat(s.fontSize)>=18.6667&&parseFloat(s.fontWeight)>=700);count++;
  if(cr<(large?3:4.5))failures.push({tag:el.tagName,class:el.className,text:text.slice(0,50),ratio:Math.round(cr*100)/100,color:s.color,bg:background});
 }
 
 const graphics=[];
 for(const el of document.querySelectorAll('.availability-dot,.notification-menu svg')){
  if(!el.checkVisibility())continue;
  const style=getComputedStyle(el),foreground=el.matches('svg')?rgba(style.color):rgba(style.backgroundColor),background=bg(el.parentElement),cr=ratio(blend(foreground,background),background);
  graphics.push({class:el.className.baseVal||el.className,ratio:cr});if(cr<3)failures.push({graphic:true,ratio:cr});
 }
 return {count,failures,graphics};
 }); }
(async()=>{const browser=await chromium.launch({executablePath:'/home/prabhu/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome',args:['--no-sandbox']});const {page,errors}=await setup(browser);const results=[],overflows=[];
for(const theme of ['light','dark-green']){
 await page.addInitScript(theme=>localStorage.setItem('arena-theme',theme),theme);
 for(const route of ['/academy/dashboard','/academy/history','/academy/reports','/academy/students','/academy/attendance','/academy/collections','/academy/batches','/academy/staff','/academy/sports','/academy/facilities','/business-profile']){
  await page.goto('http://127.0.0.1:4205'+route);await page.waitForTimeout(250);await page.evaluate(()=>document.fonts.ready);
  assert(await page.evaluate(()=>document.fonts.check('400 14px Inter')&&document.fonts.check('600 14px Inter')&&document.fonts.check('700 26px Inter')),'Inter weights unavailable');
  const faces=await page.evaluate(()=>[...document.fonts].filter(f=>f.family==='Inter').map(f=>({family:f.family,status:f.status,weight:f.weight})));assert(faces.some(f=>f.status==='loaded'),'Inter face did not load');
  const fontErrors=await page.locator('h1,h2,h3,button,input,select,td').evaluateAll(nodes=>nodes.filter(n=>n.checkVisibility()&&!getComputedStyle(n).fontFamily.startsWith('Inter')).map(n=>n.outerHTML.slice(0,100)));assert.deepEqual(fontErrors,[],'Non-Inter text');
  const tableText=await page.locator('td,th').evaluateAll(es=>es.filter(e=>e.checkVisibility()).map(e=>({size:getComputedStyle(e).fontSize,weight:Number(getComputedStyle(e).fontWeight)})));assert(tableText.every(t=>t.size==='14px'&&t.weight>=400&&t.weight<=500),route+' table typography '+JSON.stringify(tableText));
  const contrast=await audit(page);results.push({theme,route,...contrast});
  for(const width of [1440,1024,390]){await page.setViewportSize({width,height:1100});if(!(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)))overflows.push({theme,route,width,nodes:await page.locator('app-root *').evaluateAll(es=>es.filter(e=>e.getBoundingClientRect().right>innerWidth&&!e.closest('.table-scroll,.history-ledger,.history-table')).map(e=>({tag:e.tagName,class:e.className,width:e.getBoundingClientRect().width,text:e.textContent.slice(0,50)})))});}
  await page.setViewportSize({width:1440,height:1100});
  if(route==='/academy/dashboard'){
   assert.equal(await page.locator('h1').evaluate(e=>getComputedStyle(e).fontSize),'26px');
   assert.equal(await page.locator('.snapshot-grid strong').first().evaluate(e=>getComputedStyle(e).fontSize),'26px');
   const headings=await page.locator('.workspace-sidebar summary.primary-heading').evaluateAll(es=>es.map(e=>({size:getComputedStyle(e).fontSize,weight:getComputedStyle(e).fontWeight,overflow:e.scrollWidth>e.clientWidth})));assert(headings.every(h=>h.size==='14px'&&h.weight==='600'&&!h.overflow),JSON.stringify(headings));
   await page.screenshot({path:dir+'/dashboard-'+theme+'.png',fullPage:true});
   await page.getByRole('button',{name:/^Active floor/}).click();await page.screenshot({path:dir+'/running-'+theme+'.png',fullPage:true});results.push({theme,route:'running',...await audit(page)});
   await page.getByRole('button',{name:/Stop session/}).click();await page.locator('.dialog').waitFor();results.push({theme,route:'session-dialog',...await audit(page)});
  }
 }
}
// Verify the rendered platform font, rather than only the requested CSS family.
await page.goto('http://127.0.0.1:4205/academy/dashboard');await page.locator('h1').waitFor();await page.evaluate(()=>document.fonts.ready);const cdp=await page.context().newCDPSession(page);await cdp.send('DOM.enable');await cdp.send('CSS.enable');const {root}=await cdp.send('DOM.getDocument');const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector:'h1'});const {fonts}=await cdp.send('CSS.getPlatformFontsForNode',{nodeId});assert(fonts.some(f=>f.isCustomFont&&f.familyName.includes('Inter')),JSON.stringify(fonts));
// Simulate font download failure: readable system fallback must remain available.
await page.route('**/fonts/Inter-variable.ttf',r=>r.abort());await page.reload();await page.locator('h1').waitFor();await page.evaluate(()=>document.fonts.ready);const fallback=await cdp.send('DOM.getDocument');const fnode=await cdp.send('DOM.querySelector',{nodeId:fallback.root.nodeId,selector:'h1'});const fallbackFonts=await cdp.send('CSS.getPlatformFontsForNode',{nodeId:fnode.nodeId});assert(fallbackFonts.fonts.some(f=>!f.isCustomFont));
fs.writeFileSync(dir+'/browser-results.json',JSON.stringify({results,overflows,platformFonts:fonts,fallbackFonts:fallbackFonts.fonts,errors},null,2));await browser.close();const failures=results.filter(r=>r.failures.length);assert.equal(failures.length,0,JSON.stringify(failures,null,2));assert.equal(overflows.length,0,JSON.stringify(overflows,null,2));console.log('Inter, fallback, typography, contrast and responsive checks passed.');})().catch(e=>{console.error(e);process.exit(1)});
