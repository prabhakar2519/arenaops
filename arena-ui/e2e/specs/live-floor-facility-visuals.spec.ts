import {test,expect,openDashboard} from '../fixtures/dashboard';

test('compact artwork follows configured types on available and running cards',async({page,model},info)=>{
 const base=model.facilities[0];
 const badminton={...base,id:5,code:'B1',sport:'BADMINTON',sportName:'Badminton',facilityType:'COURT',surfaceType:'WOODEN'};
 model.facilities=[
  {...base,id:1,code:'E1',facilityType:'ENGLISH'},
  {...base,id:2,code:'SE1',facilityType:'SEMI_ENGLISH'},
  {...base,id:3,code:'F1',facilityType:'FRENCH'},
  {...base,id:4,code:'P1',facilityType:'POOL'},
  badminton
 ];
 model.running({facilityId:1,facilityCode:'E1',facilityType:'ENGLISH'});
 await openDashboard(page,model);
 for(const [code,image] of [['E1','snooker-english'],['SE1','snooker-semi-english'],['F1','snooker-french'],['P1','snooker-pool'],['B1','badminton-wooden']]){
  const card=page.locator('.unified-floor article').filter({has:page.getByRole('heading',{name:code,exact:true})});
  const img=card.locator('ao-facility-visual img');await expect(img).toHaveAttribute('src',new RegExp(`${image}-compact\\.webp$`));
  await expect(img).toBeVisible();const bounds=await img.boundingBox();expect(bounds!.width).toBeLessThanOrEqual(96);expect(bounds!.height).toBeLessThanOrEqual(60);
 }
 await expect(page.locator('.running-card').getByRole('button',{name:'Stop Session'})).toBeVisible();
 await expect(page.locator('.facility-row').filter({has:page.getByRole('heading',{name:'P1',exact:true})}).getByRole('button',{name:'Start Session'})).toBeVisible();
 await page.screenshot({path:info.outputPath('live-floor-compact-visuals.png')});
 await page.getByRole('button',{name:'List',exact:true}).click();await expect(page.locator('.unified-floor')).toHaveClass(/list-mode/);await expect(page.locator('.running-card ao-facility-visual img')).toBeVisible();
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await expect(page.locator('.running-card ao-facility-visual img')).toBeVisible();
});

test('floor cards fit more columns on desktop and remain usable on mobile',async({page,model})=>{
 const base=model.facilities[0];model.facilities=Array.from({length:6},(_,i)=>({...base,id:i+1,code:`E${i+1}`}));
 await page.setViewportSize({width:1440,height:1000});await openDashboard(page,model);
 const cards=page.locator('.unified-floor .facility-row');const first=await cards.nth(0).boundingBox(),third=await cards.nth(2).boundingBox(),fourth=await cards.nth(3).boundingBox();
 expect(first!.y).toBe(third!.y);expect(fourth!.y).toBeGreaterThan(first!.y);expect(first!.width).toBeLessThan(400);
 await page.setViewportSize({width:1920,height:1080});const wideFirst=await cards.nth(0).boundingBox(),wideFourth=await cards.nth(3).boundingBox();expect(wideFirst!.y).toBe(wideFourth!.y);
 await page.setViewportSize({width:390,height:844});const mobileFirst=await cards.nth(0).boundingBox(),mobileSecond=await cards.nth(1).boundingBox();expect(mobileSecond!.y).toBeGreaterThan(mobileFirst!.y);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await expect(cards.first().getByRole('button',{name:'Start Session'})).toBeVisible();
});
