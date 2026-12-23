import {test,expect,openDashboard,NOW} from '../fixtures/dashboard';
import {adminSetup} from '../fixtures/admin';
const shots='artifacts/arena-fusion-standardization';
const sport={id:11,version:0,name:'Snooker',catalogueCode:'SNOOKER',active:true,sessions:true,training:false};
// Isolated browser contracts. These are QA records, never written to the local API.
async function setup(page:any,model:any){
 await page.addInitScript((u:any)=>localStorage.setItem('currentUser',JSON.stringify(u)),model.user());
 await page.route('**/api/academy/sports?*',(r:any)=>r.fulfill({json:{content:[sport],totalPages:1,number:0}}));
 await page.route('**/api/academy/sports/11',(r:any)=>r.fulfill({json:sport}));
 await page.route('**/api/academy/catalogue?*',(r:any)=>r.fulfill({json:{content:[],totalPages:1,number:0}}));
 const profile={version:1,displayName:'QA Snooker Club',businessType:'SPORTS_CLUB',publicPhone:'9876543210',publicContactEmail:'owner@example.test',city:'Hyderabad',permissions:{viewProfile:true,editProfile:true}};
 await page.route('**/api/business-profile',(r:any)=>r.fulfill({json:profile}));
 await page.route('**/api/billing',(r:any)=>r.fulfill({json:{academy:'QA Snooker Club',status:'ACTIVE',currentPlan:'Single Sport',sportsEntitlement:'SINGLE',currentPrice:1499,currentCurrency:'INR',billingCycle:'MONTHLY',paymentStatus:'PAID',remainingTrialDays:0,plans:[],pendingOrder:null}}));
 await page.route('**/api/v1/academies/1/sports/11/facilities',(r:any)=>r.fulfill({json:{facilities:[{id:1,version:0,code:'E1',displayName:'Match Table',facilityType:'ENGLISH',surfaceType:null,active:true,hourlyRate:220,ratePerFrame:80}]}}));
}
for(const [path,title,name] of [
 ['/academy/history','Session History','session-history'],['/academy/reports','Business Reports','reports'],['/business-profile','Business Profile','business-profile'],
 ['/academy/sports','Sports & Activities','sports'],['/academy/sports/11/configure','Configure Snooker','sport-settings'],['/academy/facilities?sportId=11','Manage Tables & Rates','facilities'],['/billing','Subscription & Billing','subscription']
])test(`Fusion audit ${name}`,async({page,model},info)=>{
 await setup(page,model);if(name==='reports'||name==='session-history')model.running({status:'STOPPED',endedAt:NOW.toISOString(),totalAmount:220,paidAmount:220,outstandingAmount:0});
 await page.goto(path);await expect(page.getByRole('heading',{name:title,exact:true})).toBeVisible();const shell=await page.locator('.main-header').boundingBox(),content=await page.locator('.main-content').boundingBox();expect(content!.y-shell!.y-shell!.height).toBeLessThanOrEqual(2);await expect(page.locator('.main-header')).toHaveCSS('background-color','rgb(20, 43, 58)');
 if(name==='facilities'){await expect(page.locator('.add-facilities')).toHaveCSS('background-color','rgb(255, 145, 64)');await expect(page.getByRole('tab',{name:'Tables & Rates',exact:true})).toHaveCSS('background-color','rgb(20, 43, 58)');}
 await page.screenshot({path:`${shots}/${name}-${info.project.name}.png`,fullPage:true});
});
test('Fusion audit platform administration and invitation',async({page},info)=>{
 await adminSetup(page);await expect(page.getByRole('heading',{name:'Business Overview',exact:true})).toBeVisible();
 await page.screenshot({path:`${shots}/platform-admin-${info.project.name}.png`,fullPage:true});await page.goto('/admin?view=invite');await expect(page.getByRole('heading',{name:'Invite Customer',exact:true})).toBeVisible();await page.screenshot({path:`${shots}/platform-invitation-${info.project.name}.png`,fullPage:true});
});
test('Fusion audit account menu notifications and public entry screens',async({page,model},info)=>{
 await openDashboard(page,model);await page.locator('.profile-menu > summary').click();await expect(page.getByRole('button',{name:'Reset password',exact:true})).toBeVisible();await page.screenshot({path:`${shots}/account-${info.project.name}.png`});
 await page.locator('.profile-menu > summary').click();await page.locator('ao-notification-centre summary').click();await page.screenshot({path:`${shots}/notifications-${info.project.name}.png`});
 await page.addInitScript(()=>localStorage.removeItem('currentUser'));await page.route('**/api/user',r=>r.fulfill({status:401,json:{errorCode:'UNAUTHENTICATED'}}));
 await page.goto('/register');await expect(page.getByRole('heading',{name:'Create Account',exact:true})).toBeVisible();await page.screenshot({path:`${shots}/registration-${info.project.name}.png`,fullPage:true});
 await page.goto('/');await page.screenshot({path:`${shots}/home-${info.project.name}.png`,fullPage:true});
 await page.addInitScript(()=>sessionStorage.setItem('arenaops.accessDeniedMessage','Sign-in service unavailable. Please try again.'));await page.goto('/login');await expect(page.getByRole('heading',{name:'Unable to complete sign in',exact:true})).toBeVisible();await page.screenshot({path:`${shots}/login-recovery-${info.project.name}.png`,fullPage:true});
});


test('Fusion audit onboarding setup and migration entry',async({page,model},info)=>{
 await setup(page,model);await page.route('**/api/academy/setup',r=>r.fulfill({json:{version:0,status:'DRAFT',percentage:0,ownerManaged:false,profile:{name:'QA Snooker Club',timezone:'Asia/Kolkata',phone:'9876543210'},steps:[]}}));
 await page.goto('/academy/setup');await expect(page.getByRole('heading',{name:'Academy Setup',exact:true})).toBeVisible();await page.screenshot({path:`${shots}/setup-${info.project.name}.png`,fullPage:true});
 await page.route('**/api/academy/migrations?*',r=>r.fulfill({json:{content:[],totalElements:0}}));await page.route('**/api/academy/migrations/templates',r=>r.fulfill({json:[]}));await page.goto('/academy/migrations');await expect(page.getByRole('heading',{name:'Data Migration Centre',exact:true})).toBeVisible();await page.screenshot({path:`${shots}/migration-${info.project.name}.png`,fullPage:true});
});
