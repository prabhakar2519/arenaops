import {test,expect,openDashboard,NOW} from '../fixtures/dashboard';

// Fictional fixture data only. NOW is 12:00 academy time (Asia/Kolkata).
const day='2026-11-12';
const reservationRoutes=async(page:import('@playwright/test').Page,quotes:{start:string;end:string}[])=>{
  await page.route('**/api/academy/play/sports/11/calendar**',r=>r.fulfill({json:{date:day,timezone:'Asia/Kolkata',policy:{opensAt:'09:00:00',closesAt:'23:00:00',slotMinutes:60},courts:[],bookings:[{id:91,facilityId:1,playerName:'Fictional David',status:'RESERVED',reservedStart:day+'T13:30:00',reservedEnd:day+'T15:00:00',startedAt:null,plannedEndAt:null}]}}));
  await page.route('**/api/academy/play/facilities/*/quote',r=>{const body=r.request().postDataJSON();quotes.push(body);const minutes=(Date.parse(body.end+'Z')-Date.parse(body.start+'Z'))/60000;return r.fulfill({json:{amount:Math.round(minutes*220/60),segments:[]}});});
};

test('smart reservation shows timeline, duration shortcuts, server estimate and overlap warning',async({page,model})=>{
  const quotes:{start:string;end:string}[]=[];await reservationRoutes(page,quotes);
  await openDashboard(page,model);
  await page.locator('.facility-row').filter({hasText:'E1'}).getByRole('button',{name:'Reserve',exact:true}).click();
  const form=page.locator('form.dialog');
  const timeline=form.getByLabel('Facility timeline');
  await expect(timeline).toContainText('13:30–15:00 · Reserved · Fictional David');
  await expect(timeline.getByRole('button',{name:/^12:00–13:30 · Free/})).toBeVisible();
  // First free hourly slot after the reservation is selected automatically.
  await expect(form.locator('[name=reservedStart]')).toHaveValue(day+'T15:00');
  await form.getByRole('button',{name:'90 min',exact:true}).click();
  await expect(form.locator('[name=reservedEnd]')).toHaveValue(day+'T16:30');
  await expect(form.locator('.reservation-estimate')).toContainText('330');
  expect(quotes.at(-1)).toEqual({start:day+'T15:00',end:day+'T16:30'});
  // Choosing the free gap keeps the duration and surfaces the overlap before the server rejects it.
  await timeline.getByRole('button',{name:/^12:00–13:30 · Free/}).click();
  await expect(form.locator('[name=reservedStart]')).toHaveValue(day+'T12:00');
  await expect(form.locator('[name=reservedEnd]')).toHaveValue(day+'T13:30');
  await expect(form.locator('.reservation-overlap')).toHaveCount(0);
  await form.locator('[name=reservedStart]').fill(day+'T13:00');
  await expect(form.locator('.reservation-overlap')).toContainText('Overlaps a reservation 13:30–15:00');
  await form.getByRole('button',{name:'60 min',exact:true}).click();
  await expect(form.locator('[name=reservedEnd]')).toHaveValue(day+'T14:00');
});

test('snooker reservation falls back to floor bookings when the calendar is unavailable',async({page,model})=>{
  await page.route('**/api/academy/play/sports/11/calendar**',r=>r.fulfill({status:403,json:{errorCode:'ACCESS_DENIED'}}));
  await page.route('**/api/academy/play/facilities/*/quote',r=>r.fulfill({json:{amount:220,segments:[]}}));
  await openDashboard(page,model);
  await page.locator('.facility-row').filter({hasText:'E1'}).getByRole('button',{name:'Reserve',exact:true}).click();
  const form=page.locator('form.dialog');
  await expect(form.getByText('Server bookings could not be loaded')).toBeVisible();
  await expect(form.locator('button[type=submit]')).toBeEnabled();
});

test('walk-in before a reservation shows confirmed and expected alternatives separately',async({page,model})=>{
  model.running({status:'RESERVED',reservedStart:day+'T12:30',reservedEnd:day+'T14:00',playerName:'Fictional David'});
  model.running({facilityId:2,facilityCode:'P1',facilityName:'Pool One',plannedEndAt:day+'T12:40'});
  await openDashboard(page,model);
  await page.locator('.facility-row').filter({hasText:'E1'}).getByRole('button',{name:'Start Session',exact:true}).click();
  const form=page.locator('form.dialog');
  await expect(form.getByText(/Available until reservation at/)).toBeVisible();
  const options=form.locator('.walkin-options');
  await options.locator('summary').click();
  await expect(options).toContainText('P1 · Expected around 12:40 · not guaranteed until stopped');
});

test('stop settlement options are mutually exclusive and collect-full restores the amount',async({page,model})=>{
  model.running();
  await openDashboard(page,model);
  await page.locator('.running-card').getByRole('button',{name:'Stop Session',exact:true}).click();
  const form=page.locator('form.dialog');
  await expect(form.locator('.final-amount strong')).toBeVisible();
  const later=form.locator('[name=settlementOption][value=LATER]'),quick=form.locator('[name=settlementOption][value=QUICK]'),collect=form.locator('[name=settlementOption][value=COLLECT]');
  await expect(collect).toBeChecked();
  await expect(form.getByText('Amount to collect')).toBeVisible();
  const full=await form.locator('[name=paidAmount]').inputValue();
  await later.check();await expect(form.locator('[name=paidAmount]')).toBeDisabled();
  await quick.check();await expect(later).not.toBeChecked();await expect(quick).toBeChecked();
  await collect.check();await expect(form.locator('[name=paidAmount]')).toHaveValue(full);
  await form.locator('[name=paidAmount]').fill('1');
  await form.getByRole('button',{name:/^Collect full/}).click();
  await expect(form.locator('[name=paidAmount]')).toHaveValue(full);
});

test('staff check-in queue shows facility availability with masked mobile',async({page,model})=>{
  model.pending.push({id:7,facilityId:1,facility:'E1',name:'Fictional Guest',mobile:'+919876543210',mobileVerified:false,createdAt:NOW.toISOString(),expiresAt:new Date(NOW.getTime()+120000).toISOString()});
  await page.addInitScript(user=>localStorage.setItem('currentUser',JSON.stringify(user)),model.user());
  await page.goto('/academy/dashboard?view=CHECKINS');
  const row=page.getByRole('region',{name:'Customer check-ins'}).locator('tbody tr').first();
  await expect(row).toContainText('Available');
  await expect(row).not.toContainText('9876543210');
});
