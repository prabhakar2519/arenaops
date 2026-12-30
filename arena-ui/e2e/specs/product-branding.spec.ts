import {test,expect,openDashboard} from '../fixtures/dashboard';
import path from 'node:path';

const screenshot = (name:string, project:string) => path.resolve('artifacts/branding-review', `${name}-${project}.png`);

test('product branding is visible on public and sign-in screens', async ({page},testInfo) => {
  await page.goto('/?public=true');
  const mark=page.locator('.website-nav ao-product-logo img:visible');
  await expect(mark).toBeVisible();
  await expect(mark).toHaveJSProperty('naturalWidth',810);
  await page.screenshot({path:screenshot('homepage',testInfo.project.name)});
  await page.goto('/login');
  await expect(page.locator('.login-card ao-product-logo img:visible')).toBeVisible();
  await page.screenshot({path:screenshot('login',testInfo.project.name)});
  await page.goto('/register');
  await expect(page.locator('.registration-card ao-product-logo img:visible')).toBeVisible();
});

test('business branding remains primary alongside the product mark',async({page,model},testInfo)=>{
  await page.route('**/api/business-profile/**', route => {
    if (new URL(route.request().url()).pathname.endsWith('/branding')) return route.fulfill({json:{displayName:'QA Snooker Club',logoUrl:'/api/business-profile/logo?revision=1',permissions:{viewProfile:true}}});
    if (new URL(route.request().url()).pathname.endsWith('/logo')) return route.fulfill({path:'public/images/games/logo_pool.png',contentType:'image/png'});
    return route.fallback();
  });
  await openDashboard(page,model);
  await expect(page.locator('.logo-text')).toHaveText('QA Snooker Club');
  await expect(page.locator('ao-business-logo')).toBeVisible();
  await expect(page.locator('ao-business-logo img')).toHaveAttribute('alt','Business logo');
  await expect(page.locator('.powered-logo img:visible')).toBeVisible();
  await page.screenshot({path:screenshot('workspace',testInfo.project.name)});
});
