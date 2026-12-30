import {test,expect,openDashboard} from '../fixtures/dashboard';

test.use({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
test('touch activates floor filters, session controls and mobile navigation',async({page,model})=>{
 await openDashboard(page,model);
 const available=page.getByRole('button',{name:/^Available \d/}).last();await available.tap();await expect(available).toHaveAttribute('aria-pressed','true');
 await page.locator('.facility-row').first().getByRole('button',{name:'Start Session',exact:true}).tap();
 const dialog=page.locator('form.dialog');await expect(dialog).toBeVisible();await dialog.getByRole('button',{name:'Cancel',exact:true}).tap();await expect(dialog).toHaveCount(0);
 const more=page.getByRole('navigation',{name:'Mobile navigation'}).getByRole('button',{name:'More'});await more.tap();await expect(more).toHaveAttribute('aria-expanded','true');await more.tap();await expect(more).toHaveAttribute('aria-expanded','false');
});
