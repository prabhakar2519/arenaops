// Temporary iPhone/WebKit probe for SIT. Credentials come only from env vars; nothing is stored.
import {webkit,devices} from 'playwright';
const BASE=process.env.SIT_URL||'https://sit.arenaops.in', OUT=new URL('./out/',import.meta.url).pathname;
const log=(...a)=>console.log(...a);
const b=await webkit.launch();const ctx=await b.newContext({...devices['iPhone 15']});const page=await ctx.newPage();
const errors=[];
page.on('pageerror',e=>errors.push('PAGEERROR '+e.message+'\n'+(e.stack||'').split('\n').slice(0,4).join('\n')));
page.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push('CONSOLE.'+m.type()+' '+m.text().slice(0,400));});
page.on('requestfailed',r=>errors.push('REQFAILED '+r.method()+' '+r.url().replace(BASE,'')+' '+(r.failure()?.errorText||'')));
page.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+' '+r.request().method()+' '+r.url().replace(BASE,''));});
await page.goto(BASE+'/login',{waitUntil:'domcontentloaded'});
const user=page.locator('input[name=username]');
try{await user.waitFor({timeout:12000});}catch{await page.locator('.login-action:not([disabled])').first().tap({timeout:15000});await user.waitFor({timeout:30000});}
log('Reached Keycloak form:',page.url().replace(/\?.*/,''));
if(!process.env.SIT_USER){log('No SIT_USER set: dry run only.');await b.close();process.exit(0);}
await page.fill('input[name=username]',process.env.SIT_USER);await page.fill('input[name=password]',process.env.SIT_PASS||'');
await page.locator('#kc-login, [type=submit]').first().tap();
await page.waitForURL(u=>!u.pathname.startsWith('/auth')&&!u.pathname.includes('callback')&&!u.pathname.startsWith('/login'),{timeout:45000});
await page.waitForTimeout(6000);
log('After login URL:',page.url().replace(BASE,''));
await page.screenshot({path:OUT+'1-after-login.png'});
const state=async()=>page.evaluate(()=>({dialogsOpen:document.querySelectorAll('dialog[open]').length,modal:(()=>{try{return document.querySelectorAll('dialog:modal').length}catch{return 'n/a'}})(),
 popoverOpen:(()=>{try{return document.querySelectorAll(':popover-open').length}catch{return 'n/a'}})(),inert:document.querySelectorAll('[inert]').length,
 htmlVisibility:document.documentElement.style.visibility,bodyOverflow:document.body.style.overflow,active:document.activeElement?.tagName+'.'+document.activeElement?.className}));
log('State:',JSON.stringify(await state()));
const top=async(x,y)=>page.evaluate(([x,y])=>{const e=document.elementFromPoint(x,y);if(!e)return 'none';const cs=getComputedStyle(e);return `${e.tagName}.${String(e.className).slice(0,60)}#${e.id} pos=${cs.position} z=${cs.zIndex} pe=${cs.pointerEvents} parent=${e.parentElement?.tagName}.${String(e.parentElement?.className).slice(0,40)}`;},[x,y]);
const vp=page.viewportSize();
for(const [x,y] of [[vp.width/2,vp.height/2],[30,30],[vp.width-30,30],[vp.width/2,vp.height-30],[vp.width/2,200]])log(`top@${x|0},${y|0}:`,await top(x,y));
const targets=[['header menu','.mobile-menu-button'],['bottom More','nav[aria-label="Mobile navigation"] button'],['first bottom link','nav[aria-label="Mobile navigation"] a']];
let i=2;
for(const [name,sel] of targets){const el=page.locator(sel).first();if(!await el.count()){log(name,': not found');continue;}
 const box=await el.boundingBox();if(!box){log(name,': not visible');continue;}
 const cx=box.x+box.width/2,cy=box.y+box.height/2;
 const before={url:page.url(),exp:await el.getAttribute('aria-expanded').catch(()=>null)};
 log(`${name}: box=${JSON.stringify(box)} top=`,await top(cx,cy));
 await page.touchscreen.tap(cx,cy);await page.waitForTimeout(1500);
 log(`${name}: after tap url ${before.url===page.url()?'UNCHANGED':'-> '+page.url().replace(BASE,'')} aria-expanded ${before.exp} -> ${await el.getAttribute('aria-expanded').catch(()=>'(gone)')}`);
 await page.screenshot({path:OUT+`${i++}-after-${name.replace(/\W+/g,'-')}.png`});
}
log('State after taps:',JSON.stringify(await state()));
log('\n=== Errors / failed requests ('+errors.length+') ===');for(const e of errors.slice(0,60))log(e);
await b.close();
