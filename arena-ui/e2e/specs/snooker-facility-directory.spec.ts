import {test,expect} from '../fixtures/dashboard';
import type {Page} from '@playwright/test';
const sport={id:11,version:0,name:'Snooker',catalogueCode:'SNOOKER',active:true,sessions:true,training:false};
const types=['ENGLISH','SEMI_ENGLISH','FRENCH','POOL'] as const;
const tables=types.map((facilityType,i)=>({facilityId:i+1,registeredSportId:11,code:['E1','SE1','F1','P1'][i],facilityType,displayName:i===0?'Club table':null,hourlyRate:300+i*20,frameRate:50+i*10,active:i!==1,configured:true,version:0,surfaceType:null}));
async function openTables(page:Page,user:unknown){
 await page.route('**/api/v1/academies/current/facilities/context',r=>r.fulfill({json:{academyId:1,sports:[sport],limits:{maxPerType:50,maxBulk:200}}}));
 await page.route('**/api/v1/academies/1/sports/11/facilities',r=>r.fulfill({json:{facilities:tables}}));
 await page.addInitScript(value=>localStorage.setItem('currentUser',JSON.stringify(value)),user);
 await page.goto('/academy/facilities?sportId=11');await expect(page.getByRole('heading',{name:'Manage Tables & Rates'})).toBeVisible();
}
test('table types render their matching assets and filter without losing form identity',async({page,model},info)=>{
 await openTables(page,model.user());await expect(page.locator('.court-tile')).toHaveCount(4);
 for(const [i,name] of ['english','semi-english','french','pool'].entries())await expect(page.locator('.court-tile img').nth(i)).toHaveAttribute('src',new RegExp(`snooker-${name}\\.webp$`));
 await expect(page.locator('.court-tile').first()).toContainText('Club table');await expect(page.locator('.court-tile').first()).toContainText('₹50/frame');await expect(page.locator('.court-tile').nth(1)).toContainText('Inactive');
 await page.getByRole('combobox',{name:'Table type'}).selectOption('FRENCH');await expect(page.locator('.court-tile')).toHaveCount(1);await expect(page.locator('.court-tile')).toContainText('F1');
 await page.getByRole('button',{name:'List',exact:true}).click();await expect(page.locator('.court-grid')).toHaveClass(/court-list/);await page.getByRole('combobox',{name:'Table type'}).selectOption('ALL');await page.getByRole('button',{name:'Grid',exact:true}).click();
 await page.screenshot({path:info.outputPath('snooker-desktop.png'),fullPage:true});await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();await page.screenshot({path:info.outputPath('snooker-mobile.png'),fullPage:true});
 await page.getByRole('tab',{name:'Facility QR Codes'}).click();await expect(page.getByRole('tabpanel',{name:'Facility QR Codes'})).toBeVisible();
});
test('snooker editor preserves both hourly and frame rates in the existing save',async({page,model})=>{
 let changes:{facilityId:number;version:number;hourlyRate?:number;frameRate?:number}[]=[];
 await page.route('**/api/v1/academies/1/facilities/bulk',async r=>{changes=r.request().postDataJSON().facilities;await r.fulfill({json:{facilities:changes.map(change=>({...tables.find(table=>table.facilityId===change.facilityId),...change,version:1}))}});});
 await openTables(page,model.user());await page.getByRole('button',{name:'Edit E1'}).click();await page.getByRole('spinbutton',{name:'Hourly rate for E1'}).fill('400');await page.getByRole('spinbutton',{name:'Frame rate for E1'}).fill('90');await page.getByRole('button',{name:'Apply to draft'}).click();
 await page.getByRole('button',{name:'Save Configuration'}).click();await page.getByRole('dialog',{name:'Save table configuration?'}).getByRole('button',{name:'Save Configuration'}).click();
 await expect.poll(()=>changes.length).toBe(1);expect(changes[0]).toEqual({facilityId:1,version:0,hourlyRate:400,frameRate:90});await expect(page.locator('.court-tile').first()).toContainText('₹90/frame');
});
test('snooker add and bulk controls retain separate frame rates',async({page,model})=>{
 await openTables(page,model.user());await page.getByRole('button',{name:'Bulk Edit Rates'}).click();await page.getByRole('spinbutton',{name:'Hourly rate (₹)'}).fill('600');await page.getByRole('button',{name:'Apply Rate to All'}).click();await expect(page.locator('.court-tile').first()).toContainText('₹600');await expect(page.locator('.court-tile').first()).toContainText('₹50/frame');
 await page.getByRole('button',{name:'Discard Changes'}).click();await page.getByRole('dialog',{name:'Discard facility changes?'}).getByRole('button',{name:'Discard Changes'}).click();await page.getByRole('button',{name:'+ Add Tables'}).click();await expect(page.locator('#new-frame-0')).toBeVisible();await expect(page.locator('#quantity-0')).toBeVisible();
});
test('table cards use three columns on wide screens and one on mobile',async({page,model})=>{
 await page.setViewportSize({width:1920,height:1080});await openTables(page,model.user());
 const cards=page.locator('.court-tile');const first=await cards.nth(0).boundingBox(),second=await cards.nth(1).boundingBox(),third=await cards.nth(2).boundingBox(),fourth=await cards.nth(3).boundingBox();
 expect(first!.y).toBe(second!.y);expect(first!.y).toBe(third!.y);expect(fourth!.y).toBeGreaterThan(first!.y);
 await page.setViewportSize({width:390,height:844});const mobileFirst=await cards.nth(0).boundingBox(),mobileSecond=await cards.nth(1).boundingBox();expect(mobileSecond!.y).toBeGreaterThan(mobileFirst!.y);expect(mobileSecond!.x).toBe(mobileFirst!.x);
});
