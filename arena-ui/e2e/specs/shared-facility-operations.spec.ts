import {test,expect,openDashboard} from '../fixtures/dashboard';
const policy={upcomingMinutes:60,reminderMinutes:15,urgentMinutes:5,transfersAllowed:true};
for(const width of [390,1440]) {
 test(`reservation visibility and status surfaces ${width}px`,async({page,model})=>{
  await page.setViewportSize({width,height:900});
  model.running({status:'RESERVED',reservedStart:'2026-11-12T14:00',reservedEnd:'2026-11-12T15:00',paymentStatus:'NOT_DUE'});
  await openDashboard(page,model);
  await expect(page.locator('.facility-row').first()).not.toContainText('Next booking');
  model.sessions[0].reservedStart='2026-11-12T12:45';
  await page.getByRole('button',{name:'Refresh dashboard',exact:true}).click();
  await expect(page.locator('.facility-row').first()).toContainText('45 min available');
  await page.getByRole('button',{name:/Reserved sessions/}).click();
  await expect(page.locator('[data-state="reserved"]').first()).toHaveCSS('background-color','rgb(245, 243, 255)');
  await page.screenshot({path:`artifacts/operations-reserved-${width}.png`,fullPage:true});
 });
 test(`transfer requires explicit confirmation and preserves timer ${width}px`,async({page,model})=>{
  await page.setViewportSize({width,height:900});const s=model.running();const originalStart=s.startedAt;let transfers=0;
  await page.route('**/api/academy/play/operations/sessions/*/transfers',async r=>{if(r.request().method()==='GET')return r.fulfill({json:{version:0,currentFacility:1,currentRate:220,accumulatedCharges:57,destinations:[{facilityId:2,name:'Pool One',facilityType:'POOL',hourlyRate:300,price:150,expectedEnd:'2026-11-12T12:30',cutoff:'2026-11-12T13:00'}]}});transfers++;s.facilityId=2;s.facilityName='Pool One';return r.fulfill({json:{}});});
  await openDashboard(page,model);await page.locator('.floor-status').getByRole('button',{name:/^Running/}).click();
  await page.getByRole('button',{name:'Transfer Facility',exact:true}).click();
  const dialog=page.getByRole('dialog',{name:'Transfer Facility'});await expect(dialog).toContainText('Current rate');
  await dialog.getByLabel('Destination').selectOption({label:'Pool One · POOL · ₹300.00/hr'});
  await expect(dialog.getByRole('button',{name:'Confirm transfer',exact:true})).toBeDisabled();expect(transfers).toBe(0);
  await dialog.getByRole('checkbox').check();await dialog.getByRole('button',{name:'Confirm transfer',exact:true}).click();
  await expect(dialog).toHaveCount(0);expect(transfers).toBe(1);expect(s.startedAt).toBe(originalStart);
  await expect(page.locator('.running-card')).toHaveCSS('background-color','rgb(239, 246, 255)');
  await page.screenshot({path:`artifacts/operations-running-${width}.png`,fullPage:true});
 });
}
for(const [name,end,expected,body] of [['Ending soon','2026-11-12T12:05','ending','rgb(255, 251, 235)'],['Overtime','2026-11-12T11:50','overtime','rgb(254, 242, 242)']] as const){
 test(`status ${name} changes entire card`,async({page,model})=>{model.running({catalogueCode:'BADMINTON',sport:'Badminton',plannedEndAt:end});await openDashboard(page,model);await page.locator('.floor-status').getByRole('button',{name:/^Running/}).click();await expect(page.locator('.running-card')).toHaveAttribute('data-state',expected);await expect(page.locator('.running-card')).toHaveCSS('background-color',body);});
}
test('reservation conflict wins over overtime and keeps facility occupied',async({page,model})=>{model.running({catalogueCode:'BADMINTON',sport:'Badminton',plannedEndAt:'2026-11-12T11:50'});model.running({status:'RESERVED',reservedStart:'2026-11-12T12:00',reservedEnd:'2026-11-12T13:00'});await openDashboard(page,model);await page.locator('.floor-status').getByRole('button',{name:/^Running/}).click();await expect(page.locator('.running-card')).toHaveAttribute('data-state','conflict');await expect(page.locator('.running-card')).toHaveCSS('background-color','rgb(252, 232, 232)');await page.getByRole('button',{name:/Available facilities/}).click();await expect(page.locator('.facility-row').filter({hasText:'English One'})).toHaveCount(0);});
test('split payment retry preserves idempotency key and advance remains received',async({page,model})=>{
 const s=model.running({status:'UNCONFIRMED',totalAmount:500,originalAmount:500,paidAmount:200,outstandingAmount:300,endedAt:'2026-11-12T12:00',version:1,requiredAdvance:200});let attempts:any[]=[];
 await page.route(`**/api/academy/play/operations/sessions/${s.id}`,r=>r.fulfill({json:{session:s,usage:[],payments:[{amount:200,method:'CASH',recordedBy:'owner',recordedAt:'2026-11-12T11:00'}],refunds:[]}}));
 await page.route(`**/api/academy/play/operations/sessions/${s.id}/payments`,r=>{attempts.push({body:r.request().postDataJSON(),key:r.request().headers()['idempotency-key']});if(attempts.length===1)return r.fulfill({status:503,json:{errorCode:'SERVICE_UNAVAILABLE'}});s.paidAmount=500;s.outstandingAmount=0;s.status='STOPPED';return r.fulfill({json:{}});});
 await openDashboard(page,model);await page.getByRole('button',{name:/^Unsettled/}).click();await page.getByRole('button',{name:'Split payments & history'}).click();const dialog=page.getByRole('dialog',{name:'Session operations'});
 await expect(dialog).toContainText('Received ₹200.00');await dialog.getByLabel('Amount',{exact:true}).fill('200');await dialog.getByRole('button',{name:'Add payment method'}).click();await dialog.getByLabel('Amount',{exact:true}).nth(1).fill('100');
 await dialog.getByRole('button',{name:'Record payment',exact:true}).click();await expect(dialog.getByRole('alert')).toBeVisible();await dialog.getByRole('button',{name:'Record payment',exact:true}).click();await expect(dialog).toContainText('Received ₹500.00');
 expect(attempts).toHaveLength(2);expect(attempts[0].key).toBe(attempts[1].key);expect(attempts[1].body.payments).toEqual([{amount:200,method:'CASH'},{amount:100,method:'UPI'}]);
});
test('walk-in conflict offers a shorter session without silently starting it',async({page,model})=>{
 model.facilities[0].sport='BADMINTON';model.facilities[0].sportName='Badminton';let starts=0;
 await page.route('**/api/academy/running-sessions',r=>{starts++;const body=r.request().postDataJSON();if(body.durationMinutes===60)return r.fulfill({status:409,json:{errorCode:'CONFLICT'}});return r.fulfill({json:model.running({catalogueCode:'BADMINTON'})});});
 await page.route('**/api/academy/play/operations/availability',r=>r.fulfill({json:{facilityId:1,requestedMinutes:60,maximumMinutes:45,reservationAt:'2026-11-12T12:45',shorter:{facilityId:1,name:'English One',facilityType:'COURT',price:110,expectedEnd:'2026-11-12T12:30'},alternatives:[]}}));
 await openDashboard(page,model);await page.locator('.facility-row').first().getByRole('button',{name:'Start Session',exact:true}).click();await page.getByRole('button',{name:'Start Session',exact:true}).last().click();
 const alternatives=page.getByRole('region',{name:'Session alternatives'});await expect(alternatives).toContainText('Requested 60 min');expect(starts).toBe(1);await alternatives.getByRole('button',{name:/Choose shorter session/}).click();await expect(page.getByLabel('Playing minutes')).toHaveValue('30');expect(starts).toBe(1);await page.getByRole('button',{name:'Start Session',exact:true}).last().click();await expect.poll(()=>starts).toBe(2);
});
