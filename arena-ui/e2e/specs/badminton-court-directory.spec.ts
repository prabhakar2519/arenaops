import {test,expect} from '../fixtures/dashboard';
import type {Page} from '@playwright/test';

const sport={id:12,version:0,name:'Badminton',catalogueCode:'BADMINTON',active:true,sessions:true,training:false};
const courts=(count:number)=>Array.from({length:count},(_,i)=>({facilityId:i+1,registeredSportId:12,code:`C${i+1}`,facilityType:'COURT',displayName:null,hourlyRate:500+i*10,frameRate:null,active:i!==1,configured:true,version:0,surfaceType:i%2?'WOODEN':'SYNTHETIC'}));
async function openCourts(page:Page,user:unknown,rows:ReturnType<typeof courts>){
 await page.route('**/api/v1/academies/current/facilities/context',r=>r.fulfill({json:{academyId:1,sports:[sport],limits:{maxPerType:50,maxBulk:200}}}));
 await page.route('**/api/v1/academies/1/sports/12/facilities',r=>r.fulfill({json:{facilities:rows}}));
 await page.addInitScript(value=>localStorage.setItem('currentUser',JSON.stringify(value)),user);
 await page.goto('/academy/facilities?sportId=12');
 await expect(page.getByRole('heading',{name:'Manage Courts & Rates'})).toBeVisible();
}
for(const count of [0,1,4,10,21])test(`renders ${count} configured courts`,async({page,model})=>{
 await openCourts(page,model.user(),courts(count));await expect(page.locator('.court-tile')).toHaveCount(count);
 if(!count)await expect(page.getByText('No courts yet.',{exact:false})).toBeVisible();
 else {await expect(page.locator('.court-tile').first().getByText('Active',{exact:true})).toBeVisible();await expect(page.locator('.court-tile img').first()).toHaveAttribute('src',/badminton-synthetic\.webp$/);}
 if(count>1){await expect(page.locator('.court-tile').nth(1).getByText('Inactive',{exact:true})).toBeVisible();await expect(page.locator('.court-tile img').nth(1)).toHaveAttribute('src',/badminton-wooden\.webp$/);}
});
test('filters surfaces, switches layouts and retains the correct edited court',async({page,model},testInfo)=>{
 await openCourts(page,model.user(),courts(4));await page.getByRole('combobox',{name:'Surface',exact:true}).selectOption('WOODEN');await expect(page.locator('.court-tile')).toHaveCount(2);
 await page.getByRole('button',{name:'Edit C2'}).click();await page.getByLabel('Hourly rate for C2').fill('675');await page.getByRole('button',{name:'Apply to draft'}).click();await expect(page.getByRole('button',{name:'Save Configuration'})).toBeEnabled();
 await page.getByRole('button',{name:'List',exact:true}).click();await expect(page.locator('.court-grid')).toHaveClass(/court-list/);
 await page.getByRole('combobox',{name:'Surface',exact:true}).selectOption('ALL');await expect(page.locator('.court-tile')).toHaveCount(4);await expect(page.locator('.court-tile').filter({hasText:'C2'})).toContainText('675');
 await page.getByRole('button',{name:'Discard Changes'}).click();await page.getByRole('button',{name:/Discard Changes/i}).last().click();await expect(page.getByRole('button',{name:'Save Configuration'})).toBeDisabled();
 await page.getByRole('button',{name:'Grid',exact:true}).click();await page.screenshot({path:testInfo.outputPath('badminton-desktop.png'),fullPage:true});
 await page.setViewportSize({width:390,height:844});await expect(page.locator('.court-tile')).toHaveCount(4);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();await page.screenshot({path:testInfo.outputPath('badminton-mobile.png'),fullPage:true});
 await page.getByRole('tab',{name:'Facility QR Codes'}).click();await expect(page.getByRole('tabpanel',{name:'Facility QR Codes'})).toBeVisible();
});
test('bulk rates and deactivation are saved through existing confirmation',async({page,model})=>{
 const rows=courts(4);let saved:any[]=[];
 await page.route('**/api/v1/academies/1/facilities/bulk',async route=>{const data=route.request().postDataJSON();saved=data.facilities;await route.fulfill({json:{facilities:saved.map(change=>({...rows.find(row=>row.facilityId===change.facilityId),...change,version:1}))}});});
 await openCourts(page,model.user(),rows);await page.getByRole('button',{name:'Bulk Edit Rates'}).click();await page.getByRole('spinbutton',{name:'Hourly rate (₹)'}).fill('650');await page.getByRole('button',{name:'Apply Rate to All'}).click();
 await page.getByLabel('More actions for C1').click();await page.getByRole('button',{name:'Deactivate',exact:true}).click();await expect(page.locator('.court-tile').first()).toContainText('Inactive');
 await page.getByRole('button',{name:'Save Configuration'}).click();await page.getByRole('dialog',{name:'Save court configuration?'}).getByRole('button',{name:'Save Configuration'}).click();
 await expect.poll(()=>saved.length).toBe(4);expect(saved.find(row=>row.facilityId===1)).toMatchObject({hourlyRate:650,active:false,version:0});await expect(page.getByRole('button',{name:'Save Configuration'})).toBeDisabled();
});
test('adding courts uses existing generation and rate save workflow',async({page,model})=>{
 const rows=courts(1);let creates=0,patches=0;
 await page.route('**/api/v1/academies/1/sports/12/facilities/bulk',async route=>{creates++;expect(route.request().postDataJSON()).toEqual({facilities:[{facilityType:'COURT',count:1}]});await route.fulfill({json:{facilities:[{...courts(2)[1],surfaceType:null,hourlyRate:null,active:true}]}});});
 await page.route('**/api/v1/academies/1/facilities/bulk',async route=>{patches++;const changes=route.request().postDataJSON().facilities as {facilityId:number;version:number;hourlyRate?:number;surfaceType?:string|null;active?:boolean}[];await route.fulfill({json:{facilities:changes.map(change=>({...courts(2)[1],...change,version:1,active:true}))}});});
 await openCourts(page,model.user(),rows);await page.getByRole('button',{name:'+ Add Courts'}).click();await page.locator('#new-surface-0').selectOption('WOODEN');await page.locator('#quantity-0').fill('1');await page.locator('#new-rate-0').fill('700');await page.getByRole('button',{name:'Save Configuration'}).click();
 await expect.poll(()=>patches).toBe(1);expect(creates).toBe(1);await expect(page.locator('.court-tile')).toHaveCount(2);await expect(page.locator('.court-tile').last()).toContainText('Wooden Court');await expect(page.locator('.court-tile').last()).toContainText('700');
});
test('drawer discard does not change the saved court draft',async({page,model})=>{
 await openCourts(page,model.user(),courts(1));await page.getByRole('button',{name:'Edit C1'}).click();await page.getByLabel('Hourly rate for C1').fill('800');await page.getByRole('button',{name:'Close editor'}).click();
 const confirmation=page.getByRole('dialog',{name:'Discard changes?'});await expect(confirmation).toBeVisible();await confirmation.getByRole('button',{name:'Discard Changes'}).click();await expect(page.getByRole('dialog',{name:'Edit C1'})).toHaveCount(0);await expect(page.locator('.court-tile').first()).toContainText('500');await expect(page.getByRole('button',{name:'Save Configuration'})).toBeDisabled();
});
test('same-surface courts and overflow actions support keyboard use',async({page,model})=>{
 const rows=courts(4).map(row=>({...row,surfaceType:'SYNTHETIC'}));await openCourts(page,model.user(),rows);
 await expect(page.getByRole('combobox',{name:'Surface'}).locator('option')).toHaveCount(2);await page.getByRole('combobox',{name:'Surface'}).selectOption('SYNTHETIC');await expect(page.locator('.court-tile')).toHaveCount(4);
 const menu=page.getByLabel('More actions for C1');await menu.focus();await page.keyboard.press('Enter');await expect(page.getByRole('button',{name:'Deactivate',exact:true})).toBeVisible();await page.getByRole('button',{name:'Deactivate',exact:true}).focus();await page.keyboard.press('Enter');await expect(page.locator('.court-tile').first()).toContainText('Inactive');
});
