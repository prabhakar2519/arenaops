import {test,expect,openDashboard,DashboardModel} from '../fixtures/dashboard';
import type {Page} from '@playwright/test';

type Sport={id:number;name:string;training:boolean;sessions:boolean};
const SNOOKER:Sport={id:11,name:'Snooker',training:false,sessions:true};
const BADMINTON_TRAINING:Sport={id:12,name:'Badminton',training:true,sessions:true};
const CRICKET_TRAINING:Sport={id:13,name:'Cricket',training:true,sessions:false};

async function business(page:Page,model:DashboardModel,sports:Sport[],eligible=sports.some(s=>s.training)){
 const financial=model.financial();
 await page.route('**/api/academy/command-centre/context',r=>r.fulfill({json:{academyId:1,timezone:'Asia/Kolkata',role:model.role,owner:model.role==='OWNER',trainingEnabled:sports.some(s=>s.training),allowedWidgets:financial?['financial','live']:[],order:financial?['financial','live']:[],hidden:[],preferenceVersion:0,landingPage:financial?'BUSINESS':'FLOOR',landingPath:financial?'/academy/overview':'/academy/dashboard',sports}}));
 await page.route('**/api/academy/context',r=>r.fulfill({json:{eligible,workspaceEligible:true,setupComplete:true,timezone:'Asia/Kolkata',name:'QA Arena'}}));
}
const sidebar=(page:Page)=>page.locator('.workspace-sidebar');
const groupLabels=(page:Page)=>sidebar(page).locator('nav > details > summary .heading-label, nav > a.single-destination .nav-label');
const groupItems=(page:Page,id:string)=>sidebar(page).locator(`details[data-group="${id}"] a .nav-label`);
const mobile=(page:Page)=>page.getByRole('navigation',{name:'Mobile navigation'});
const noOverflow=async(page:Page)=>expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);

test('snooker recreational owner sees recreational hierarchy only',async({page,model},info)=>{
 await page.setViewportSize({width:1440,height:1000});await business(page,model,[SNOOKER]);await openDashboard(page,model);
 await expect(groupLabels(page)).toHaveText(['Dashboard','Operations','Customers & Memberships','Setup & Management','Finance Centre','Subscription & Billing']);
 await expect(groupItems(page,'dashboard')).toHaveText(['Business Overview','Live Floor','Reports & Analytics']);
 await expect(groupItems(page,'operations')).toHaveText(['Session History','Bookings & Reservations','Check-ins']);
 await expect(groupItems(page,'people')).toHaveText(['Customers','Memberships']);
 await expect(groupItems(page,'setup')).toHaveText(['Business Profile','Sports & Activities','Facilities & Resources','Staff & Coaches']);
 for(const hidden of ['Training Dashboard','Students','Action Centre','Business Settings','Help & Support'])await expect(sidebar(page).getByRole('link',{name:hidden,exact:true})).toHaveCount(0);
 await expect(sidebar(page).locator('a[data-nav="live-floor"]')).toHaveClass(/active/);await expect(sidebar(page).locator('details[data-group="dashboard"]')).toHaveClass(/has-active/);
 await sidebar(page).getByRole('link',{name:'Check-ins',exact:true}).click();await expect(page).toHaveURL(/academy\/dashboard\?view=CHECKINS/);
 await expect(page.getByRole('button',{name:/Customer check-ins/})).toHaveAttribute('aria-pressed','true');
 await expect(sidebar(page).locator('a[data-nav="check-ins"]')).toHaveAttribute('aria-current','page');await expect(sidebar(page).locator('a[data-nav="live-floor"]')).not.toHaveClass(/active/);
 await expect(sidebar(page).locator('a[data-nav="memberships"]')).toHaveAttribute('href','/academy/bookings?tab=MEMBERSHIPS');
 await page.screenshot({path:`artifacts/adaptive-navigation/snooker-owner-desktop-${info.project.name}.png`});
});

test('mixed multi-sport owner sees both capabilities once and an adaptive mobile bar',async({page,model},info)=>{
 await page.setViewportSize({width:1440,height:1000});await business(page,model,[SNOOKER,BADMINTON_TRAINING]);await openDashboard(page,model);
 await expect(groupItems(page,'dashboard')).toHaveText(['Business Overview','Live Floor','Training Dashboard','Action Centre','Reports & Analytics']);
 await expect(groupItems(page,'operations')).toHaveText(['Session History','Bookings & Reservations','Check-ins','Training & Batches','Attendance']);
 await expect(groupItems(page,'people')).toHaveText(['Customers','Students','Memberships']);
 await expect(sidebar(page).locator('a[data-nav="memberships"]')).toHaveAttribute('href','/academy/memberships');
 await expect(sidebar(page).locator('a[data-nav="action-centre"]')).toHaveAttribute('href','/academy/training?section=actions');
 await page.screenshot({path:`artifacts/adaptive-navigation/mixed-owner-desktop-${info.project.name}.png`});
 await page.setViewportSize({width:390,height:844});
 await expect(mobile(page).locator('a,button')).toHaveText(['Home','Live Floor','Bookings','Finance','More']);
 await expect(mobile(page).getByRole('link',{name:'Live Floor',exact:true})).toHaveAttribute('aria-current','page');
 await noOverflow(page);await page.screenshot({path:`artifacts/adaptive-navigation/mixed-owner-mobile-${info.project.name}.png`});
 await mobile(page).getByRole('button',{name:'More',exact:true}).click();await expect(sidebar(page)).toBeVisible();
 for(const label of ['Training Dashboard','Students','Memberships','Session History','Subscription & Billing'])await expect(sidebar(page).getByRole('link',{name:label,exact:true})).toBeVisible();
 await page.screenshot({path:`artifacts/adaptive-navigation/mixed-owner-more-${info.project.name}.png`});
 await sidebar(page).getByRole('link',{name:'Session History',exact:true}).click();await expect(page).toHaveURL(/academy\/history/);await expect(sidebar(page)).not.toBeVisible();
});

test('training-only academy hides recreational destinations and uses student wording',async({page,model},info)=>{
 await page.setViewportSize({width:1440,height:1000});await business(page,model,[CRICKET_TRAINING]);await openDashboard(page,model);
 await expect(groupLabels(page)).toContainText(['Students & Memberships']);
 await expect(groupItems(page,'dashboard')).toHaveText(['Business Overview','Training Dashboard','Action Centre','Reports & Analytics']);
 await expect(groupItems(page,'people')).toHaveText(['Students','Memberships']);
 for(const hidden of ['Live Floor','Session History','Bookings & Reservations','Check-ins','Customers'])await expect(sidebar(page).getByRole('link',{name:hidden,exact:true})).toHaveCount(0);
 await page.screenshot({path:`artifacts/adaptive-navigation/training-owner-desktop-${info.project.name}.png`});
 await page.setViewportSize({width:390,height:844});
 await expect(mobile(page).locator('a,button')).toHaveText(['Home','Training','Students','Finance','More']);await noOverflow(page);
 await page.screenshot({path:`artifacts/adaptive-navigation/training-owner-mobile-${info.project.name}.png`});
});

test('recreational staff get operational navigation and unauthorized direct routes stay blocked',async({page,model},info)=>{
 model.role='STAFF';await business(page,model,[SNOOKER]);await page.setViewportSize({width:390,height:844});await openDashboard(page,model);
 await expect(mobile(page).locator('a,button')).toHaveText(['Live Floor','Bookings','Check-in','History','More']);await noOverflow(page);
 await page.screenshot({path:`artifacts/adaptive-navigation/staff-mobile-${info.project.name}.png`});
 await page.setViewportSize({width:1440,height:1000});
 await expect(groupLabels(page)).toHaveText(['Dashboard','Operations']);
 for(const hidden of ['Finance Centre','Reports & Analytics','Customers','Staff & Coaches','Subscription & Billing'])await expect(sidebar(page).getByRole('link',{name:hidden,exact:true})).toHaveCount(0);
 for(const url of ['/finance','/academy/customers','/academy/staff','/academy/reports','/billing']){await page.goto(url);await expect(page).not.toHaveURL(new RegExp(url.replace('/','\\/')+'$'));}
});

test('standard manager without financial grants sees no finance or reports',async({page,model})=>{
 model.role='MANAGER';await business(page,model,[SNOOKER]);await page.setViewportSize({width:1440,height:1000});await openDashboard(page,model);
 for(const hidden of ['Finance Centre','Reports & Analytics','Business Overview','Subscription & Billing','Memberships'])await expect(sidebar(page).getByRole('link',{name:hidden,exact:true})).toHaveCount(0);
 await expect(groupItems(page,'setup')).toContainText(['Sports & Activities','Facilities & Resources','Staff & Coaches']);
});

test('restricted account keeps only owner subscription renewal in navigation',async({page,model},info)=>{
 await page.route('**/api/academy/command-centre/context',r=>r.fulfill({status:403,json:{errorCode:'CUSTOMER_ACCESS_BLOCKED',correlationId:'qa'}}));
 await page.setViewportSize({width:1440,height:1000});await openDashboard(page,model);
 await expect(groupLabels(page)).toHaveText(['Subscription & Billing']);
 await expect(sidebar(page).getByRole('link',{name:'Subscription & Billing',exact:true})).toHaveAttribute('href','/billing');
 await page.screenshot({path:`artifacts/adaptive-navigation/restricted-owner-${info.project.name}.png`});
});

test('desktop sidebar collapses to an icon rail with tooltips and remembers the choice',async({page,model},info)=>{
 await page.setViewportSize({width:1440,height:1000});await business(page,model,[SNOOKER,BADMINTON_TRAINING]);await openDashboard(page,model);
 const before=(await sidebar(page).boundingBox())!.width;
 await page.getByRole('button',{name:'Collapse sidebar',exact:true}).click();
 await expect(sidebar(page)).toHaveClass(/collapsed/);const after=(await sidebar(page).boundingBox())!.width;expect(after).toBeLessThan(before/2);
 const floor=sidebar(page).locator('a[data-nav="live-floor"]');await expect(floor).toHaveAttribute('title','Live Floor');await expect(floor).toHaveAccessibleName('Live Floor');
 await noOverflow(page);await page.screenshot({path:`artifacts/adaptive-navigation/collapsed-desktop-${info.project.name}.png`});
 await page.reload();await expect(sidebar(page)).toHaveClass(/collapsed/);
 await page.getByRole('button',{name:'Expand sidebar',exact:true}).click();await expect(sidebar(page)).not.toHaveClass(/collapsed/);
});

test('active child route expands its group after the user collapsed it',async({page,model})=>{
 await page.setViewportSize({width:1440,height:1000});await business(page,model,[SNOOKER]);await openDashboard(page,model);
 const ops=sidebar(page).locator('details[data-group="operations"]');
 await ops.locator('summary').click();await expect(ops).not.toHaveAttribute('open','');
 await page.evaluate(()=>{history.pushState({},'','/academy/history');dispatchEvent(new PopStateEvent('popstate',{state:{}}));});await expect(page).toHaveURL(/academy\/history$/);await expect(ops).toHaveAttribute('open','');await expect(ops).toHaveClass(/has-active/);
 await expect(ops.locator('a[data-nav="session-history"]')).toHaveAttribute('aria-current','page');
});
