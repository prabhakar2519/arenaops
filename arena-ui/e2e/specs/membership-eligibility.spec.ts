import {test,expect} from '../fixtures/dashboard';
async function setup(page:any,model:any,policy='WARN'){
 await page.addInitScript((user:any)=>localStorage.setItem('currentUser',JSON.stringify(user)),model.user());
 const state:any={calls:[],canReviewMembership:true,settings:{manual:true,academyQr:true,studentQr:true,nfc:false,rfid:false,earlyMinutes:30,lateMinutes:10,cutoffMinutes:30,graceDays:0,expiredPolicy:policy,feesPolicy:'WARN',version:0,membershipNotifications:true,verificationPolicy:'SMART'},session:{id:10,batchId:2,batchName:'Evening Badminton',sessionDate:'2026-12-11',startTime:'17:00:00',endTime:'18:00:00',verificationPolicy:'SMART',attendanceConfirmedAt:null}};
 state.rows=Array.from({length:50},(_,i)=>({studentId:i+1,studentName:['Asha Rao','Riya Shah','Dev Menon','Anika Roy'][i%4]+' '+(i+1),studentCode:'STU-'+String(i+1).padStart(6,'0'),status:'PRESENT',arrivalAt:'2026-12-11T11:30:00Z',attendance:{captureMethod:'QR',capturedAt:'2026-12-11T17:00:00',confirmedAt:null},eligibility:{result:i%4===0?policy:'ALLOW',warning:i%4===0?'Training membership is missing, inactive or outside its validity':null,membershipStatus:i%4===0?'EXPIRED':'VALID'},eligibilityException:i%4===0?{id:i+1,version:0,policy,membershipStatus:'EXPIRED',actualAttendanceStatus:'PRESENT',reviewStatus:['BLOCK','REQUIRE_APPROVAL'].includes(policy)?'PENDING':'NOT_REQUIRED',participationAuthorization:policy==='BLOCK'?'DENIED':policy==='REQUIRE_APPROVAL'?'PENDING_APPROVAL':'AUTHORIZED',exceptionReason:'Training membership is expired'}:null}));
 const register=()=>({session:state.session,batch:{id:2,name:'Evening Badminton',coachIds:[3],facilityIds:[1]},sportName:'Badminton',coaches:['Ravi'],facilities:['Court 1'],rows:state.rows,arrivals:[],audit:[],canReviewMembership:state.canReviewMembership});
 await page.route('**/api/academy/attendance/**',async(r:any)=>{const url=new URL(r.request().url()),path=url.pathname,body=r.request().method()==='GET'?null:r.request().postDataJSON();if(body)state.calls.push({path,body});
 if(path.endsWith('/settings')){if(body)state.settings={...body,version:state.settings.version+1};return r.fulfill({json:state.settings});}
 if(path.endsWith('/simulation'))return r.fulfill({json:{enabled:false}});
 if(path.endsWith('/sessions'))return r.fulfill({json:[state.session]});
 if(path.includes('/eligibility/')){const id=+path.split('/').at(-2)!;const row=state.rows.find((x:any)=>x.studentId===id);Object.assign(row.eligibilityException,{reviewStatus:body.decision==='APPROVE'?'APPROVED':'ACKNOWLEDGED',participationAuthorization:body.decision==='APPROVE'?'EXCEPTION_APPROVED':row.eligibilityException.participationAuthorization,reviewReason:body.reason,approvedBy:body.decision==='APPROVE'?'Owner':null});return r.fulfill({json:register()});}
 if(path.includes('/register/')){if(body?.rows){for(const mark of body.rows)state.rows.find((row:any)=>row.studentId===mark.studentId).status=mark.status;if(path.endsWith('/confirm')){state.session.attendanceConfirmedAt='2026-12-11T18:00:00';state.session.attendanceConfirmedBy='Owner';}}return r.fulfill({json:register()});}
 return r.fulfill({json:[]});
 });await page.route('**/api/academy/students?*',(r:any)=>r.fulfill({json:{content:[],totalPages:1}}));await page.goto('/academy/attendance');return state;
}
test('compact fifty-student register preserves confirmation under membership warnings and strict policies',async({page,model},info)=>{
 const state=await setup(page,model,'REQUIRE_APPROVAL');
 if(process.env.ELIGIBILITY_SCREENSHOT_BASELINE==='1'){for(const width of [1440,390]){await page.setViewportSize({width,height:900});await page.screenshot({path:`artifacts/membership-eligibility/before/register-${width}-${info.project.name}.png`});}return;}
 await expect(page.getByRole('heading',{name:'Evening Badminton',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Confirm Batch Attendance'})).toBeEnabled();
 await expect(page.getByText(/13 membership/).first()).toBeVisible();
 for(const width of [1440,390]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await expect(page.getByRole('button',{name:'Confirm Batch Attendance'})).toBeInViewport();await page.screenshot({path:`artifacts/membership-eligibility/after/register-${width}-${info.project.name}.png`});await page.locator(".student-list article").first().scrollIntoViewIfNeeded();await page.screenshot({path:`artifacts/membership-eligibility/after/student-rows-${width}-${info.project.name}.png`});await page.evaluate(()=>scrollTo(0,0));}
 await page.getByRole('button',{name:'View All Students — 50'}).click();await expect(page.locator('.student-list article')).toHaveCount(50);
 await page.getByLabel('Find student').fill('STU-000002');await expect(page.locator('.student-list article')).toHaveCount(1);
 const row=page.locator('.student-list article');await row.getByRole('button',{name:'Unmarked',exact:true}).click();await expect(page.getByRole('button',{name:'Confirm Batch Attendance'})).toBeDisabled();await row.getByRole('button',{name:'Present',exact:true}).click();await page.getByLabel('Find student').fill('');
 await page.getByRole('button',{name:'Confirm Batch Attendance'}).click();expect(state.calls.find((x:any)=>x.path.endsWith('/confirm')).body.rows).toHaveLength(50);expect(state.rows[0].eligibilityException.reviewStatus).toBe('PENDING');
});
test('membership review is separate and requires an explicit management decision and reason',async({page,model},info)=>{
 if(process.env.ELIGIBILITY_SCREENSHOT_BASELINE==='1')return;
 const state=await setup(page,model,'BLOCK');await page.getByRole('button',{name:'Review membership exceptions'}).click();const drawer=page.getByRole('dialog',{name:'Membership exceptions'});await expect(drawer).toBeVisible();
 await drawer.getByRole('button',{name:'Review Asha Rao 1',exact:true}).click();await expect(drawer.getByRole('button',{name:'Approve exception',exact:true})).toBeDisabled();await drawer.getByLabel('Review reason').fill('Verified participation; separate management exception.');await drawer.getByRole('button',{name:'Approve exception',exact:true}).click();expect(state.calls.find((x:any)=>x.path.includes('/eligibility/')).body.decision).toBe('APPROVE');expect(state.session.attendanceConfirmedAt).toBeNull();
 await page.screenshot({path:`artifacts/membership-eligibility/after/exception-review-${info.project.name}.png`});
});

test('settings retain the configured policy and expose all four membership choices',async({page,model})=>{
 const state=await setup(page,model,'BLOCK');await page.getByRole('button',{name:'Settings',exact:true}).click();const policy=page.getByLabel('Membership eligibility policy');await expect(policy).toHaveValue('BLOCK');for(const value of ['ALLOW','WARN','REQUIRE_APPROVAL','BLOCK']){await policy.selectOption(value);await page.getByRole('button',{name:'Save settings',exact:true}).click();await expect(page.getByRole('status').filter({hasText:'Attendance settings saved.'})).toBeVisible();expect(state.settings.expiredPolicy).toBe(value);}
});
test('read-only membership details do not expose management approval actions',async({page,model})=>{
 const state=await setup(page,model,'BLOCK');state.canReviewMembership=false;await page.reload();await page.getByRole('button',{name:'Review membership exceptions'}).click();const drawer=page.getByRole('dialog',{name:'Membership exceptions'});await expect(drawer).toBeVisible();await expect(drawer.getByRole('button',{name:'Approve exception',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Confirm Batch Attendance'})).toBeEnabled();
});
