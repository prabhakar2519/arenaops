import {BusinessCurrencySymbolPipe,BusinessMoneyPipe} from '../../finance/finance.service';
import {Component,ElementRef,EventEmitter,HostListener,Input,OnInit,Output,ViewChild,inject} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {ArenaFormsModule} from '../../ui/standard/form-standard.module';
import {NavigationIconComponent} from '../../ui/navigation-icon.component';
import {AcademySport,TrainingBatch,TrainingService} from '../training.service';
import {MembershipPlan,TrainingMembershipsService,MembershipPolicies} from './training-memberships.service';

/** A single draft and save boundary for both new and existing plan templates. */
@Component({selector:'ao-membership-plan-wizard',standalone:true,imports:[BusinessCurrencySymbolPipe,BusinessMoneyPipe,CommonModule,FormsModule,ArenaFormsModule,NavigationIconComponent],templateUrl:'./membership-plan-wizard.component.html',styleUrl:'./membership-plan-wizard.component.scss'})
export class MembershipPlanWizardComponent implements OnInit {
 @Input({required:true}) plan!:MembershipPlan;
 @Input() sports:AcademySport[]=[];@Input() batches:TrainingBatch[]=[];
 @Input() busy=false;@Input() error='';@Input() assignedStudents=0;
 @Output() cancel=new EventEmitter<void>();@Output() save=new EventEmitter<MembershipPlan>();
 @ViewChild('panel') set panel(value:ElementRef<HTMLDialogElement>|undefined){if(value&&!value.nativeElement.open)value.nativeElement.showModal();}
 @ViewChild('planFormElement') form?:ElementRef<HTMLFormElement>;
 private api=inject(TrainingMembershipsService);private training=inject(TrainingService);
 desktopPreview=window.matchMedia('(min-width: 901px)').matches;
 mode:'QUICK'|'ADVANCED'='QUICK';step=0;visited=0;validation='';batchSearch='';unit:'MONTHS'|'DAYS'='MONTHS';
 policies:MembershipPolicies|null=null;policyError='';schedules:Record<number,string>={};
 ngOnInit(){this.unit=this.plan.durationMonths?'MONTHS':'DAYS';this.api.policies().subscribe({next:p=>this.policies=p,error:()=>this.policyError='Academy policies could not be loaded. Existing academy policies remain in force.'});}
 @HostListener('window:resize') resizePreview():void{this.desktopPreview=window.matchMedia('(min-width: 901px)').matches;}
 get steps():string[]{return this.mode==='QUICK'?['Plan & Pricing','Training Access','Review & Save']:['Plan & Pricing','Training Access','Membership Policies','Review & Save'];}
 get review():boolean{return this.step===this.steps.length-1;}
 get sportName():string{return this.sports.find(s=>s.id===this.plan.sportId)?.name||'Choose a sport';}
 get sportBatches():TrainingBatch[]{return this.batches.filter(b=>b.sportId===this.plan.sportId);}
 get levels():string[]{return [...new Set(this.sportBatches.map(b=>b.level).filter((l):l is string=>!!l))].sort();}
 get filteredBatches():TrainingBatch[]{const q=this.batchSearch.toLowerCase();return this.sportBatches.filter(b=>(b.name+' '+b.code+' '+(b.level||'')).toLowerCase().includes(q));}
 get validity():string{return this.plan.planKind==='SESSION'||this.unit==='DAYS'?`${this.plan.validityDays||0} fixed days`:`${this.plan.durationMonths||0} calendar month${this.plan.durationMonths===1?'':'s'}`;}
 get eligibility():string{return this.plan.eligibilityScope==='LEVEL'?this.plan.trainingLevel||'Select a level':this.plan.eligibilityScope==='BATCH'?`${this.plan.eligibleBatchIds.length} selected batches`:'All eligible batches in '+this.sportName;}
 get activation():string{return this.plan.activationPercent===100?'Full payment required':this.plan.activationPercent===0?'Activation with outstanding fees':`${this.plan.activationPercent}% payment required`;}
 get entitlements():string{return [this.plan.sessionsPerWeek?`Up to ${this.plan.sessionsPerWeek} training days / week`:'',this.plan.sessionMinutes?`Batch sessions must be ${this.plan.sessionMinutes} minutes`:''].filter(Boolean).join(' · ')||'Follow the assigned batch schedule';}
 setMode(mode:'QUICK'|'ADVANCED'):void{const wasReview=this.review;this.mode=mode;if(wasReview)this.step=this.steps.length-1;else this.step=Math.min(this.step,this.steps.length-2);this.visited=Math.max(this.visited,this.step);}
 changed():void{this.form?.nativeElement.dispatchEvent(new Event('input',{bubbles:true}));}
 typeChanged():void{if(this.plan.planKind==='SESSION')this.plan.billingMode='ROLLING';this.changed();}
 sportChanged():void{this.plan.eligibleBatchIds=[];this.plan.trainingLevel=null;}
 preset(months:number):void{this.unit='MONTHS';this.plan.durationMonths=months;this.changed();}
 unitChanged():void{if(this.unit==='DAYS')this.plan.billingMode='ROLLING';}
 toggleBatch(batch:TrainingBatch):void{this.plan.eligibleBatchIds=this.plan.eligibleBatchIds.includes(batch.id)?this.plan.eligibleBatchIds.filter(id=>id!==batch.id):[...this.plan.eligibleBatchIds,batch.id];if(!(batch.id in this.schedules))this.training.detail(batch.id).subscribe({next:d=>{this.schedules[batch.id]=(d.schedules||[]).map(s=>`${['','Mon','Tue','Wed','Thu','Fri','Sat','Sun'][s.dayOfWeek]} ${s.startTime.slice(0,5)}–${s.endTime.slice(0,5)}`).join(' · ')||'Schedule not configured';},error:()=>this.schedules[batch.id]='Schedule unavailable'});}
 toggleLimit(kind:'weekly'|'minutes',enabled:boolean):void{if(kind==='weekly')this.plan.sessionsPerWeek=enabled?1:null;else this.plan.sessionMinutes=enabled?60:null;}
 go(index:number):void{if(this.busy)return;if(index<=this.step){this.step=index;this.validation='';return;}if(index>this.step+1&&index>this.visited)return;if(this.checkCurrent()){this.step=index;this.visited=Math.max(this.visited,index);this.validation='';}}
 next():void{if(this.busy)return;if(this.checkCurrent()){this.step++;this.visited=Math.max(this.visited,this.step);this.validation='';}}
 private checkCurrent():boolean{if(!this.form?.nativeElement.reportValidity())return false;if(this.step===0&&!this.plan.sportId){this.validation='Choose a training sport.';return false;}if(this.step===1&&this.plan.eligibilityScope==='BATCH'&&!this.plan.eligibleBatchIds.length){this.validation='Select at least one eligible batch.';return false;}return true;}
 submit():void{if(this.busy)return;if(!this.review){this.next();return;}const p=this.plan;
  if(!p.name.trim()||!p.sportId||!Number.isFinite(p.price)||p.price<0){this.step=0;this.validation='Complete the plan name, sport and valid price.';return;}
  if((p.eligibilityScope==='BATCH'&&!p.eligibleBatchIds.length)||(p.eligibilityScope==='LEVEL'&&!p.trainingLevel)){this.step=1;this.validation='Complete the training eligibility selection.';return;}
  const bounded=(value:number|null,min:number,max:number,integer=false):boolean=>value!==null&&Number.isFinite(value)&&value>=min&&value<=max&&(!integer||Number.isInteger(value));
  const session=p.planKind==='SESSION';
  if(!bounded(p.price,0,9999999999.99)||!bounded(p.validityDays,1,3660,true)||(!session&&this.unit==='MONTHS'&&!bounded(p.durationMonths,1,36,true))||(session&&!bounded(p.sessionCredits,1,1000,true))){this.step=0;this.validation='Enter valid pricing, duration and session credits.';return;}
  if((p.sessionsPerWeek!==null&&!bounded(p.sessionsPerWeek,1,7,true))||(p.sessionMinutes!==null&&!bounded(p.sessionMinutes,5,480,true))){this.step=1;this.validation='Check the optional training entitlement limits.';return;}
  if(!bounded(p.admissionFee,0,9999999999.99)||!bounded(p.activationPercent,0,100)){this.mode='ADVANCED';this.step=2;this.validation='Enter a valid admission fee and activation percentage (0–100).';return;}
  this.save.emit({...p,name:p.name.trim(),planKind:session?'SESSION':'DURATION',validityUnit:session?'DAYS':this.unit,durationMonths:!session&&this.unit==='MONTHS'?p.durationMonths:null,sessionCredits:session?p.sessionCredits:null,billingMode:session||this.unit==='DAYS'?'ROLLING':p.billingMode,trainingLevel:p.eligibilityScope==='LEVEL'?p.trainingLevel:null,eligibleBatchIds:p.eligibilityScope==='BATCH'?[...p.eligibleBatchIds]:[]});
 }
 close():void{if(!this.busy)this.cancel.emit();}
}
