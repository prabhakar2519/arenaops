import {test,expect,openDashboard} from '../fixtures/dashboard';
import {DashboardPage} from '../pages/dashboard';

for (const [width,height] of [[360,800],[390,844],[430,932],[768,1024],[1024,768],[1440,900]]) {
 test(`responsive dashboard ${width}x${height}`,async({page,model},info)=>{
  await page.setViewportSize({width,height});
  await openDashboard(page,model);
  const d=new DashboardPage(page),strip=page.getByRole('navigation',{name:'Dashboard views'});
  const noOverflow=async()=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await noOverflow();
  const buttons=strip.getByRole('button');
  expect(await buttons.evaluateAll(els=>new Set(els.map(el=>el.getBoundingClientRect().top)).size)).toBe(1);
  if(width<=430){
   expect(await strip.evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true);
   await strip.evaluate(el=>el.scrollBy({left:180}));
   expect(await strip.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
   expect(await page.locator('.snapshot-grid').first().evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(2);
  }
  for(const label of ['Customer check-ins','Recent sessions','Unsettled sessions','Reserved sessions','Active floor','Available facilities']){
   await d.select(label);await expect(d.tab(label)).toHaveAttribute('aria-pressed','true');
   const tab=await d.tab(label).boundingBox(),nav=await strip.boundingBox();
   expect(tab!.x).toBeGreaterThanOrEqual(nav!.x);expect(tab!.x+tab!.width).toBeLessThanOrEqual(nav!.x+nav!.width);
   await noOverflow();
  }
  // Route-driven selection must reveal a tab without Playwright scrolling it first.
  await page.goto('/academy/dashboard?view=CHECKINS');
  await expect(d.tab('Customer check-ins')).toHaveAttribute('aria-pressed','true');
  const selected=await d.tab('Customer check-ins').boundingBox(),nav=await strip.boundingBox();
  expect(selected!.x+selected!.width).toBeLessThanOrEqual(nav!.x+nav!.width);
  await d.select('Available facilities');
  await page.getByRole('searchbox',{name:'Find facility'}).fill('English');
  await expect(page.locator('.facility-row')).toHaveCount(1);
  await page.getByRole('button',{name:'Clear filters'}).click();
  await page.getByRole('combobox',{name:'Game type',exact:true}).selectOption('ENGLISH');
  await expect(page.locator('.facility-row')).toHaveCount(1);
  await page.getByRole('button',{name:'Clear filters'}).click();
  const form=await d.manual();await form.getByRole('button',{name:'Start session',exact:true}).click();
  await expect(page.locator('.running-card')).toHaveCount(1);
  await page.getByRole('button',{name:'Pause',exact:true}).click();
  await expect(page.getByRole('button',{name:'Resume',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Resume',exact:true}).click();
  await expect(page.getByRole('button',{name:'Pause',exact:true})).toBeVisible();
  const stop=await d.stop();await expect(stop).toBeVisible();
  await stop.getByRole('checkbox',{name:'Quick stop (no collection recorded)',exact:true}).check();
  await stop.getByRole('button',{name:'Stop session',exact:true}).click();
  await expect(page.locator('.running-card')).toHaveCount(0);
  await noOverflow();
  await page.screenshot({path:info.outputPath(`dashboard-${width}x${height}.png`),fullPage:true});
  if(width<=900){
   const menu=page.getByRole('button',{name:'More',exact:true});
   await menu.click();await expect(menu).toHaveAttribute('aria-expanded','true');
   await page.keyboard.press('Escape');await expect(menu).toBeFocused();
   await menu.click();await page.getByRole('navigation',{name:'Workspace navigation'}).getByRole('link',{name:'Session History',exact:true}).click();
   await expect(menu).toHaveAttribute('aria-expanded','false');await expect(page).toHaveURL(/\/academy\/history/);
  }
 });
}
