import {ActionEntryComponent} from '../actions/action-entry.component';
import {NavigationIconComponent} from '../ui/navigation-icon.component';
import {BusinessCurrency,BusinessMoneyPipe} from '../finance/finance.service';
import {ArenaFormsModule} from '../ui/standard/form-standard.module';
import {ActivatedRoute,Router,RouterLink} from '@angular/router';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {DestroyRef} from '@angular/core';
import {RecordAvatarComponent,FormSectionComponent,ProfileNavigationComponent,CompletionChecklistComponent,ActivityTimelineComponent,CompletionItem,TimelineItem} from '../ui/structured/structured-components';
import {StudentDirectoryState} from './students.service';
import {AuthService} from '../services/auth';
import {HostListener,OnDestroy,ViewChild,ElementRef} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {UiFeedbackService} from '../ui/ui-feedback.service';
import {tap,forkJoin,of,catchError} from 'rxjs';
import {SportIconComponent} from '../ui/sport-icon.component';
import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { apiError } from '../api-error';
import { BarcodeFormat, QRCodeWriter } from '@zxing/library';
import {Title} from '@angular/platform-browser';
import {MembershipPaymentComponent} from '../training/memberships/membership-payment.component';
import {MembershipHistory,MembershipPolicies,MembershipRow,TrainingMembershipsService} from '../training/memberships/training-memberships.service';
import {billingRequestId} from '../billing/billing.service';
import { BatchOption, Enrollment, RegisteredSport, Student, StudentRequest, StudentsService } from './students.service';

@Component({
  selector: 'app-students',
  standalone: true,
  imports:[ActionEntryComponent,NavigationIconComponent,BusinessMoneyPipe,ArenaFormsModule,CommonModule, FormsModule,RouterLink,RecordAvatarComponent,FormSectionComponent,ProfileNavigationComponent,CompletionChecklistComponent,ActivityTimelineComponent,SportIconComponent,MembershipPaymentComponent],
  templateUrl: './students.component.html',
  styleUrl: './students.component.scss'
})
export class StudentsComponent implements OnInit,OnDestroy {
 private readonly operationalCurrency=inject(BusinessCurrency);

  private http=inject(HttpClient);people:any[]=[];personId:number|null=null;transferId=0;transferBatchId=0;transferFrom=new Date().toISOString().slice(0,10);sportHistory:any[]=[];trainingMemberships:any[]=[];enrollmentMembershipId:number|null=null;
  readonly auth=inject(AuthService);
  private readonly title=inject(Title);private readonly membershipApi=inject(TrainingMembershipsService);private readonly previousTitle=this.title.getTitle();
  /** Student 360° → Memberships: exact record selected from ?membershipId=, with history and receipts from the existing membership ledger. */
  policies:MembershipPolicies|null=null;
  selectedMembershipId:number|null=null;membershipHistory:MembershipHistory|null=null;membershipHistoryLoading=false;membershipHistoryError='';
  membershipPaymentRow:MembershipRow|null=null;membershipPaymentBusy=false;membershipPaymentError='';private membershipPaymentKeys=new Map<number,{key:string;amount:number;method:string}>();
  readonly feedback=inject(UiFeedbackService);
  private readonly service = inject(StudentsService);
  students: Student[] = [];
  sports: RegisteredSport[] = [];
  batches: BatchOption[] = [];
  enrollments: Enrollment[] = [];
  selected: Student | null = null;
  editing: Student | null = null;
  formOpen = false;
  search = '';
  status = '';
  page = 0;
  totalPages = 0;
  loading = true;
  saving = false;
  error = '';
  message = '';
  form = this.emptyForm();
  selectedSports = new Set<number>();
  enrollmentBatchId = 0;
  enrollmentStartDate = new Date().toISOString().slice(0, 10);
  qrImage = '';
  qrBusy = false;

  ngOnInit(): void {
    this.fullProfile=!!this.route.snapshot.paramMap.get('id');
    if(!this.fullProfile){Object.assign(this,this.directoryState.filters);setTimeout(()=>window.scrollTo(0,this.directoryState.scroll),250);}
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params=>{const id=params.get('id');if(id){this.fullProfile=true;this.loading=true;this.selected=null;this.error='';if(!/^[1-9]\d*$/.test(id)){this.error='Student profile is unavailable.';this.loading=false;return;}this.service.get(Number(id)).subscribe({next:student=>{if(this.route.snapshot.paramMap.get('id')===id){this.loading=false;this.loadProfileData(student);}},error:e=>{this.loading=false;this.error=apiError(e).description;}});}});
    this.http.get<any>('/api/academy/running-sessions/authority').subscribe({next:p=>{this.canFinance=!!p.canViewFinancials;if(this.fullProfile&&this.canFinance)this.loadAdmissionOptions();},error:()=>this.canFinance=false});
    this.membershipApi.policies().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({next:p=>this.policies=p,error:()=>this.policies=null});
    this.service.sports().subscribe({
      next: result => this.sports = result.content.filter(sport => sport.active),
      error: failure => this.error = apiError(failure).description
    });
    if(!this.fullProfile){this.load();this.loadMetrics();}this.service.batches().subscribe({next:r=>this.batches=r.content,error:()=>{}});
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.service.directory({search:this.search.trim(),status:this.status,page:this.page,size:20,sportId:this.filterSport||'',batchId:this.filterBatch||'',membership:this.filterMembership,enrollment:this.filterEnrollment,outstanding:this.filterOutstanding}).subscribe({
      next: result => { this.students = result.content; this.totalPages = result.totalPages;this.totalStudents=result.totalElements;this.canFinance=result.canFinance; this.loading = false; },
      error: failure => { this.error = apiError(failure).description; this.loading = false; }
    });
  }

  viewMode:'table'|'cards'='table';
  readonly metricIcons:Record<string,string>={total:'people',active:'attendance',awaitingEnrollment:'bookings',withoutBatch:'floor',expiredMemberships:'history',newRegistrations:'plus'};
  readonly membershipLabels:Record<string,string>={ACTIVE:'Active',PENDING_PAYMENT:'Awaiting Activation',UPCOMING:'Scheduled',FROZEN:'Frozen',EXPIRED:'Expired',CANCELLED:'Cancelled',NONE:'Not Assigned'};
  membershipStates(student:Student){return Object.entries(student.membershipSummary&&Object.keys(student.membershipSummary).length?student.membershipSummary:{[student.membershipStatus||'NONE']:1}).map(([state,count])=>({state,count,label:this.membershipLabels[state]||state}));}
  get filtersApplied(){return !!(this.search||this.status||this.filterSport||this.filterBatch||this.filterMembership||this.filterEnrollment||this.filterOutstanding);}
  resetFilters(){this.search='';this.status='';this.filterSport=0;this.filterBatch=0;this.filterMembership='';this.filterEnrollment='';this.filterOutstanding=false;this.filter();}
  quickFilter(value:string){this.filterOutstanding=value==='outstanding';this.filterEnrollment=value==='batch'?'NO_BATCH':'';this.filterMembership=value==='activation'?'PENDING_PAYMENT':'';this.filter();}
  quickActive(value:string){return value==='outstanding'?this.filterOutstanding:value==='batch'?this.filterEnrollment==='NO_BATCH':value==='activation'?this.filterMembership==='PENDING_PAYMENT':!this.filterOutstanding&&!this.filterEnrollment&&!this.filterMembership;}
  hasBalance(student:Student){return Number(student.outstandingFees||0)>0;}
  hasOverdue(student:Student){return Number(student.overdueFees||0)>0;}
  filter(): void { this.page = 0; this.load(); }
  paginate(delta: number): void { this.page += delta; this.load(); }
  sportName(id: number): string { return this.sports.find(sport => sport.id === id)?.name || 'Activity'; }
  sportNames(ids: number[]): string { return ids.map(id => this.sportName(id)).join(', '); }

  choosePerson(){if(!this.personId)return;this.http.get<any>(`/api/academy/customers/${this.personId}/profile`).subscribe({next:p=>{const names=(p.name||'').split(' ');this.form={...this.emptyForm(),firstName:names.shift()||'',lastName:names.join(' '),phone:p.mobile||'',email:p.email||'',dateOfBirth:p.dateOfBirth||'',gender:p.gender||'',address:p.address||'',guardianName:p.guardianName||'',guardianPhone:p.guardianPhone||'',guardianEmail:p.guardianEmail||'',emergencyContact:p.emergencyContact||''};this.birthChanged();},error:e=>this.error=apiError(e).description});}
  searchPeople(){clearTimeout(this.peopleTimer);this.peopleTimer=setTimeout(()=>{if(this.personSearch.trim().length<2){this.people=[];return;}this.http.get<any[]>('/api/academy/admissions/people',{params:{search:this.personSearch.trim()}}).subscribe({next:p=>this.people=p,error:e=>this.error=apiError(e).description});},250);}
  private loadPeople(){this.people=[];}

  transfer(enrollment:any){this.transferId=enrollment.id;this.transferBatchId=0;}
  saveTransfer(){if(!this.transferId||!this.transferBatchId)return;this.http.post(`/api/academy/training/enrollments/${this.transferId}/transfer`,{batchId:this.transferBatchId,from:this.transferFrom}).subscribe({next:()=>{this.transferId=0;if(this.selected)this.loadEnrollments(this.selected);},error:e=>this.error=apiError(e).description});}
  @ViewChild('studentDialog',{static:true}) studentDialog!:ElementRef<HTMLDialogElement>;private formOverflow='';
  private showFormDialog(){this.formOverflow=document.body.style.overflow;document.body.style.overflow='hidden';setTimeout(()=>{if(this.formOpen&&!this.studentDialog.nativeElement.open)this.studentDialog.nativeElement.showModal();});}
  newStudent(): void {
    this.showFormDialog();
    this.mode='QUICK';this.admissionStep=0;this.admissionKey=crypto.randomUUID?.()||this.newKey();this.choices={};this.category='UNSPECIFIED';this.guardianRelationship='';this.guardianConsent=false;this.successStudent=null;this.callingCode='';this.personSearch='';this.guardianSuggestions=[];this.personId=null;this.people=[];this.loadAdmissionOptions();
    this.editing = null;
    if(!this.fullProfile)this.selected=null;
    this.formOpen = true;
    this.form = this.emptyForm();
    this.selectedSports.clear();
    this.error = '';
    this.message = '';
  }

  editStudent(student: Student): void {
    if(!this.fullProfile)this.closePreview();this.showFormDialog();
    this.personId=student.customerId||null;this.callingCode='';
    this.category=student.category||'UNSPECIFIED';this.guardianRelationship=student.guardianRelationship||'';this.guardianConsent=!!student.guardianConsentAt;this.admissionStep=0;this.mode='QUICK';this.editing = student;
    if(!this.fullProfile)this.selected=null;
    this.formOpen = true;
    this.form = {
      firstName: student.firstName, lastName: student.lastName, dateOfBirth: student.dateOfBirth || '', gender: student.gender || '',
      email: student.email || '', phone: student.phone || '', guardianName: student.guardianName || '',
      guardianPhone: student.guardianPhone || '', guardianEmail: student.guardianEmail || '', address: student.address || '',
      emergencyContact: student.emergencyContact || '', notes: student.notes || '', status: student.status
    };
    this.selectedSports = new Set(student.sportIds);
    this.error = '';
    this.message = '';
  }

  viewStudent(student: Student): void { this.selected = student; this.editing = null; }
  closeForm(): void { if (!this.saving) { this.editing = null; this.formOpen = false;this.studentDialog.nativeElement.close();document.body.style.overflow=this.formOverflow; } }

  toggleSport(id: number): void {
    if (this.selectedSports.has(id)) this.selectedSports.delete(id);
    else this.selectedSports.add(id);
  }

  loadEnrollments(student: Student): void {
    if(!this.fullProfile){this.openPreview(student);return;}this.loadProfileData(student);
  }

  private loadProfileData(student:Student):void {
    this.selected=student;this.profileTab='OVERVIEW';this.enrollmentsLoaded=false;this.membershipsLoaded=false;this.profileFees=[];this.enrollments=[];this.trainingMemberships=[];this.selectedMembershipId=null;this.membershipHistory=null;this.membershipHistoryError='';this.membershipPaymentRow=null;this.sportHistory=[];this.attendance=[];this.upcoming=[];this.qrImage='';this.studentCard=null;this.profileDataError='';
    const current=()=>this.selected?.id===student.id;if(this.fullProfile)this.title.setTitle(`Student 360° · ${student.firstName} ${student.lastName} · ArenaOps`);
    this.loadAdmissionOptions();this.profileTab=this.sections.some(s=>s.id===this.route.snapshot.queryParamMap.get('section'))?this.route.snapshot.queryParamMap.get('section')!:'OVERVIEW';
    this.service.directory({search:student.studentCode,page:0,size:20}).subscribe({next:r=>{if(current()){const summary=r.content.find(s=>s.id===student.id);this.canFinance=r.canFinance;if(summary)this.selected={...student,batches:summary.batches,membershipStatus:summary.membershipStatus,outstandingFees:summary.outstandingFees};if(this.canFinance)this.http.get<any[]>(`/api/academy/admissions/${student.id}/training-fees`).subscribe({next:fees=>{if(current())this.profileFees=fees;},error:()=>{if(current())this.profileDataError='Membership fees could not be loaded. Review Student Collections before collecting.';}});}},error:()=>{}});
    this.http.get<any[]>(`/api/academy/students/${student.id}/attendance`).subscribe({next:r=>{if(current())this.attendance=r;},error:()=>{if(current())this.profileDataError='Attendance could not be loaded. Try reopening the profile.';}});
    this.http.get<any[]>(`/api/academy/training/students/${student.id}/memberships`).subscribe({next:r=>{if(current()){this.trainingMemberships=r;this.membershipsLoaded=true;const requested=Number(this.route.snapshot.queryParamMap.get('membershipId'))||null;const chosen=r.find((m:any)=>m.id===requested)||this.defaultMembership(r);this.selectedMembershipId=chosen?.id??null;if(requested&&!r.some((m:any)=>m.id===requested))this.profileDataError='The requested membership is not recorded for this student. Showing their other memberships.';if(chosen&&this.profileTab==='MEMBERSHIPS')this.loadMembershipHistory(chosen.id);}},error:e=>this.error=apiError(e).description});
    this.http.get<any[]>(`/api/academy/students/${student.id}/sports/history`).subscribe({next:r=>{if(current())this.sportHistory=r;},error:e=>this.error=apiError(e).description});
    this.service.batches().subscribe({ next: result => this.batches = result.content, error: failure => this.error = apiError(failure).description });
    this.service.getEnrollments(student.id).subscribe({ next: result => {if(current()){this.enrollments = result;this.enrollmentsLoaded=true;this.loadUpcoming(student.id);}}, error: failure => this.error = apiError(failure).description });
  }

  enrollmentBusy=false;
  enrollSelected(): void {
    if (!this.selected || !this.enrollmentBatchId||this.enrollmentBusy) return;this.enrollmentBusy=true;this.error='';
    this.service.enroll(this.selected.id, this.enrollmentBatchId, this.enrollmentStartDate,this.enrollmentMembershipId).subscribe({
      next: () => { this.enrollmentBusy=false;this.message = 'Student enrolled.';this.feedback.success(this.message); this.enrollmentBatchId = 0; this.loadEnrollments(this.selected!); },
      error: failure => {this.enrollmentBusy=false;this.error = apiError(failure).description;}
    });
  }

  endEnrollment(enrollment: Enrollment): void {
    this.feedback.confirm({id:`end-enrollment-${enrollment.id}`,title:'End enrollment?',message:`End ${enrollment.studentName}'s enrollment in ${enrollment.batchName}?`,confirmText:'End Enrollment',variant:'destructive',successMessage:'Enrollment ended.',action:()=>this.service.endEnrollment(enrollment.id).pipe(tap({
      next:()=>{this.message='Enrollment ended.';if(this.selected)this.loadEnrollments(this.selected);},
      error:failure=>this.error=apiError(failure).description
    }))}).subscribe();
  }

  get availableBatches(): BatchOption[] {
    const activeBatchIds = new Set(this.enrollments.filter(enrollment => enrollment.status === 'ACTIVE').map(enrollment => enrollment.batchId));
    const selectedSportIds = new Set(this.selected?.sportIds || []);
    return this.batches.filter(batch => selectedSportIds.has(batch.sportId) && !activeBatchIds.has(batch.id));
  }

  issueQr(): void {
    if (!this.selected || this.qrBusy) return;
    this.qrBusy = true; this.error = ''; this.qrImage = '';
    this.service.issueQr(this.selected.id).subscribe({
      next: credential => {
        try {
          const matrix = new QRCodeWriter().encode(credential.value, BarcodeFormat.QR_CODE, 280, 280, new Map());
          const canvas = document.createElement('canvas');
          canvas.width = matrix.getWidth(); canvas.height = matrix.getHeight();
          const context = canvas.getContext('2d');
          if (!context) throw new Error('Canvas is unavailable');
          const image = context.createImageData(canvas.width, canvas.height);
          for (let y = 0; y < matrix.getHeight(); y++) for (let x = 0; x < matrix.getWidth(); x++) {
            const offset = (y * canvas.width + x) * 4;
            const color = matrix.get(x, y) ? 0 : 255;
            image.data[offset] = color; image.data[offset + 1] = color; image.data[offset + 2] = color; image.data[offset + 3] = 255;
          }
          context.putImageData(image, 0, 0); this.qrImage = canvas.toDataURL('image/png'); this.qrBusy = false;this.studentCard={studentCode:this.selected!.studentCode};
        } catch { this.error = 'QR rendering failed. Replace the credential and try again.'; this.qrBusy = false; }
      },
      error: failure => { this.error = apiError(failure).description; this.qrBusy = false; }
    });
  }

  save(): void {
    if (this.saving || !this.form.firstName.trim()) return;
    this.saving = true;
    this.error = '';
    const request: StudentRequest = {customerId:this.personId,
      ...this.form,
      firstName: this.form.firstName.trim(),
      lastName: this.form.lastName.trim(),
      dateOfBirth: this.form.dateOfBirth || null,
      gender: this.form.gender || null,
      email: this.form.email || null,
      phone: this.withCallingCode(this.form.phone,!this.isChild) || null,
      guardianName: this.form.guardianName || null,
      guardianPhone: this.withCallingCode(this.form.guardianPhone,this.isChild) || null,
      guardianEmail: this.form.guardianEmail || null,
      address: this.form.address || null,
      emergencyContact: this.form.emergencyContact || null,
      notes: this.form.notes || null,
      sportIds: [...this.selectedSports]
    };
    if (this.editing) request.version = this.editing.version;
    if(!this.editing&&this.registrationError){this.error=this.registrationError;this.saving=false;return;}
    const training=this.mode==='COMPLETE'?this.selectedTrainingSports.map(({id:sportId})=>({sportId,batchId:this.choices[sportId]?.batchId||null,planId:this.choices[sportId]?.planId||null,startsOn:this.choices[sportId]?.startsOn||this.enrollmentStartDate})):[];
    const assignmentSummary=training.map(c=>({sport:this.sportName(c.sportId),batch:this.batchLabel(c.batchId||undefined),membership:this.plans.find(p=>p.id===c.planId)?.name||'Assign later'}));
    const request$ = this.editing ? this.http.put<Student>(`/api/academy/admissions/${this.editing.id}`,{student:request,category:this.category,guardianRelationship:this.guardianRelationship||null,guardianConsent:this.guardianConsent,training:[]}) : this.service.admit({student:request,category:this.category,guardianRelationship:this.guardianRelationship||null,guardianConsent:this.guardianConsent,training},this.admissionKey);
    request$.subscribe({
      next: (student) => { const wasEditing=!!this.editing;this.successStudent=wasEditing?null:student;this.successAssignments=assignmentSummary;this.successFees=[];if(this.canFinance)this.http.get<any[]>(`/api/academy/admissions/${student.id}/training-fees`).subscribe({next:r=>{if(this.successStudent?.id===student.id)this.successFees=r;},error:()=>{}});this.saving = false; this.editing = null; this.closeForm();if(this.fullProfile){this.selected=student;this.loadProfileData(student);}this.loadMetrics(); this.message = 'Student saved.';this.feedback.success(this.message); if(!this.fullProfile)this.load(); },
      error: failure => { this.saving = false; this.error = Object.values(failure.error?.fieldErrors||{}).join(" ")||apiError(failure).description; }
    });
  }

  toggleStatus(student: Student): void {
    const next = student.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    this.feedback.confirm({id:`student-status-${student.id}`,title:`${next==='INACTIVE'?'Deactivate':'Activate'} student?`,message:`${next==='INACTIVE'?'Deactivate':'Activate'} ${student.firstName} ${student.lastName}?`,confirmText:next==='INACTIVE'?'Deactivate':'Activate',variant:next==='INACTIVE'?'destructive':'primary',successMessage:`Student ${next.toLowerCase()}.`,action:()=>{
    return this.service.update(student.id, {
      firstName: student.firstName, lastName: student.lastName, dateOfBirth: student.dateOfBirth, gender: student.gender,
      email: student.email, phone: student.phone, guardianName: student.guardianName, guardianPhone: student.guardianPhone,
      guardianEmail: student.guardianEmail, address: student.address, emergencyContact: student.emergencyContact,
      notes: student.notes, sportIds: student.sportIds, status: next, version: student.version
    }).pipe(tap({
      next: () => { this.message = `Student ${next.toLowerCase()}.`; this.load(); },
      error: failure => this.error = apiError(failure).description
    }));
    }}).subscribe();
  }

  successAssignments:{sport:string;batch:string;membership:string}[]=[];successFees:any[]=[];
  metrics:Record<string,number>={};totalStudents=0;canFinance=false;filterSport=0;filterBatch=0;filterMembership='';filterEnrollment='';filterOutstanding=false;
  mode='QUICK';admissionStep=0;category='UNSPECIFIED';guardianRelationship='';guardianConsent=false;guardianSuggestions:any[]=[];personSearch='';private peopleTimer:any;admissionKey='';choices:Record<number,{batchId?:number;planId?:number;startsOn?:string}>={};admissionBatches:any[]=[];plans:any[]=[];successStudent:Student|null=null;profileTab='OVERVIEW';studentCard:any=null;
  readonly profileTabs=['OVERVIEW','PERSONAL','GUARDIANS','ENROLLMENTS','MEMBERSHIPS','ATTENDANCE','FEES','SMART ID','HISTORY'];
  readonly metricLabels:Record<string,string>={total:'Total students',active:'Active students',awaitingEnrollment:'Awaiting sport enrollment',withoutBatch:'Without assigned batch',expiredMemberships:'Expired memberships',newRegistrations:'Registered this month'};
  ngOnDestroy(){this.title.setTitle(this.previousTitle);this.closePreview();if(!this.fullProfile){this.directoryState.filters={search:this.search,status:this.status,page:this.page,filterSport:this.filterSport,filterBatch:this.filterBatch,filterMembership:this.filterMembership,filterEnrollment:this.filterEnrollment,filterOutstanding:this.filterOutstanding};this.directoryState.scroll=window.scrollY;}clearTimeout(this.peopleTimer);this.studentDialog?.nativeElement.close();if(this.formOpen)document.body.style.overflow=this.formOverflow;}
  @HostListener('window:arenaops-back',['$event']) androidBack(event:Event){if(this.formOpen||(!this.fullProfile&&this.selected)){event.preventDefault();if(this.formOpen)this.closeForm();else if(!this.fullProfile)this.closePreview();}}
  @HostListener('document:keydown.escape') escape(){if(this.formOpen)this.closeForm();else if(!this.fullProfile)this.closePreview();}
  newKey(){const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;const s=Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');return `${s.slice(0,8)}-${s.slice(8,12)}-${s.slice(12,16)}-${s.slice(16,20)}-${s.slice(20)}`;}
  get metricEntries(){return ['total','active','awaitingEnrollment','withoutBatch','expiredMemberships','newRegistrations'].filter(key=>key in this.metrics).map(key=>({key,value:this.metrics[key]}));}
  loadMetrics(){this.http.get<Record<string,number>>('/api/academy/admissions/metrics').subscribe({next:r=>this.metrics=r,error:()=>{}});}
  get trainingSports(){return this.sports.filter(s=>s.training&&s.active);}
  get selectedTrainingSports(){return this.trainingSports.filter(s=>this.selectedSports.has(s.id));}
  choice(id:number){return this.choices[id]||(this.choices[id]={startsOn:this.enrollmentStartDate});}
  loadAdmissionOptions(){this.http.get<any[]>('/api/academy/admissions/batches').subscribe({next:b=>this.admissionBatches=b,error:e=>this.error=apiError(e).description});if(this.canFinance)this.http.get<any[]>('/api/academy/training/plans').subscribe({next:p=>this.plans=p.filter(p=>p.active),error:()=>{}});}
  batchesFor(id:number){return this.admissionBatches.filter(b=>b.sportId===id);}
  plansFor(id:number){return this.plans.filter(p=>p.sportId===id);}
  batchLabel(id:number|undefined){return this.admissionBatches.find(b=>b.id===id)?.name||'Assign later';}
  planLabel(id:number|undefined){const p=this.plans.find(p=>p.id===id);return p?`${p.name} · ${this.operationalCurrency.format(p.price)} · ${p.validityDays} days`:'Assign later';}
  coachesLabel(id:number|undefined){return this.admissionBatches.find(b=>b.id===id)?.coaches?.join(', ')||'Derived from batch';}
  birthChanged(){if(this.form.dateOfBirth){const age=this.age(this.form.dateOfBirth);if(age>=0)this.category=age<18?'CHILD':'ADULT';}}
  age(date:string){const now=new Date(),d=new Date(date+'T12:00:00');return now.getFullYear()-d.getFullYear()-(now.getMonth()<d.getMonth()||now.getMonth()===d.getMonth()&&now.getDate()<d.getDate()?1:0);}
  get isChild(){return this.category==='CHILD'||!!this.form.dateOfBirth&&this.age(this.form.dateOfBirth)<18;}
  get registrationError(){if(!this.form.firstName.trim())return 'Enter the student first name.';if(this.form.dateOfBirth){const age=this.age(this.form.dateOfBirth);if(age<0||age>120)return 'Enter a valid birth date.';if(this.category!=='UNSPECIFIED'&&((age<18)!==(this.category==='CHILD')))return 'Student category must agree with the date of birth.';}if(this.isChild&&(!this.form.guardianName.trim()||!this.form.guardianPhone.trim()||!this.guardianRelationship||!this.guardianConsent))return 'Complete the guardian name, phone, relationship and guardian authorization.';return '';}
  nextAdmission(){if(this.admissionStep===0&&this.registrationError){this.error=this.registrationError;return;}this.error='';this.admissionStep=Math.min(2,this.admissionStep+1);}
  suggestGuardians(){this.guardianSuggestions=[];if(this.form.guardianPhone.length<5)return;this.http.get<any[]>('/api/academy/admissions/guardians',{params:{phone:this.form.guardianPhone}}).subscribe({next:g=>this.guardianSuggestions=g,error:()=>{}});}
  useGuardian(g:any){this.form.guardianName=g.name;this.form.guardianPhone=g.phone;this.form.guardianEmail=g.email||'';this.guardianRelationship=g.relationship||'';this.guardianSuggestions=[];this.guardianConsent=false;}
  showCard(student:Student){if(this.qrBusy)return;if(!this.fullProfile){this.router.navigate(['/academy/students',student.id],{queryParams:{section:'SMART ID'}});return;}this.selected=student;this.profileTab='SMART ID';this.qrBusy=true;this.qrImage='';this.studentCard=null;this.http.post<any>(`/api/academy/attendance/students/${student.id}/id-card`,{}).subscribe({next:card=>{if(this.selected?.id===student.id){this.studentCard=card;this.drawQr(card.credential);}this.qrBusy=false;},error:e=>{this.qrBusy=false;this.error=apiError(e).description;}});}
  private drawQr(value:string){const matrix=new QRCodeWriter().encode(value,BarcodeFormat.QR_CODE,280,280,new Map());const canvas=document.createElement('canvas');canvas.width=matrix.getWidth();canvas.height=matrix.getHeight();const c=canvas.getContext('2d');if(!c)return;const data=c.createImageData(canvas.width,canvas.height);for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){const i=(y*canvas.width+x)*4,v=matrix.get(x,y)?0:255;data.data[i]=v;data.data[i+1]=v;data.data[i+2]=v;data.data[i+3]=255;}c.putImageData(data,0,0);this.qrImage=canvas.toDataURL('image/png');}
  private readonly route=inject(ActivatedRoute);private readonly router=inject(Router);private readonly destroyRef=inject(DestroyRef);private readonly directoryState=inject(StudentDirectoryState);
  fullProfile=false;profileFees:any[]=[];enrollmentsLoaded=false;membershipsLoaded=false;attendance:any[]=[];profileDataError='';callingCode='';
  @ViewChild('previewDialog',{static:true}) previewDialog!:ElementRef<HTMLDialogElement>;
  readonly sections=[{id:'OVERVIEW',icon:'home',label:'Overview'},{id:'PERSONAL',icon:'people',label:'Personal Information'},{id:'ENROLLMENTS',icon:'bookings',label:'Training & Enrollments'},{id:'MEMBERSHIPS',icon:'wallet',label:'Memberships'},{id:'ATTENDANCE',icon:'attendance',label:'Attendance'},{id:'FEES',icon:'revenue',label:'Fees & Payments'},{id:'SMART ID',icon:'floor',label:'Student ID'},{id:'HISTORY',icon:'history',label:'Activity History'}];
  private previewOverflow='';
  openPreview(student:Student){this.previewOverflow=document.body.style.overflow;document.body.style.overflow='hidden';this.selected=student;this.previewDialog.nativeElement.showModal();}
  closePreview(){if(this.previewDialog?.nativeElement.open){this.previewDialog.nativeElement.close();document.body.style.overflow=this.previewOverflow;}if(!this.fullProfile)this.selected=null;}
  viewFull(student:Student,section='OVERVIEW'){this.closePreview();this.router.navigate(['/academy/students',student.id],{queryParams:section==='OVERVIEW'?{}:{section}});}
  selectSection(section:string){this.profileTab=section;this.router.navigate([],{relativeTo:this.route,queryParams:{section:section==='OVERVIEW'?null:section,membershipId:section==='MEMBERSHIPS'?this.selectedMembershipId:null},replaceUrl:true});if(section==='MEMBERSHIPS'&&this.selectedMembershipId&&this.membershipHistory?.summary.membership.id!==this.selectedMembershipId)this.loadMembershipHistory(this.selectedMembershipId);}
  /** View Membership: open the Memberships section with this exact record selected. */
  viewMembership(id:number){this.selectedMembershipId=id;this.selectSection('MEMBERSHIPS');}
  get membershipPaidPercent(){const s=this.membershipHistory?.summary;return !s||s.membership.price<=0?100:Math.min(100,Math.round(s.paid/s.membership.price*100));}
  /** Attendance tone: Present emerald, Late amber, Absent red, Unmarked/draft neutral. The backend records no leave status. */
  attendanceTone(a:{status:string;confirmedAt?:string|null}){return ({PRESENT:'present',LATE:'late',ABSENT:'absent',EXCUSED:'leave',LEAVE:'leave',APPROVED_LEAVE:'leave'} as Record<string,string>)[a.status]||'unmarked';}
  attendanceLabel(status:string){return ({PRESENT:'Present',LATE:'Late',ABSENT:'Absent',UNMARKED:'Unmarked',EXCUSED:'Approved leave',LEAVE:'Approved leave',APPROVED_LEAVE:'Approved leave'} as Record<string,string>)[status]||status;}
  /** Recorded invoice figures for a membership (financial users only, from the training-fees ledger). */
  feeFor(id:number){return this.profileFees.find(f=>f.membership?.id===id)||null;}
  policyLabel(value?:string|null){return ({ALLOW:'Allowed',WARN:'Allowed with warning',REQUIRE_APPROVAL:'Requires approval',BLOCK:'Blocked'} as Record<string,string>)[value||'']||'Not configured';}
  /** Actual activation terms recorded on the membership; never inferred. */
  activationNote(id:number):string{const f=this.feeFor(id);if(!f)return '';const m=f.membership;if(m.activationOverrideBy)return `Activated by approved exception${m.activationOverrideReason?': '+m.activationOverrideReason:''} · ${m.activationOverrideBy}${m.activationOverrideAt?' · '+new Date(m.activationOverrideAt).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'}):''}`;if(m.trainingActivationPercent!=null){const need=Math.ceil(Number(m.payablePrice??m.price)*Number(m.trainingActivationPercent))/100;const met=Number(f.paidAmount)>=need;return `Activation threshold ${Number(m.trainingActivationPercent)}% (${this.operationalCurrency.format(need)})${met?' · met':' · '+this.operationalCurrency.format(need-Number(f.paidAmount))+' more needed to activate'}`;}return m.status==='ACTIVE'?'No activation threshold or exception recorded on this membership':'';}
  get activeOrEnrolled(){return this.activeEnrollments.length>0;}
  /** Admission requirements (profile, sport registration) vs optional per-sport training batch/membership enrollment. */
  private isTrainingStep(i:CompletionItem){return / · training (batch|membership)$/.test(i.label);}
  get requiredChecklist(){return this.completionItems.filter(i=>!this.isTrainingStep(i));}
  get optionalChecklist(){return this.completionItems.filter(i=>this.isTrainingStep(i));}
  get outstandingMemberships(){const today=this.localToday();return this.profileFees.filter(f=>Number(f.outstanding)>0&&f.membership.status!=='CANCELLED'&&!f.membership.migrationReference);}
  /** Requires Attention: only actionable facts from loaded records. */
  get attentionItems():{tone:'warning'|'danger'|'info';title:string;detail:string;action:string;run:()=>void}[]{const items:any[]=[];const today=this.localToday();
    for(const m of this.trainingMemberships.filter(m=>m.status==='PENDING_PAYMENT'&&m.endsOn>=today)){const note=this.activationNote(m.id);items.push({tone:'warning',title:`${m.planName} is awaiting activation`,detail:note||'Activation payment pending.',action:'View Membership',run:()=>this.viewMembership(m.id)});}
    if(this.canFinance)for(const f of this.outstandingMemberships.filter(f=>f.membership.status==='ACTIVE'))items.push({tone:'danger',title:`${this.operationalCurrency.format(Number(f.outstanding))} outstanding · ${f.membership.planName}`,detail:`Membership stays active. Outstanding-fee attendance policy: ${this.policyLabel(this.policies?.feesPolicy)}.`,action:'Record Payment',run:()=>this.recordPaymentFor(f.membership.id)});
    for(const m of this.trainingMemberships.filter(m=>m.status==='ACTIVE'&&m.endsOn>=today&&this.membershipDays(m)<=7&&!this.trainingMemberships.some(n=>n.id!==m.id&&n.sportId===m.sportId&&n.startsOn>m.endsOn&&n.status!=='CANCELLED')))items.push({tone:'info',title:`${m.planName} ends in ${this.membershipDays(m)} day${this.membershipDays(m)===1?'':'s'}`,detail:'No next membership is recorded for this sport.',action:'View Membership',run:()=>this.viewMembership(m.id)});
    const drafts=this.attendance.filter(a=>!a.confirmedAt).length;if(drafts)items.push({tone:'info',title:`${drafts} attendance record${drafts===1?'':'s'} awaiting confirmation`,detail:'Unconfirmed records are not counted as verified attendance.',action:'View Attendance',run:()=>this.selectSection('ATTENDANCE')});
    return items;}
  /** Record Payment from Overview: select the membership, load its ledger summary, then open the shared receipt form. */
  recordPaymentFor(id:number){this.selectedMembershipId=id;if(this.membershipHistory?.summary.membership.id===id){this.selectSection('MEMBERSHIPS');this.openMembershipPayment();return;}this.pendingPaymentFor=id;this.selectSection('MEMBERSHIPS');}
  private pendingPaymentFor:number|null=null;
  paymentMethodLabel(method:string){return ({CASH:'Cash',UPI:'UPI',CARD:'Card',BANK_TRANSFER:'Bank transfer',CHEQUE:'Cheque',ONLINE:'Online'} as Record<string,string>)[method]||method;}
  localToday(){return new Date().toLocaleDateString('sv-SE');}
  defaultMembership(list:any[]){const today=this.localToday();return list.find(m=>m.status!=='CANCELLED'&&m.endsOn>=today)||list[0]||null;}
  membershipLifecycle(m:{status:string;startsOn:string;endsOn:string}){const today=this.localToday();return m.status==='CANCELLED'?'Cancelled':m.endsOn<today?'Expired':m.status==='PENDING_PAYMENT'?'Awaiting activation':m.startsOn>today?'Upcoming':'Active';}
  membershipDays(m:{endsOn:string}){return Math.round((Date.parse(m.endsOn+'T12:00:00')-Date.parse(this.localToday()+'T12:00:00'))/86400000);}
  get selectedMembership(){return this.trainingMemberships.find(m=>m.id===this.selectedMembershipId)||null;}
  get membershipEvents():TimelineItem[]{const h=this.membershipHistory;if(!h)return [];const events:TimelineItem[]=[];const m=h.summary.membership;events.push({label:'Membership validity starts',at:m.startsOn,detail:m.planName,kind:'effective'});if(m.endsOn<this.localToday())events.push({label:'Membership validity ended',at:m.endsOn,detail:m.planName,kind:'effective'});if(m.activationOverrideAt)events.push({label:'Activation exception approved',at:m.activationOverrideAt,detail:m.activationOverrideReason||undefined,kind:'recorded',actor:m.activationOverrideBy});for(const c of h.charges)events.push({label:'Invoice charge due · '+c.description,at:c.dueDate,kind:'effective',detail:this.operationalCurrency.format(Number(c.amount))});for(const p of h.payments)events.push({label:'Payment received · '+this.paymentMethodLabel(p.method),at:p.paymentDate,kind:'effective',detail:this.operationalCurrency.format(Number(p.amount))+(p.reference?' · '+p.reference:'')});for(const c of h.credits)events.push({label:(c.delta<0?'Session credit used':'Session credits added')+(c.reason?' · '+c.reason:''),at:c.recordedAt,kind:'recorded',actor:c.recordedBy||null,detail:`${c.delta>0?'+':''}${c.delta} · balance ${c.balanceAfter}`});return events.sort((a,b)=>b.at.localeCompare(a.at));}
  loadMembershipHistory(id:number){this.membershipHistory=null;this.membershipHistoryError='';this.membershipHistoryLoading=true;this.membershipApi.history(id).subscribe({next:h=>{if(this.selectedMembershipId===id){this.membershipHistory=h;this.membershipHistoryLoading=false;if(this.pendingPaymentFor===id){this.pendingPaymentFor=null;if(h.summary.outstanding>0)this.openMembershipPayment();}}},error:e=>{if(this.selectedMembershipId!==id)return;this.membershipHistoryLoading=false;this.membershipHistoryError=e?.status===403?'Pricing, payments and history for this membership require financial authorization.':apiError(e).description;}});}
  openMembershipPayment(){if(this.membershipHistory){this.membershipPaymentError='';this.membershipPaymentRow=this.membershipHistory.summary;}}
  get membershipPaymentRetry(){const id=this.membershipPaymentRow?.membership.id;return id?this.membershipPaymentKeys.get(id)||null:null;}
  recordMembershipPayment(draft:{amount:number;method:string}){const row=this.membershipPaymentRow;if(!row||this.membershipPaymentBusy||draft.amount<=0||draft.amount>row.outstanding)return;let pending=this.membershipPaymentKeys.get(row.membership.id);if(!pending){pending={key:billingRequestId(),...draft};this.membershipPaymentKeys.set(row.membership.id,pending);}this.membershipPaymentBusy=true;this.membershipPaymentError='';this.membershipApi.pay(row.membership.id,pending.amount,pending.method,pending.key).subscribe({next:()=>{this.membershipPaymentKeys.delete(row.membership.id);this.membershipPaymentBusy=false;this.membershipPaymentRow=null;this.feedback.success('Payment recorded against the existing membership invoice.');if(this.selected)this.loadProfileData(this.selected);},error:e=>{this.membershipPaymentBusy=false;this.membershipPaymentError=apiError(e).description;}});}
  get activeEnrollments(){const today=new Date().toISOString().slice(0,10);return this.enrollments.filter(e=>e.status==='ACTIVE'&&e.startDate<=today&&(!e.endDate||e.endDate>=today));}
  get activeMemberships(){const today=new Date().toISOString().slice(0,10);return this.trainingMemberships.filter(m=>m.status==='ACTIVE'&&m.startsOn<=today&&m.endsOn>=today);}
  get assignedBatchCount(){return new Set(this.activeEnrollments.map(e=>e.batchId)).size;}
  get confirmedAttendance(){return this.attendance.filter(a=>a.confirmedAt).sort((a,b)=>b.confirmedAt.localeCompare(a.confirmedAt));}
  get completionItems():CompletionItem[]{if(!this.selected)return [];return [{label:'Student profile created',done:true},{label:'Sports registered',done:!!this.selected.sportIds.length,optional:true},...this.selected.sportIds.filter(id=>this.sports.some(s=>s.id===id&&s.training)).flatMap(id=>[{label:this.sportName(id)+' · training batch',done:this.sportEnrollments(id).length>0,optional:true},{label:this.sportName(id)+' · training membership',done:this.sportMemberships(id).length>0,optional:true}])];}
  hasTrainingRegistration(student:Student){return student.sportIds.some(id=>this.isTrainingSport(id));}
  get hasAdmissionNextSteps(){return this.completionItems.some(item=>!item.done);}
  isTrainingSport(id:number){return this.sports.some(s=>s.id===id&&s.training);}
  sportEnrollments(id:number){return this.activeEnrollments.filter(e=>this.batches.find(b=>b.id===e.batchId)?.sportId===id||this.admissionBatches.find(b=>b.id===e.batchId)?.sportId===id);}
  /** Assigned = any non-cancelled membership that has not ended, including ones awaiting activation payment or starting later. */
  sportMemberships(id:number){const today=this.localToday();return this.trainingMemberships.filter(m=>m.sportId===id&&m.status!=='CANCELLED'&&m.endsOn>=today);}
  sportIcon(id:number){const n=this.sportName(id).toLowerCase();return n.includes('badminton')?'♧':n.includes('swim')?'≈':n.includes('snooker')||n.includes('pool')?'●':n.includes('tennis')?'◉':n.includes('cricket')?'⌁':'◇';}
  get timeline():TimelineItem[]{if(!this.selected)return [];const events:TimelineItem[]=[];const today=this.localToday();
    if(this.selected.createdAt)events.push({label:'Student registered',at:this.selected.createdAt,detail:this.selected.studentCode,kind:'recorded'});
    for(const h of this.sportHistory){if(h.createdAt)events.push({label:this.sportName(h.sportId)+' registered',at:h.createdAt,kind:'recorded'});else if(h.startedOn)events.push({label:this.sportName(h.sportId)+' registration starts',at:h.startedOn,kind:'effective'});if(h.endedOn)events.push({label:this.sportName(h.sportId)+' registration ended',at:h.endedOn,kind:'effective'});}
    for(const e of this.enrollments){if(e.startDate)events.push({label:e.replacementOf?'Temporary batch assignment starts':'Training enrollment starts',at:e.startDate,detail:e.batchName,kind:'effective'});if(e.endDate&&e.endDate<=today)events.push({label:'Training enrollment ended',at:e.endDate,detail:e.batchName,kind:'effective'});}
    for(const m of this.trainingMemberships){if(m.startsOn&&m.startsOn<=today)events.push({label:'Membership validity starts',at:m.startsOn,detail:m.planName,kind:'effective'});if(m.endsOn&&m.endsOn<today)events.push({label:'Membership validity ended',at:m.endsOn,detail:m.planName,kind:'effective'});}
    for(const a of this.confirmedAttendance)events.push({label:'Attendance confirmed · '+this.attendanceLabel(a.status),at:a.confirmedAt,kind:'recorded',actor:a.confirmedBy||null});
    return events.sort((a,b)=>b.at.localeCompare(a.at));}
  get successHasFees(){return this.canFinance&&this.successFees.some(f=>Number(f.outstanding)>0);}
  get successNextLabel(){if(this.successHasFees)return 'Collect Training Fees';if(!this.successStudent?.sportIds.length)return 'Continue Admission';if(!this.successStudent.sportIds.some(id=>this.isTrainingSport(id)))return 'Review Admission';if(!this.successAssignments.some(a=>a.batch!=='Assign later'))return 'Assign Training Batch';if(this.successAssignments.some(a=>a.membership==='Assign later'))return 'Assign Membership';return 'Review Admission';}
  successNext(){if(!this.successStudent)return;if(this.successHasFees)this.router.navigate(['/academy/collections'],{queryParams:{studentId:this.successStudent.id}});else this.viewFull(this.successStudent,this.successNextLabel==='Assign Membership'?'MEMBERSHIPS':this.successStudent.sportIds.some(id=>this.isTrainingSport(id))?'ENROLLMENTS':this.successStudent.sportIds.length?'OVERVIEW':'PERSONAL');}
  get academyName(){return this.auth.businessBrandingValue?.displayName||this.auth.academyContextValue?.name||'Academy';}
  get academyLogo(){return this.auth.businessBrandingValue?.logoUrl;}
  replaceQr(){this.feedback.confirm({id:`replace-student-qr-${this.selected?.id}`,title:'Replace attendance credential?',message:'The previous QR will be revoked. Attendance history is retained.',confirmText:'Replace credential',variant:'destructive'}).subscribe(confirmed=>{if(confirmed)this.issueQr();});}
  printCard(){document.body.classList.add('attendance-print');try{window.print();}finally{document.body.classList.remove('attendance-print');}}
  downloadCard(){if(!this.selected||!this.qrImage)return;const student=this.selected,canvas=document.createElement('canvas');canvas.width=720;canvas.height=1000;const c=canvas.getContext('2d');if(!c)return;const qr=new Image();qr.onload=()=>{c.fillStyle='#FFFFFF';c.fillRect(0,0,720,1000);c.fillStyle='#064E3B';c.fillRect(0,0,720,190);c.fillStyle='#FFFFFF';c.font='bold 30px sans-serif';c.fillText(this.academyName.slice(0,36),40,75);c.font='22px sans-serif';c.fillText('STUDENT IDENTITY',40,130);const logo=document.querySelector('.digital-id header img') as HTMLImageElement|null;if(logo?.complete&&logo.naturalWidth)c.drawImage(logo,620,45,60,60);c.fillStyle='#202D38';c.font='bold 32px sans-serif';c.fillText((student.firstName+' '+student.lastName).slice(0,32),40,270);c.font='24px sans-serif';c.fillText(student.studentCode,40,320);c.fillStyle='#E2F5EC';c.beginPath();c.arc(630,275,38,0,2*Math.PI);c.fill();c.fillStyle='#047857';c.font='bold 24px sans-serif';c.fillText((student.firstName[0]||'')+(student.lastName[0]||''),610,283);c.fillStyle='#202D38';c.font='20px sans-serif';const names=student.sportIds.map(id=>this.sportName(id));names.forEach((n,i)=>c.fillText(n.slice(0,45),40,365+i*26));c.drawImage(qr,180,460,360,360);c.fillStyle='#526473';c.font='20px sans-serif';c.fillText('Secure attendance · Keep this card private',100,890);c.fillText('Powered by ArenaOps',250,950);const a=document.createElement('a');a.download=student.studentCode+'-student-id.png';a.href=canvas.toDataURL('image/png');a.click();};qr.src=this.qrImage;}
  upcoming:any[]=[];
  private withCallingCode(phone:string,apply:boolean){const value=phone.trim();return value&&apply&&this.callingCode&&!value.startsWith('+')?this.callingCode+' '+value:value;}
  private loadUpcoming(studentId:number){if(!this.enrollments.length)return;const start=new Date();const dates=Array.from({length:7},(_,i)=>{const d=new Date(start);d.setDate(d.getDate()+i);return d.toLocaleDateString('en-CA');});forkJoin(dates.map(date=>this.http.get<any[]>('/api/academy/training-sessions',{params:{date}}).pipe(catchError(()=>of([]))))).subscribe(days=>{if(this.selected?.id!==studentId)return;const candidates=days.flat().filter(s=>['SCHEDULED','RUNNING'].includes(s.status)&&this.enrollments.some(e=>e.batchId===s.batchId&&e.status!=='CANCELLED'&&e.startDate<=s.date&&(!e.endDate||e.endDate>=s.date))).sort((a,b)=>(a.date+a.startTime).localeCompare(b.date+b.startTime)).slice(0,8);if(!candidates.length)return;forkJoin(candidates.map(s=>this.http.get<any[]>(`/api/academy/training-sessions/${s.id}/students`).pipe(catchError(()=>of([]))))).subscribe(rosters=>{if(this.selected?.id===studentId)this.upcoming=candidates.filter((_,i)=>rosters[i].some(r=>r.studentId===studentId)).slice(0,4);});});}
  private emptyForm() {
    return { firstName: '', lastName: '', dateOfBirth: '', gender: '', email: '', phone: '', guardianName: '', guardianPhone: '', guardianEmail: '', address: '', emergencyContact: '', notes: '', status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE' };
  }
}