import {test,expect,openDashboard} from '../fixtures/dashboard';

for(const mode of ['light','dark-green'])for(const width of [320,360,375,390,412,768,1024,1440,1920]) {
 test(`Emerald Frost ${mode} ${width}px`,async({page,model})=>{
  await page.setViewportSize({width,height:900});
  await page.addInitScript(theme=>localStorage.setItem('arenaops-theme',theme),mode);
  // Include both badminton surfaces alongside the existing English snooker table.
  model.facilities.push(...[4,5,6,7].map((id)=>({...model.facilities[0],id,name:id===4?'Wooden Court':id===5?'Synthetic Court':`Court ${id}`,sport:'BADMINTON',sportName:'Badminton',code:`C${id}`,facilityType:'COURT',surfaceType:id===4?'WOODEN':'SYNTHETIC'})));
  await openDashboard(page,model);
  await expect(page.locator('body')).toHaveClass(new RegExp(mode));
  const sidebar=page.locator('.workspace-sidebar'),header=page.locator('.main-header'),card=page.locator('.facility-row').first();
  if(width>900){
   await expect(sidebar).toHaveCSS('background-color','rgb(6, 78, 59)');
   await expect(sidebar.locator('a.active')).toHaveCSS('background-color','rgb(6, 95, 70)');
   await expect(header).toHaveCSS('background-color','rgb(6, 78, 59)');
  } else {
   await expect(header).toHaveCSS('background-color','rgb(6, 78, 59)');
   await expect(page.getByRole('navigation',{name:'Mobile navigation'})).toBeVisible();
   await expect(page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('link',{name:'Live Floor',exact:true})).toHaveCSS('color','rgb(4, 120, 87)');
   await expect(page.getByRole('link',{name:'Attendance',exact:true})).toHaveCount(0);
   await page.getByRole('button',{name:'More',exact:true}).click();
   await expect(sidebar).toBeVisible();await expect(sidebar).toHaveCSS('background-color','rgb(6, 78, 59)');
   await expect(sidebar.getByRole('link',{name:'Facilities & Resources'})).toBeVisible();
   if(width===390)await page.screenshot({path:`artifacts/emerald-frost-drawer-${mode}-${width}.png`});
   await page.keyboard.press('Escape');await expect(sidebar).not.toBeVisible();
  }
  await expect(card).toHaveCSS('background-color',mode==='light'?'rgb(226, 245, 236)':'rgb(24, 58, 47)');
  await expect(card.locator('header')).toHaveCSS('background-color',mode==='light'?'rgb(203, 234, 219)':'rgb(32, 72, 58)');
  await expect(card.locator('ao-sport-icon svg')).toBeVisible();
  await expect(card.locator('header h2')).toHaveCSS('color',mode==='light'?'rgb(6, 95, 70)':'rgb(240, 253, 244)');
  await expect(card.getByRole('button',{name:'Start session',exact:true})).toHaveCSS('background-color','rgb(4, 120, 87)');
  await expect(card.getByRole('button',{name:'Start session',exact:true})).toHaveCSS('color','rgb(255, 255, 255)');
  await expect(card.getByRole('button',{name:'Reserve',exact:true})).toHaveCSS('background-color',mode==='light'?'rgb(255, 255, 255)':'rgb(32, 72, 58)');
  await expect(page.locator('.facility-grid ao-court-visual')).toHaveCount(0);
  await expect(page.locator('.facility-row').filter({hasText:'Wooden Court'})).toContainText('WOODEN');
  await expect(page.locator('.facility-row').filter({hasText:'Synthetic Court'})).toContainText('SYNTHETIC');
  const columns=await page.locator('.facility-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
  if(width>=360&&width<=600)expect(columns).toBe(2);if(width===320)expect(columns).toBe(1);if(width>=1440)expect(columns).toBeGreaterThanOrEqual(3);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  if([320,390,768,1440,1920].includes(width))await page.screenshot({path:`artifacts/emerald-frost-${mode}-${width}.png`,fullPage:true});
 });
}

test('eligible operational manager gets Attendance; More and hardware back preserve the current route',async({page,model})=>{
 model.role='MANAGER';
 await page.setViewportSize({width:390,height:844});
 await page.route('**/api/academy/context',r=>r.fulfill({json:{eligible:true,workspaceEligible:true,setupComplete:true,timezone:'Asia/Kolkata',name:'Training Academy'}}));
 await page.route('**/api/academy/command-centre/context',r=>r.fulfill({json:{academyId:1,timezone:'Asia/Kolkata',role:'MANAGER',owner:false,trainingEnabled:true,allowedWidgets:[],order:[],hidden:[],preferenceVersion:0,landingPage:'FLOOR',landingPath:'/academy/dashboard',sports:[{id:11,name:'Snooker',training:false,sessions:true},{id:12,name:'Badminton',training:true,sessions:true}]}}));
 await openDashboard(page,model);
 const nav=page.getByRole('navigation',{name:'Mobile navigation'});
 await expect(nav.getByRole('link',{name:'Bookings'})).toHaveAttribute('href','/academy/bookings');
 await expect(nav.locator('a,button')).toHaveCount(5);
 await nav.getByRole('button',{name:'More'}).click();await expect(page.locator('.workspace-sidebar')).toBeVisible();
 await expect(page.getByRole('navigation',{name:'Workspace navigation'}).getByRole('link',{name:'Attendance',exact:true})).toHaveAttribute('href','/academy/attendance');
 expect(await page.evaluate(()=>window.dispatchEvent(new Event('arenaops-back',{cancelable:true})))).toBe(false);
 await expect(page.locator('.workspace-sidebar')).not.toBeVisible();await expect(page).toHaveURL(/academy\/dashboard/);
});

for(const mode of ['light','dark-green'])for(const width of [390,1440])test(`Emerald Frost running facility ${mode} ${width}px`,async({page,model})=>{
 await page.clock.setFixedTime(new Date('2026-11-12T06:30:00Z'));
 await page.setViewportSize({width,height:900});
 await page.addInitScript(theme=>localStorage.setItem('arenaops-theme',theme),mode);
 model.running();await openDashboard(page,model);
 await page.getByRole('button',{name:/^Active floor/}).click();
 const card=page.locator('.running-card');await expect(card).toContainText('QA Guest');
 await expect(card.locator('.timer')).toHaveText('00:15:33');
 await expect(card.getByRole('button',{name:'Stop session',exact:true})).toBeVisible();
 await expect(card.locator('ao-sport-icon svg')).toBeVisible();
 await expect(card).toHaveCSS('background-color','rgb(239, 246, 255)');
 if(width<900){
  await card.getByRole('button',{name:'Stop session',exact:true}).scrollIntoViewIfNeeded();
  const button=await card.getByRole('button',{name:'Stop session',exact:true}).boundingBox(),nav=await page.locator('.mobile-bottom-nav').boundingBox();
  expect(button!.y+button!.height).toBeLessThanOrEqual(nav!.y);
 }
 await page.screenshot({path:`artifacts/emerald-frost-running-${mode}-${width}.png`,fullPage:true});
});
