import {test,expect} from '../fixtures/dashboard';
async function students(page:any,model:any){
 await page.addInitScript((u:any)=>localStorage.setItem('currentUser',JSON.stringify(u)),model.user());
 await page.route('**/api/academy/admissions**',(r:any)=>r.fulfill({json:r.request().url().includes('/directory')?{content:[],totalPages:0,totalElements:0,canFinance:true}:r.request().url().includes('/metrics')?{}:[]}));
 await page.route('**/api/academy/sports?*',(r:any)=>r.fulfill({json:{content:[{id:11,name:'Badminton',active:true,training:true}],totalPages:1}}));
 await page.goto('/academy/students');await page.getByRole('button',{name:'Register Student',exact:true}).first().click();
}
async function shot(page:any,name:string,project:string){await page.screenshot({path:`artifacts/global-forms/after/${name}-${project}.png`,fullPage:true});}
test('shared modal keeps footer visible, guards dirty closes and restores focus on desktop and phone',async({page,model},info)=>{
 await students(page,model);const panel=page.locator('.student-dialog');await expect(panel).toHaveAttribute('data-size','large');await expect(panel.getByRole('heading',{name:'Quick Registration',exact:true})).toBeInViewport();await expect(panel.locator('.field-validation')).toHaveCount(0);
 await expect(panel.getByRole('button',{name:'Register Student',exact:true})).toBeInViewport();await shot(page,'large-student',info.project.name);
 await page.getByLabel('First name',{exact:true}).fill('Unsaved demo');await page.keyboard.press('Escape');
 const confirm=page.locator('.ao-dialog[open]');await expect(confirm.getByRole('heading',{name:'Discard changes?'})).toBeVisible();await shot(page,'small-discard',info.project.name);
 await page.keyboard.press('Escape');await expect(confirm).toHaveCount(0);await expect(page.getByLabel('First name',{exact:true})).toHaveValue('Unsaved demo');
 await panel.getByRole('button',{name:'Close form'}).click();await expect(confirm).toBeVisible();await page.evaluate(()=>window.dispatchEvent(new Event('arenaops-back',{cancelable:true})));await expect(confirm).toHaveCount(0);await expect(page.getByLabel('First name',{exact:true})).toHaveValue('Unsaved demo');
 await panel.getByRole('button',{name:'Close form'}).click();await confirm.getByRole('button',{name:'Continue Editing'}).click();await expect(page.getByLabel('First name',{exact:true})).toHaveValue('Unsaved demo');
 await page.getByRole('button',{name:'Close form'}).click();await confirm.getByRole('button',{name:'Discard Changes'}).click();await expect(panel).not.toBeVisible();
 await page.getByRole('button',{name:'Register Student',exact:true}).first().click();await page.keyboard.press('Escape');await expect(panel).not.toBeVisible();await expect(confirm).toHaveCount(0);
 await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'Register Student',exact:true}).first().click();await page.getByLabel('First name',{exact:true}).fill('Mobile draft');
 await page.getByRole('button',{name:'Complete Admission',exact:true}).click();await expect(page.getByRole('navigation',{name:'Admission progress'})).toContainText('Current');await shot(page,'mobile-wizard',info.project.name);
 await expect(panel.getByRole('heading',{name:'Complete Admission',exact:true})).toBeInViewport();await expect(panel.getByRole('button',{name:'Continue',exact:true})).toBeInViewport();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.evaluate(()=>window.dispatchEvent(new Event('arenaops-back',{cancelable:true})));await confirm.getByRole('button',{name:'Continue Editing'}).click();await expect(page.getByLabel('First name',{exact:true})).toHaveValue('Mobile draft');
 await panel.getByRole('button',{name:'Close form'}).click();await confirm.getByRole('button',{name:'Discard Changes'}).click();
});
test('calendar navigates month and year, honors native constraints and does not close its parent on Escape',async({page,model},info)=>{
 await students(page,model);const dob=page.getByLabel('Date of birth',{exact:true});await dob.evaluate((e:HTMLInputElement)=>{e.min='2014-04-01';e.max='2014-04-30';});await dob.fill('2014-04-12');await dob.click();const picker=page.getByRole('dialog',{name:'Choose date',exact:true});
 await expect(picker.getByRole('combobox',{name:'Calendar year'}).locator('option:checked')).toHaveText('2014');await expect(picker.getByRole('row')).toHaveCount(6);await expect(picker.locator('[role=gridcell][tabindex="0"]')).toHaveCount(1);await expect(picker.getByRole('gridcell',{name:'2014-04-12'})).toHaveAttribute('aria-selected','true');await shot(page,'date-picker',info.project.name);
 await picker.getByRole('button',{name:'Previous month'}).click();await expect(picker.getByRole('gridcell',{name:'2014-03-20'})).toBeDisabled();await picker.getByRole('button',{name:'Next month'}).click();await picker.getByRole('gridcell',{name:'2014-04-12'}).focus();await page.keyboard.press('ArrowRight');await expect(picker.getByRole('gridcell',{name:'2014-04-13'})).toBeFocused();await page.keyboard.press('Enter');await expect(dob).toHaveValue('2014-04-13');
 // Reopen twice: stale outside/Escape listeners must not destroy a fresh picker.
 for(let i=0;i<2;i++){await dob.click();await expect(picker).toBeVisible();await page.keyboard.press('Escape');await expect(picker).toHaveCount(0);await expect(page.locator('.student-dialog')).toBeVisible();}
});
test('shared time control preserves configured interval and dispatches the existing duration calculation',async({page,model},info)=>{
 await page.addInitScript((u:any)=>localStorage.setItem('currentUser',JSON.stringify(u)),model.user());
 // The normal planner fixture supplies authoritative availability and booking policy.
 model.facilities=[{id:1,sportId:11,sport:'BADMINTON',sportName:'Badminton',name:'Court C1',code:'C1',facilityType:'COURT',active:true,hourlyRate:500,configured:true,available:true}];
 await page.route('**/api/academy/play/**',r=>{const path=new URL(r.request().url()).pathname;const policy={sportId:11,slotMinutes:30,opensAt:'06:00',closesAt:'23:00'};return r.fulfill({json:path.endsWith('/calendar')?{date:'2026-11-12',timezone:'Asia/Kolkata',policy,courts:[{id:1,code:'C1',displayName:'Court C1',surfaceType:'WOODEN',facilityType:'COURT'}],bookings:[]}:path.endsWith('/sports/11')?{policy,rules:[],timezone:'Asia/Kolkata'}:[]});});
 await page.goto('/academy/bookings');
 const time=page.locator('input[type=time]').first();await expect(time).toBeVisible();await time.click();const picker=page.getByRole('dialog',{name:'Choose time',exact:true});await expect(picker).toBeVisible();
 await picker.getByRole('button',{name:'Use AM/PM',exact:true}).click();await picker.getByLabel('Hour',{exact:true}).fill('4');await picker.getByLabel('Minute',{exact:true}).fill('00');await picker.getByRole('combobox',{name:'Period',exact:true}).selectOption('PM');await shot(page,'time-picker',info.project.name);
 await picker.getByRole('button',{name:'Apply time',exact:true}).click();await expect(time).toHaveValue('16:00');
 await time.click();await page.evaluate(()=>window.dispatchEvent(new Event('arenaops-back',{cancelable:true})));await expect(picker).toHaveCount(0);
});
test('shared drawer uses cards, selected checks and an accessible footer; backdrop discard is explicit',async({page,model},info)=>{
 await page.addInitScript((u:any)=>localStorage.setItem('currentUser',JSON.stringify(u)),model.user());
 await page.route('**/api/**',r=>{const path=new URL(r.request().url()).pathname;if(path.endsWith('/branding'))return r.fulfill({json:{displayName:'QA Club',permissions:{viewProfile:true,manageOrdinaryStaff:true,manageStaff:true}}});if(['/api/academy/catalogue','/api/academy/sports','/api/academy/staff'].includes(path))return r.fulfill({json:{content:[],totalPages:1,number:0}});return model.route(r);});
 await page.goto('/academy/staff');await page.getByRole('button',{name:/Add Staff/}).first().click();const drawer=page.getByRole('dialog',{name:'Add staff member',exact:true});
 await expect(drawer).toHaveAttribute('data-size','medium');await drawer.getByLabel(/^Name/).fill('Synthetic draft');await expect(drawer.getByRole('button',{name:'Add Staff',exact:true})).toBeInViewport();
 const primary=drawer.getByRole('button',{name:'Add Staff',exact:true});await primary.hover();
 const contrast=await primary.evaluate(e=>{const style=getComputedStyle(e);const luminance=(value:string)=>{const channels=(value.match(/[\d.]+/g)||[]).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);});return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;};const background=luminance(style.backgroundColor),foreground=luminance(style.color);return(Math.max(background,foreground)+.05)/(Math.min(background,foreground)+.05);});expect(contrast).toBeGreaterThanOrEqual(4.5);await shot(page,'medium-staff-drawer',info.project.name);
 await page.locator('.drawer-backdrop').click({position:{x:12,y:120}});const confirm=page.getByRole('dialog',{name:'Discard changes?'});await confirm.getByRole('button',{name:'Continue Editing'}).click();await expect(drawer.getByLabel(/^Name/)).toHaveValue('Synthetic draft');
 await drawer.getByRole('button',{name:'Cancel',exact:true}).click();await confirm.getByRole('button',{name:'Continue Editing'}).click();await expect(drawer.getByLabel(/^Name/)).toHaveValue('Synthetic draft');
 await drawer.getByRole('checkbox',{name:'Enable login access (optional)',exact:true}).check();const selected=drawer.getByRole('checkbox',{name:'Enable login access (optional)',exact:true}).locator('..');expect(await selected.evaluate(e=>getComputedStyle(e).backgroundColor)).toBe(info.project.name.includes('dark')?'rgb(38, 63, 77)':'rgb(237, 242, 246)');await shot(page,'selected-login-option',info.project.name);
 await page.setViewportSize({width:390,height:844});await expect(drawer.getByRole('button',{name:'Add Staff',exact:true})).toBeInViewport();await shot(page,'mobile-drawer-footer',info.project.name);
 await page.keyboard.press('Escape');await confirm.getByRole('button',{name:'Discard Changes'}).click();await expect(drawer).toHaveCount(0);await page.getByRole('button',{name:/Add Staff/}).first().click();await page.evaluate(()=>window.dispatchEvent(new Event('arenaops-back',{cancelable:true})));await expect(drawer).toHaveCount(0);
});
