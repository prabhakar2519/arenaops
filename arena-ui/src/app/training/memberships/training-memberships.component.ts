import {ActionEntryComponent} from '../../actions/action-entry.component';
import {BusinessMoneyPipe} from '../../finance/finance.service';
import {StudentMembershipDirectoryComponent} from './student-membership-directory.component';
import {MembershipPaymentComponent} from './membership-payment.component';
import {MembershipEnrollmentComponent} from './membership-enrollment.component';
import {MembershipPlanWizardComponent} from './membership-plan-wizard.component';
import {Component,OnInit,inject} from '@angular/core';
import {CommonModule} from '@angular/common';import {FormsModule} from '@angular/forms';import {ActivatedRoute,Router,RouterLink} from '@angular/router';import {forkJoin,Observable} from 'rxjs';
import {ArenaFormsModule} from '../../ui/standard/form-standard.module';import {DrawerComponent,StatusComponent} from '../../ui/shared';
import {NavigationIconComponent} from '../../ui/navigation-icon.component';
import {TrainingService,AcademySport,TrainingBatch} from '../training.service';import {billingRequestId} from '../../billing/billing.service';import {apiError} from '../../api-error';
import {MembershipPlan,MembershipRow,MembershipWorkspace,MembershipStudent,MembershipAssignment,MembershipHistory,TrainingMembershipsService} from './training-memberships.service';
@Component({selector:'ao-training-memberships',standalone:true,imports:[ActionEntryComponent,BusinessMoneyPipe,StudentMembershipDirectoryComponent,MembershipPaymentComponent,MembershipEnrollmentComponent,MembershipPlanWizardComponent,CommonModule,FormsModule,RouterLink,ArenaFormsModule,DrawerComponent,StatusComponent,NavigationIconComponent],templateUrl:'./training-memberships.component.html',styleUrl:'./training-memberships.component.scss'})
export class TrainingMembershipsComponent implements OnInit {
 private route=inject(ActivatedRoute);private router=inject(Router);linkedStudentId=0;linkedRenewalCategory='';private api=inject(TrainingMembershipsService);private training=inject(TrainingService);
 workspace:MembershipWorkspace|null=null;plans:MembershipPlan[]=[];sports:AcademySport[]=[];batches:TrainingBatch[]=[];
 tab='Membership Plans';tabs=['Membership Plans','Student Memberships','Renewals'];search='';sportId=0;filter='';typeFilter='';planFilterId=0;loading=false;busy=false;error='';message='';
 drawer:''|'plan'|'assignment'|'payment'|'history'|'activation'='';revision=0;plan:MembershipPlan=this.emptyPlan();selected:MembershipRow|null=null;history:MembershipHistory|null=null;
 assignment:MembershipAssignment={studentId:0,planId:0,startsOn:''};assignmentKey='';renewal=false;students:MembershipStudent[]=[];
 paymentAmount:number|null=null;paymentMethod='CASH';private paymentKeys=new Map<number,{key:string;amount:number;method:string}>();reason='';
 ngOnInit(){const q=this.route.snapshot.queryParamMap;const student=Number(q.get('studentId'));if(Number.isSafeInteger(student)&&student>0)this.linkedStudentId=student;const tab=q.get('tab');this.tab=tab==='renewals'?'Renewals':tab==='memberships'||this.linkedStudentId?'Student Memberships':'Membership Plans';const category=q.get('renewalCategory')||'';if(['UPCOMING','EXPIRED','AWAITING_PAYMENT','RENEWED','DISCONTINUED'].includes(category))this.linkedRenewalCategory=category;this.load();forkJoin({sports:this.training.all<AcademySport>('sports'),batches:this.training.all<TrainingBatch>('batches')}).subscribe({next:r=>{this.sports=r.sports.filter(s=>s.active&&s.training);this.batches=r.batches.filter(b=>b.status==='ACTIVE');},error:e=>this.fail(e)});}
 clearStudentScope(){this.linkedStudentId=0;void this.router.navigate([],{relativeTo:this.route,queryParams:{studentId:null},queryParamsHandling:'merge',replaceUrl:true});}
 emptyPlan():MembershipPlan{return {sportId:0,name:'',price:0,validityDays:30,sessionsPerWeek:null,sessionMinutes:null,description:'',active:true,planKind:'DURATION',durationMonths:1,sessionCredits:8,billingMode:'ROLLING',eligibilityScope:'SPORT',trainingLevel:null,eligibleBatchIds:[],admissionFee:0,activationPercent:100,deductionMode:'CONFIRMED_PARTICIPATION'};}
 load(){this.loading=true;forkJoin({workspace:this.api.workspace(),plans:this.api.plans()}).subscribe({next:r=>{this.workspace=r.workspace;this.plans=r.plans;this.loading=false;},error:e=>this.fail(e)});}
 today(){return this.workspace?.today||new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
 sport(id:number){return this.sports.find(s=>s.id===id)?.name||'Training';}
 label(value:string|null|undefined){const labels:Record<string,string>={VALID:'Within validity',NOT_STARTED:'Not started',PENDING_PAYMENT:'Awaiting activation payment',ACTIVE:'Active',EXPIRED:'Expired',PAID:'Paid',PARTIAL:'Partially paid',UNPAID:'Unpaid',DURATION:'Duration',SESSION:'Session credits',ROLLING:'Rolling billing',CALENDAR:'Calendar billing',SPORT:'Any eligible batch in this sport',LEVEL:'Selected training level',BATCH:'Selected batches',CANCELLED:'Cancelled'};return labels[value||'']||value?.replaceAll('_',' ').toLowerCase()||'Not recorded';}
 duration(p:MembershipPlan){return p.planKind==='SESSION'?`${p.sessionCredits} sessions · ${p.validityDays} days`:p.durationMonths?`${p.durationMonths} month${p.durationMonths===1?'':'s'}`:`${p.validityDays} days`;}
 get filteredPlans(){return this.plans.filter(p=>(!this.typeFilter||(p.planKind||'DURATION')===this.typeFilter)&&(!this.sportId||p.sportId===+this.sportId)&&(!this.filter||(this.filter==='ACTIVE')===p.active)&&(p.name+' '+this.sport(p.sportId)).toLowerCase().includes(this.search.toLowerCase()));}
 get rows(){return (this.workspace?.memberships||[]).filter(row=>{const m=row.membership;return (!this.planFilterId||m.trainingPlanId===this.planFilterId)&&(!this.typeFilter||(m.trainingPlanKind||'DURATION')===this.typeFilter)&&(!this.sportId||m.sportId===+this.sportId)&&(!this.filter||(this.filter==='EXPIRED'?row.validityStatus==='EXPIRED':m.status===this.filter))&&(m.customerName+' '+m.planName+' '+(row.studentCode||'')).toLowerCase().includes(this.search.toLowerCase())&&(this.tab!=='Renewals'||this.isDue(row));});}
 isDue(row:MembershipRow){const today=this.today();const due=new Date(today+'T12:00:00');due.setDate(due.getDate()+14);return row.membership.endsOn<=due.toLocaleDateString('sv-SE')&&row.membership.status!=='CANCELLED';}
 get outstanding(){if(this.workspace?.summary)return this.workspace.summary.outstanding;return (this.workspace?.memberships||[]).reduce((sum,row)=>sum+Number(row.outstanding),0);}
 get pending(){if(this.workspace?.summary)return this.workspace.summary.pending;return (this.workspace?.memberships||[]).filter(row=>row.membership.status==='PENDING_PAYMENT').length;}
 get eligiblePlans(){return this.plans.filter(p=>p.active&&(!this.renewal||p.sportId===this.selected?.membership.sportId));}
 get planBatches(){return this.batches.filter(b=>b.sportId===+this.plan.sportId);}
 changeTab(tab:string){this.tab=tab;this.search='';this.filter='';this.typeFilter='';this.planFilterId=0;}
 editPlan(plan?:MembershipPlan){if(!this.workspace?.canManage)return;this.plan=plan?{...this.emptyPlan(),...plan,durationMonths:plan.durationMonths,billingMode:plan.billingMode||'ROLLING',eligibilityScope:plan.eligibilityScope||'SPORT',admissionFee:plan.admissionFee??0,activationPercent:plan.activationPercent??100,deductionMode:plan.deductionMode||'CONFIRMED_PARTICIPATION',eligibleBatchIds:[...(plan.eligibleBatchIds||[])]}:this.emptyPlan();this.error='';this.drawer='plan';}
 typeName(p:MembershipPlan):string{return p.planKind==='SESSION'?'Sessions':'Duration';}
 typeIcon(p:MembershipPlan):string{return p.planKind==='SESSION'?'activity':'bookings';}
 tabIcon(tab:string):string{return tab==='Membership Plans'?'wallet':tab==='Student Memberships'?'people':'refresh';}
 validity(p:MembershipPlan):string{return p.planKind!=='SESSION'&&p.durationMonths?`${p.durationMonths} calendar month${p.durationMonths===1?'':'s'}`:`${p.validityDays} days`;}
 priceTerm(p:MembershipPlan):string{return p.planKind==='SESSION'?`${p.sessionCredits}-session pack`:p.durationMonths===1?'per month':p.durationMonths?`per ${p.durationMonths} months`:`per ${p.validityDays} days`;}
 studentCount(p:MembershipPlan):number{if(this.workspace?.summary?.planStudents)return this.workspace.summary.planStudents[String(p.id)]||0;return new Set((this.workspace?.memberships||[]).filter(r=>r.membership.trainingPlanId===p.id).map(r=>r.membership.studentId)).size;}
 assignPlan(p:MembershipPlan):void{this.openAssignment();this.assignment.planId=p.id||0;}
 showPlanMembers(p:MembershipPlan):void{this.changeTab('Student Memberships');this.sportId=0;this.planFilterId=p.id||0;}
 get planFilterName():string{return this.plans.find(p=>p.id===this.planFilterId)?.name||'Selected plan';}
 toggleBatch(id:number){this.plan.eligibleBatchIds=this.plan.eligibleBatchIds.includes(id)?this.plan.eligibleBatchIds.filter(v=>v!==id):[...this.plan.eligibleBatchIds,id];}
 savePlan(draft:MembershipPlan=this.plan){if(!this.workspace?.canManage||!draft.sportId)return;const plan={...draft};if(plan.planKind==='SESSION'){plan.durationMonths=null;plan.billingMode='ROLLING';}else plan.sessionCredits=null;this.run(this.api.savePlan(plan),'Membership plan saved. Existing memberships keep their prices and eligibility.');}
 openAssignment(row?:MembershipRow){this.selected=row||null;this.renewal=!!row;this.error='';this.students=[];this.assignmentKey=billingRequestId();let start=this.today();if(row){const end=new Date(row.membership.endsOn+'T12:00:00');end.setDate(end.getDate()+1);const next=end.toLocaleDateString('sv-SE');if(next>start)start=next;this.students=[{id:row.membership.studentId,firstName:row.membership.customerName,lastName:'',studentCode:row.studentCode||''}];}this.assignment={studentId:row?.membership.studentId||0,planId:row?.membership.trainingPlanId||0,startsOn:start,...(row?{renewalOf:row.membership.id}:{})};this.drawer='assignment';}
 prepareAssignment(draft:MembershipAssignment):void{this.assignment=draft;this.run(this.api.assign(draft,this.assignmentKey,this.renewal),'Membership prepared. Qualifying payment activates it; batch assignments and attendance are unchanged.');}
 get paymentRetry(){return this.selected?this.paymentKeys.get(this.selected.membership.id)||null:null;}
 openPayment(row:MembershipRow){this.selected=row;this.paymentAmount=Number(row.outstanding);this.paymentMethod='CASH';this.error='';this.drawer='payment';}
 pay(draft:{amount:number;method:string}){const row=this.selected;if(!row||this.busy||draft.amount<=0||draft.amount>row.outstanding)return;let pending=this.paymentKeys.get(row.membership.id);if(!pending){pending={key:billingRequestId(),...draft};this.paymentKeys.set(row.membership.id,pending);}this.run(this.api.pay(row.membership.id,pending.amount,pending.method,pending.key),'Payment recorded against the existing membership invoice.',()=>this.paymentKeys.delete(row.membership.id));}
 activationThreshold(row:MembershipRow){return row.membership.trainingActivationPercent==null?null:Math.ceil(row.membership.price*row.membership.trainingActivationPercent)/100;}
 showHistory(row:MembershipRow){this.selected=row;this.history=null;this.error='';this.drawer='history';this.api.history(row.membership.id).subscribe({next:r=>this.history=r,error:e=>this.fail(e)});}
 openActivation(row:MembershipRow){this.selected=row;this.reason='';this.error='';this.drawer='activation';}
 activate(){if(this.selected&&this.reason.trim())this.run(this.api.activate(this.selected.membership.id,this.selected.membership.version,this.reason.trim()),'Activation exception recorded. Outstanding fees and participation reviews are unchanged.');}
 close(){if(!this.busy){this.drawer='';this.error='';}}
 private run(request:Observable<unknown>,message:string,done?:()=>void){if(this.busy)return;this.busy=true;this.error='';this.message='';request.subscribe({next:()=>{done?.();this.busy=false;this.revision++;this.drawer='';this.message=message;this.load();},error:e=>this.fail(e)});}
 private fail(error:unknown){this.busy=false;this.loading=false;this.error=apiError(error).description;}
}
