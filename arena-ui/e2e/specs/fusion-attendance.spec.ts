import {QRCodeReader,RGBLuminanceSource,HybridBinarizer,BinaryBitmap} from '@zxing/library';
import {test,expect} from '../fixtures/dashboard';
import type {Page} from '@playwright/test';
const day='2026-11-12';
const settings={manual:true,academyQr:true,studentQr:true,nfc:false,rfid:false,earlyMinutes:30,lateMinutes:10,cutoffMinutes:30,graceDays:0,expiredPolicy:'REQUIRE_APPROVAL',feesPolicy:'WARN',verificationPolicy:'SMART',stationMode:'SELF_SERVICE',stationResetSeconds:4,version:0};
const batch={id:1,sportId:11,name:'Emerald Juniors',code:'EJ1',status:'ACTIVE',level:'Foundation',capacity:30,coachIds:[7],facilityIds:[1],startDate:'2026-01-01',endDate:'2026-12-31',version:0};
const session={id:101,batchId:1,sessionDate:day,startTime:'12:00:00',endTime:'13:00:00',status:'RUNNING',verificationPolicy:'SMART',trainingStartedAt:day+'T12:00:00',attendanceConfirmedAt:null as string|null};
async function setup(page:Page,model:any,options:{all?:boolean;policy?:string;owner?:boolean;grant?:boolean;blocked?:boolean;hybrid?:boolean}={}){
 model.role=options.owner?'OWNER':'INSTRUCTOR';if(options.hybrid)model.user=()=>({username:'hybrid-coach',name:'Hybrid Coach',role:'INSTRUCTOR',roles:['INSTRUCTOR','STAFF']});
 const rows=Array.from({length:25},(_,i)=>({studentId:i+1,studentName:['Asha Rao','Rohan Das','Meera Shah'][i%3]+' '+(i+1),studentCode:'STU-'+String(i+1).padStart(6,'0'),status:i<(options.all?25:23)?'PRESENT':'UNMARKED',attendance:i<(options.all?25:23)?{captureMethod:'QR',capturedAt:day+'T12:01:00',confirmedAt:null as string|null,simulated:false}:null,eligibility:{result:'ALLOW',warning:null}}));
 if(options.blocked)rows[24].eligibility={result:'BLOCK',warning:'Eligibility review required' as any};
 const state={rows,session:{...session,verificationPolicy:options.policy||'SMART'},calls:[] as any[],permissions:options.grant?['UPDATE_STUDENTS']:[]};
 const data=()=>({date:day,now:day+'T12:10:00',settings,permissions:state.permissions,batches:[{batch,sportName:'Badminton',enrolled:25,facilities:['Court 1 · Indoor Hall'],coaches:['Coach Dev'],schedules:[{dayOfWeek:4,startTime:'12:00:00',endTime:'13:00:00',effectiveFrom:'2026-01-01'}]}],students:rows.map(r=>({id:r.studentId,studentName:r.studentName,studentCode:r.studentCode,status:'ACTIVE',batches:[{id:1,name:batch.name,sportName:'Badminton',sportId:11,eligible:true,enrollmentId:r.studentId}]})),sessions:[{session:state.session,batch,sportName:'Badminton',expected:25,arrivals:rows.filter(r=>r.attendance).length,confirmed:state.session.attendanceConfirmedAt?25:0,exceptions:2,facilities:['Court 1 · Indoor Hall'],coaches:['Coach Dev']}]});
 const reg=()=>({session:state.session,batch,rows:state.rows,canReviewMembership:!!options.owner,sportName:'Badminton',coaches:['Coach Dev'],facilities:['Court 1 · Indoor Hall'],audit:[],arrivals:[]});
 await page.addInitScript(user=>localStorage.setItem('currentUser',JSON.stringify(user)),model.user());
 await page.route('**/api/**',async route=>{const req=route.request(),path=new URL(req.url()).pathname;let body:any;try{body=req.postDataJSON()}catch{}state.calls.push({path,method:req.method(),body});const ok=(json:any)=>route.fulfill({json});
 if(path==='/api/academy/command-centre/context')return ok({academyId:1,role:options.owner?'OWNER':'COACH',owner:!!options.owner,trainingEnabled:true,timezone:'Asia/Kolkata',allowedWidgets:[],order:[],hidden:[],landingPath:'/academy/coaching',sports:[{id:11,name:'Badminton'}]});
 if(path==='/api/academy/context')return ok({eligible:true,setupComplete:true,timezone:'Asia/Kolkata',name:'Emerald Sports Academy',permissions:{}});
 if(path==='/api/academy/coaching')return ok(data());
 if(path==='/api/academy/coaching/permissions')return ok({permissions:state.permissions});
 if(path.endsWith('/branding'))return ok({displayName:'Emerald Sports Academy',permissions:{viewProfile:!!options.owner}});
 if(path==='/api/academy/attendance/settings')return ok(settings);
 if(path==='/api/academy/attendance/sessions')return ok([state.session]);
 if(path==='/api/academy/attendance/register/101'){if(req.method()==='PUT')for(const m of body.rows)Object.assign(state.rows.find(r=>r.studentId===m.studentId)!,{status:m.status});return ok(reg());}
 if(path==='/api/academy/attendance/register/101/confirm'){for(const m of body.rows)Object.assign(state.rows.find(r=>r.studentId===m.studentId)!,{status:m.status});state.session.attendanceConfirmedAt=day+'T13:00:00';(state.session as any).attendanceConfirmedBy='Coach Dev';for(const row of state.rows){row.attendance={...(row.attendance||{captureMethod:'MANUAL',capturedAt:day+'T12:10:00',simulated:false}),confirmedAt:day+'T13:00:00'};}return ok(reg());}
 if(path==='/api/academy/attendance/register/101/verify'){const row=state.rows.find(r=>r.studentId===body.studentId)!;row.status=body.status;row.attendance={captureMethod:'MANUAL',capturedAt:day+'T12:10:00',confirmedAt:day+'T12:10:00',simulated:false} as any;return ok(reg());}
 if(path==='/api/academy/attendance/arrivals')return ok([]);
 if(path==='/api/academy/training/my-schedule')return ok([{batch,schedule:{startTime:'12:00:00',endTime:'13:00:00'},students:rows}]);
 if(path==='/api/academy/attendance/simulation')return ok({enabled:false});
 if(path==='/api/academy/students')return ok({content:[],number:0,totalPages:1});
 if(path==='/api/academy/attendance/devices')return ok([]);
 if(path==='/api/academy/attendance/students/1/credentials')return ok([{id:1,kind:'QR',active:true}]);
 if(path==='/api/academy/attendance/students/1/id-card')return ok({studentId:1,studentName:'Asha Rao',studentCode:'STU-000001',credential:'AOQR-test-only-opaque-fixture-token'});
 if(path==='/api/academy/attendance/scan')return ok({outcome:'ACCEPTED',eligibleSessions:[101]});
 return route.fallback();});
 return state;
}

const shots='artifacts/arena-fusion-attendance';
async function screenshot(page:Page,name:string,project:string){await page.evaluate(()=>{(document.activeElement as HTMLElement|null)?.blur()});await page.screenshot({path:`${shots}/${name}-${project}.png`,fullPage:false});}
test('Fusion attendance renders operational typography, filters, QR, eligibility and confirmation on one roster',async({page,model},info)=>{
 const state=await setup(page,model,{owner:true,blocked:true});
 state.rows[0].status='ABSENT';state.rows[1].status='LATE';
 await page.goto('/academy/attendance');await page.getByRole('button',{name:/View All Students/}).click();
 const header=page.locator('.training-session-header');await expect(header).toContainText('Emerald Juniors');await expect(header).toContainText('Coach Dev');await expect(header).toContainText('Court 1');await expect(header).toContainText('In progress');
 await page.evaluate(()=>document.fonts.ready);expect(await header.locator('h2').evaluate(e=>getComputedStyle(e).fontFamily)).toContain('Barlow Condensed');expect(await page.evaluate(()=>document.fonts.check('600 24px "Barlow Condensed"'))).toBe(true);
 await screenshot(page,'01-desktop',info.project.name);
 await page.getByRole('button',{name:'Compact roster',exact:true}).click();await expect(page.getByRole('combobox',{name:'Attendance for Asha Rao 1',exact:true})).toHaveValue('ABSENT');
 await screenshot(page,'03-compact-roster',info.project.name);
 await page.getByRole('combobox',{name:'Attendance filter',exact:true}).selectOption('ABSENT');await expect(page.locator('.student-list article')).toHaveCount(1);await expect(page.locator('.status-label')).toContainText('Absent');await screenshot(page,'04-status-filter',info.project.name);
 await page.getByRole('combobox',{name:'Attendance filter',exact:true}).selectOption('');
 await page.getByRole('button',{name:'Review membership exceptions',exact:true}).click();await expect(page.getByRole('dialog',{name:'Membership exceptions'})).toContainText('Eligibility review required');await expect(page.getByRole('dialog',{name:'Membership exceptions'})).toContainText('Not recorded · save draft first');await screenshot(page,'06-membership-eligibility',info.project.name);await page.getByRole('button',{name:'Close editor',exact:true}).click();
 await page.locator('.scan-panel summary').click();await page.getByLabel('QR credential',{exact:true}).fill('AOQR-test-only-opaque-fixture-token');await page.getByRole('button',{name:'Record verified arrival',exact:true}).click();expect(state.calls.filter(c=>c.path.endsWith('/confirm'))).toHaveLength(0);await screenshot(page,'05-qr-verification',info.project.name);await page.locator('.scan-panel summary').click();
 await page.getByRole('button',{name:'Review unmarked',exact:true}).click();await expect(page.getByRole('combobox',{name:'Attendance filter',exact:true})).toHaveValue('UNMARKED');await expect(page.getByRole('button',{name:'Confirm Batch Attendance',exact:true})).toBeDisabled();
 await page.getByRole('button',{name:'Mark unmarked present',exact:true}).click();
 expect(state.rows[0].status).toBe('ABSENT'); // Local marking is a draft until explicitly saved.
 await page.getByRole('button',{name:'Save draft / correction'}).click();await expect(page.getByRole('status').filter({hasText:'Draft saved.'})).toBeVisible();
 expect(state.rows[0].status).toBe('ABSENT');expect(state.rows[1].status).toBe('LATE');expect(state.session.attendanceConfirmedAt).toBeNull();
 await page.getByRole('combobox',{name:'Attendance filter',exact:true}).selectOption('');await page.getByRole('button',{name:'Detailed marking',exact:true}).click();
 const late=page.locator('.student-list article').filter({hasText:'STU-000002'});await late.getByRole('button',{name:'Verify Rohan Das 2',exact:true}).click();
 await expect(page.getByRole('button',{name:'Confirm Batch Attendance',exact:true})).toBeEnabled();await screenshot(page,'07a-ready-to-confirm',info.project.name);await page.getByRole('button',{name:'Confirm Batch Attendance',exact:true}).click();await expect(page.locator('.confirmation-record')).toBeVisible();expect(state.calls.filter(c=>c.path.endsWith('/confirm'))).toHaveLength(1);await page.getByRole('heading',{name:'ArenaOps Smart Attendance'}).scrollIntoViewIfNeeded();await screenshot(page,'07-confirmed-attendance',info.project.name);
});
test('coach mobile uses compact controls, preserves exceptions in bulk marking and keeps sticky confirmation accessible',async({page,model},info)=>{
 const state=await setup(page,model);state.rows[0].status='ABSENT';state.rows[1].status='LATE';await page.setViewportSize({width:390,height:844});await page.goto('/academy/attendance');await page.getByRole('button',{name:/View All Students/}).click();await expect(page.getByRole('button',{name:'Compact roster'})).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('.student-link')).toHaveCount(0);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await screenshot(page,'02-coach-mobile',info.project.name);await page.locator('.student-list').scrollIntoViewIfNeeded();await screenshot(page,'08-mobile-roster',info.project.name);
 const confirm=page.getByRole('button',{name:'Confirm Batch Attendance',exact:true});const b=await confirm.boundingBox(),nav=await page.locator('.mobile-bottom-nav').boundingBox();expect(b!.y+b!.height).toBeLessThanOrEqual(nav!.y);await expect(confirm).toBeDisabled();
 await page.getByRole('button',{name:'Mark unmarked present',exact:true}).click();await expect(page.getByRole('combobox',{name:'Attendance for Asha Rao 1',exact:true})).toHaveValue('ABSENT');await expect(page.getByRole('combobox',{name:'Attendance for Rohan Das 2',exact:true})).toHaveValue('LATE');
 await page.getByRole('combobox',{name:'Attendance for Rohan Das 2',exact:true}).selectOption('LATE');await expect(confirm).toBeEnabled();await page.getByRole('button',{name:'Save draft / correction'}).click();expect(state.rows[0].status).toBe('ABSENT');expect(state.rows[1].status).toBe('LATE');
});


test('Fusion correction attendance retains green present labels on a neutral roster',async({page,model},info)=>{
 const state=await setup(page,model,{owner:true});state.rows[0].status='PRESENT';state.rows[1].status='ABSENT';await page.goto('/academy/attendance');
 await page.getByRole('button',{name:/View All Students/}).click();
 await expect(page.locator('.student-list article[data-status=PRESENT]').first()).toHaveCSS('border-left-color','rgb(21, 148, 119)');
 await expect(page.locator('.training-session-header')).toBeVisible();
 await page.screenshot({path:`artifacts/arena-fusion-correction/attendance-${info.project.name}.png`,fullPage:true});
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:`artifacts/arena-fusion-correction/attendance-mobile-${info.project.name}.png`});
});
