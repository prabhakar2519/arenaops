const {chromium}=require(process.env.PLAYWRIGHT_MODULE || '/tmp/arena-browser/node_modules/playwright');
const fs=require('fs');const assert=require('node:assert/strict');
const output=__dirname;const base=process.env.ARENA_PREVIEW_URL || 'http://127.0.0.1:4205';
const sports=[{id:11,name:'Snooker',catalogueCode:'SNOOKER',sessions:true,active:true},{id:12,name:'Badminton',catalogueCode:'BADMINTON',sessions:true,active:true}];
const facility=(id,sport,code,type,rate)=>({facilityId:id,registeredSportId:sport,code,facilityType:type,displayName:null,hourlyRate:rate,frameRate:sport===11?50:null,active:true,configured:true,version:0});
let courts=Array.from({length:6},(_,i)=>facility(i+1,12,`C${i+1}`,'COURT',400));let tables=['ENGLISH','ENGLISH','FRENCH','FRENCH','POOL','SEMI_ENGLISH'].map((type,i)=>facility(101+i,11,['E1','E2','F1','F2','P1','SE1'][i],type,220));
const user={username:'preview.owner',name:'Academy Owner',role:'OWNER'};
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || '/home/prabhu/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome',headless:true,args:['--no-sandbox']});const page=await browser.newPage({viewport:{width:1440,height:1100}});const errors=[];const writes=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
await page.addInitScript(user=>{localStorage.setItem('currentUser',JSON.stringify(user));localStorage.setItem('arena-theme','light')},user);
await page.route('**/api/**',async route=>{const req=route.request(),path=new URL(req.url()).pathname;let data={};
 if(path==='/api/user')data=user;
 else if(path==='/api/academy/membership')data={roles:['OWNER']};
 else if(path==='/api/academy/context')data={eligible:false,workspaceEligible:true,timezone:'Asia/Kolkata'};
 else if(path==='/api/business-profile/branding')data={displayName:'Preview Sports Club',permissions:{viewProfile:true}};
 else if(path.endsWith('/facilities/context'))data={academyId:10,sports,limits:{maxPerType:50,maxBulk:200}};
 else if(req.method()==='PATCH'){const body=req.postDataJSON();writes.push(body);data={facilities:body.facilities.map(change=>{const row=[...courts,...tables].find(r=>r.facilityId===change.facilityId);Object.assign(row,change,{version:row.version+1});return row;})};}
 else if(req.method()==='POST'&&path.endsWith('/bulk')){const body=req.postDataJSON();writes.push(body);const sport=Number(path.split('/')[6]);const target=sport===12?courts:tables;const created=[];for(const item of body.facilities)for(let i=0;i<item.count;i++){const row=facility(1000+target.length,sport,`${sport===12?'C':'E'}${target.length+1}`,item.facilityType,null);target.push(row);created.push(row);}data={facilities:created};}
 else if(path.includes('/sports/12/'))data={facilities:courts};else if(path.includes('/sports/11/'))data={facilities:tables};
 await route.fulfill({json:data});});
await page.goto(base+'/academy/facilities?sportId=12');await page.getByRole('heading',{name:'Manage Courts & Rates',exact:true}).waitFor();await page.locator('.existing-table-item').first().waitFor();await page.evaluate(()=>document.fonts.ready);assert.equal(await page.locator('.existing-table-item').count(),6);assert.equal(writes.length,0);
for(const theme of ['light','dark-green']){
 if(theme==='dark-green')await page.getByRole('button',{name:'Switch to dark theme'}).click();await page.evaluate(()=>Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>{}))));
 for(const width of [1440,1024,820,390]){await page.setViewportSize({width,height:1100});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`Overflow ${theme} ${width}`);await page.screenshot({path:`${output}/courts-${theme}-${width}.png`,fullPage:true});}
 await page.setViewportSize({width:1440,height:1100});
}
await page.getByRole('button',{name:'Switch to light theme'}).click();await page.locator('#quantity-0').fill('1');await page.locator('#new-rate-0').fill('450');assert.equal(writes.length,0);await page.getByRole('button',{name:'Save Configuration',exact:true}).click();await page.getByText('Facility configuration saved.',{exact:true}).waitFor();assert.equal(courts.length,7);assert.equal(courts[6].hourlyRate,450);assert.equal(courts[0].hourlyRate,400);assert.equal(writes.length,2);
await page.getByRole('button',{name:'Edit C1',exact:true}).click();await page.getByRole('spinbutton',{name:'Hourly rate for C1',exact:true}).fill('425');await page.getByRole('button',{name:'Save Configuration',exact:true}).click();await page.getByText('Facility configuration saved.',{exact:true}).waitFor();assert.equal(courts[0].hourlyRate,425);
await page.getByRole('button',{name:'Deactivate C2',exact:true}).click();await page.getByRole('button',{name:'Save Configuration',exact:true}).click();await page.getByText('Facility configuration saved.',{exact:true}).waitFor();assert.equal(courts[1].active,false);
await page.getByRole('button',{name:'Snooker',exact:true}).click();await page.getByRole('heading',{name:'Manage Tables & Rates',exact:true}).waitFor();await page.locator('.existing-table-item').first().waitFor();assert.equal(await page.locator('.table-card').count(),4);await page.screenshot({path:`${output}/tables-light-desktop.png`,fullPage:true});
assert.equal(errors.length,0,errors.join('\n'));fs.writeFileSync(`${output}/verification.json`,JSON.stringify({themes:['light','dark-green'],widths:[1440,1024,820,390],noOverflow:true,pageErrors:errors,syntheticData:true,checks:['creation waits for Save Configuration','count and initial rates save together','existing prices retained','individual editing','safe deactivation','sport switching']},null,2));await browser.close();console.log('Facilities layout, creation, editing, deactivation and responsive themes verified.');
})().catch(e=>{console.error(e);process.exit(1)});
