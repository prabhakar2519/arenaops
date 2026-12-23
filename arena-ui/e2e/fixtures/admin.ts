import {test as base,expect,Page} from '@playwright/test';
export const adminUser={username:'platform.admin',name:'Platform Administrator',role:'ADMIN',roles:['ADMIN']};
export const adminCustomers=[
 {id:1,organizationName:'Emerald Sports Academy',primaryContactName:'Ananya Rao',sports:['ACADEMY'],customerStatus:'ACTIVE',invitationStatus:'CONSUMED',subscriptionStatus:'ACTIVE',paymentStatus:'PAID',accessStatus:'ALLOWED',billingAmount:4999,nextBillingDate:'2026-12-28T12:00:00',paymentActivatedAt:'2026-11-28T12:00:00'},
 {id:2,organizationName:'Northside Badminton',primaryContactName:'Rohan Mehta',sports:['SINGLE'],customerStatus:'ACTIVE',invitationStatus:'CONSUMED',subscriptionStatus:'TRIAL',paymentStatus:'NOT_DUE',accessStatus:'ALLOWED',billingAmount:1499,trialStartedAt:'2026-12-01T10:00:00',trialEndsAtDateTime:'2026-12-08T10:00:00'},
 {id:3,organizationName:'Court Collective',primaryContactName:'Priya Shah',sports:['DUAL'],customerStatus:'INVITED',invitationStatus:'SENT',subscriptionStatus:'NOT_STARTED',paymentStatus:'NOT_DUE',accessStatus:'PENDING',billingAmount:2499,onboardingCodeExpiresAt:'2026-12-10T10:00:00',invitationId:103},
 {id:4,organizationName:'The Cue Club',primaryContactName:'Arjun Nair',sports:['SINGLE'],customerStatus:'ACTIVE',invitationStatus:'CONSUMED',subscriptionStatus:'PAYMENT_DUE',paymentStatus:'DUE',accessStatus:'BLOCKED',billingAmount:1499,nextBillingDate:'2026-12-03T10:00:00'},
 {id:5,organizationName:'Metro Arena',primaryContactName:'Neha Iyer',sports:['MULTI_SPORTS'],customerStatus:'ACTIVE',invitationStatus:'CONSUMED',subscriptionStatus:'PAYMENT_DUE',paymentStatus:'DUE',accessStatus:'ALLOWED',billingAmount:3499,graceStatus:'ACTIVE',graceEndsAt:'2026-12-09T10:00:00'},
 {id:6,organizationName:'Summit Racquet Centre',primaryContactName:'Vikram Das',sports:['DUAL'],customerStatus:'SUSPENDED',invitationStatus:'CONSUMED',subscriptionStatus:'CANCELLED',paymentStatus:'DUE',accessStatus:'BLOCKED',billingAmount:2499},
 {id:7,organizationName:'Coastal Sports Hub',primaryContactName:'Meera Patel',sports:['ACADEMY'],customerStatus:'ACTIVE',invitationStatus:'CONSUMED',subscriptionStatus:'ACTIVE',paymentStatus:'NOT_DUE',accessStatus:'ALLOWED',billingAmount:4999},
 {id:8,organizationName:'Eastside Training',primaryContactName:'Dev Sen',sports:['SINGLE'],customerStatus:'INVITED',invitationStatus:'EXPIRED',subscriptionStatus:'NOT_STARTED',paymentStatus:'NOT_DUE',accessStatus:'PENDING',billingAmount:1499,onboardingCodeExpiresAt:'2026-12-01T10:00:00',invitationId:108}
].map((c,i)=>({...c,primaryContactEmail:`owner${i+1}@example.test`,primaryContactPhone:'9876543210',billingCurrency:'INR',subscriptionType:'MONTHLY',trialDurationDays:7,createdAt:`2026-11-${String(20+i).padStart(2,'0')}T10:00:00`,accessUpdatedAt:'2026-12-01T10:00:00',notes:'Existing lifecycle record'}));
export async function adminSetup(page:Page,options:{empty?:boolean;fail?:boolean;role?:string}={}){
 const customers:any[]=options.empty?[]:structuredClone(adminCustomers);const calls:any[]=[];
 const user=options.role?{...adminUser,role:options.role,roles:[options.role]}:adminUser;
 await page.addInitScript(user=>localStorage.setItem('currentUser',JSON.stringify(user)),user);
 await page.route('**/api/**',async route=>{const r=route.request(),url=new URL(r.url()),path=url.pathname;let body:any;try{body=r.postDataJSON();}catch{}calls.push({path,method:r.method(),body});const ok=(json:any)=>route.fulfill({json});
  if(path==='/api/user')return ok(user);
  if(path.endsWith('/readiness'))return ok({status:'UP'});
  if(path==='/api/admin/dashboard')return options.fail?route.fulfill({status:503,json:{errorCode:'SERVICE_UNAVAILABLE'}}):ok({totalCustomers:customers.length,activeCustomers:customers.filter(c=>c.customerStatus==='ACTIVE').length,pendingRegistration:customers.filter(c=>c.customerStatus==='INVITED').length,accessBlocked:customers.filter(c=>c.accessStatus==='BLOCKED').length,paymentDue:customers.filter(c=>c.paymentStatus==='DUE').length,monthlyRecurringRevenue:customers.filter(c=>c.subscriptionType==='MONTHLY'&&c.subscriptionStatus==='ACTIVE').reduce((v,c)=>v+c.billingAmount,0),recentCustomers:customers.slice(0,8)});
  if(path==='/api/admin/customers'&&r.method()==='GET')return options.fail?route.fulfill({status:503,json:{errorCode:'SERVICE_UNAVAILABLE'}}):ok(customers);
  if(path.endsWith('/email-check'))return ok({registered:body.email==='taken@example.test'});
  if(path==='/api/admin/customers/invitations'){const customer={...adminCustomers[2],id:99,organizationName:body.customerName,emailDelivery:{status:'SENT'}};customers.push(customer);return ok(customer);}
  if(path.startsWith('/api/admin/')){const c=customers.find(c=>c.id===Number(path.match(/customers\/(\d+)/)?.[1]))||customers.find(c=>c.invitationId===Number(path.match(/invitations\/(\d+)/)?.[1]));if(c){if(path.endsWith('/resend')){c.invitationStatus='SENT';return ok({...c,emailDelivery:{status:'SENT'}});}if(path.endsWith('/revoke'))c.invitationStatus='REVOKED';if(path.endsWith('/suspend'))c.customerStatus='SUSPENDED';if(path.endsWith('/reactivate'))c.customerStatus='ACTIVE';if(path.endsWith('/cancel'))c.subscriptionStatus='CANCELLED';if(path.endsWith('/grace-period'))c.graceStatus='ACTIVE';if(path.endsWith('/payments')){c.paymentStatus='PAID';c.subscriptionStatus='ACTIVE';}return ok(c);}}
  return route.fulfill({status:404,json:{errorCode:'RESOURCE_NOT_FOUND'}});
 });
 await page.goto('/admin');return {customers,calls};
}
export const test=base.extend<{adminErrors:string[]}>({adminErrors:[async({page},use,info)=>{const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await page.clock.install({time:new Date('2026-12-05T06:30:00Z')});await page.addInitScript(theme=>localStorage.setItem('arenaops-theme',theme),info.project.name.includes('dark')?'dark-green':'light');await use(errors);expect(errors).toEqual([]);},{auto:true}]});
export {expect};
