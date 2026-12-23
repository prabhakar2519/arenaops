import {BusinessMoneyPipe} from '../../finance/finance.service';
import {afterNextRender,Component,ElementRef,EventEmitter,HostListener,Injector,Input,OnDestroy,OnInit,Output,ViewChild,inject} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {Subject,Subscription,catchError,map,of,switchMap,timer} from 'rxjs';
import {ArenaFormsModule} from '../../ui/standard/form-standard.module';
import {NavigationIconComponent} from '../../ui/navigation-icon.component';
import {AcademySport,TrainingBatch} from '../training.service';
import {apiError} from '../../api-error';
import {MembershipAssignment,MembershipPlan,MembershipQuote,MembershipStudent,TrainingMembershipsService} from './training-memberships.service';

@Component({selector:'ao-membership-enrollment',standalone:true,imports:[BusinessMoneyPipe,CommonModule,FormsModule,ArenaFormsModule,NavigationIconComponent],templateUrl:'./membership-enrollment.component.html',styleUrl:'./membership-enrollment.component.scss'})
export class MembershipEnrollmentComponent implements OnInit,OnDestroy {
 @Input({required:true}) assignment!:MembershipAssignment;
 @Input() plans:MembershipPlan[]=[];@Input() sports:AcademySport[]=[];@Input() batches:TrainingBatch[]=[];
 @Input() initialStudents:MembershipStudent[]=[];@Input() renewal=false;@Input() busy=false;@Input() error='';
 @Output() cancel=new EventEmitter<void>();@Output() prepare=new EventEmitter<MembershipAssignment>();
 @ViewChild('panel') set panel(value:ElementRef<HTMLDialogElement>|undefined){if(value&&!value.nativeElement.open)value.nativeElement.showModal();}
 @ViewChild('enrollmentForm') form?:ElementRef<HTMLFormElement>;
 readonly steps=['Student & Plan','Eligibility & Validity','Pricing & Charges','Payment & Activation'];
 step=0;visited=0;studentSearch='';planSearch='';students:MembershipStudent[]=[];student:MembershipStudent|null=null;
 studentLoading=false;studentError='';totalStudents=0;quote:MembershipQuote|null=null;quoteLoading=false;quoteError='';validation='';
 summaryOpen=window.matchMedia('(min-width:901px)').matches;
 private injector=inject(Injector);private api=inject(TrainingMembershipsService);private searchEvents=new Subject<void>();private quoteEvents=new Subject<void>();private subscriptions=new Subscription();private quoteFor='';
 ngOnInit():void{
  this.student=this.initialStudents.find(s=>s.id===this.assignment.studentId)||null;
  this.subscriptions.add(this.searchEvents.pipe(switchMap(()=>timer(250).pipe(switchMap(()=>this.renewal?of(null):this.api.students(this.studentSearch,this.plan?.sportId).pipe(catchError(e=>{this.studentError=apiError(e).description;return of(null);})))))).subscribe(r=>{this.studentLoading=false;if(r){this.students=r.content;this.totalStudents=r.totalElements??r.content.length;}}));
  this.subscriptions.add(this.quoteEvents.pipe(switchMap(()=>{
   if(!this.assignment.studentId||!this.plan||!this.validDate())return of(null);
   if(this.student?.sportIds&&!this.student.sportIds.includes(this.plan.sportId)){this.quoteError='This student is not registered for '+this.sport(this.plan.sportId)+'. Choose a registered student or update their sports in Students & Members.';return of(null);}
   const key=this.selectionKey();this.quoteLoading=true;
   return this.api.quote({...this.assignment,planVersion:this.plan.version}).pipe(map(quote=>({quote,key})),catchError(e=>{this.quoteError=apiError(e).description;return of(null);}));
  })).subscribe(result=>{this.quoteLoading=false;if(result&&result.key===this.selectionKey()){this.quote=result.quote;this.quoteFor=result.key;this.assignment.planVersion=result.quote.planVersion;}}));
  this.searchStudents();this.refreshQuote();
 }
 ngOnDestroy():void{this.subscriptions.unsubscribe();}
 @HostListener('window:resize') resize():void{this.summaryOpen=window.matchMedia('(min-width:901px)').matches;}
 get plan():MembershipPlan|undefined{return this.plans.find(p=>p.id===this.assignment.planId);}
 get filteredPlans():MembershipPlan[]{return this.plans.filter(p=>(p.name+' '+this.sport(p.sportId)).toLowerCase().includes(this.planSearch.toLowerCase()));}
 get currentQuote():MembershipQuote|null{return this.quoteFor===this.selectionKey()?this.quote:null;}
 get studentsContainSelection():boolean{return this.students.some(s=>s.id===this.assignment.studentId);}
 get selectedBatches():TrainingBatch[]{return this.batches.filter(b=>this.plan?.eligibleBatchIds?.includes(b.id));}
 sport(id:number):string{return this.sports.find(s=>s.id===id)?.name||'Training';}
 name(student:MembershipStudent):string{return [student.firstName,student.lastName].filter(Boolean).join(' ');}
 initials(student:MembershipStudent):string{return [student.firstName?.[0],student.lastName?.[0]].filter(Boolean).join('').toUpperCase();}
 validity(plan:MembershipPlan):string{return plan.planKind==='SESSION'?`${plan.sessionCredits} credits · ${plan.validityDays} days`:plan.durationMonths?`${plan.durationMonths} calendar month${plan.durationMonths===1?'':'s'}`:`${plan.validityDays} fixed days`;}
 eligibility(plan:MembershipPlan):string{return plan.eligibilityScope==='LEVEL'?`Training level: ${plan.trainingLevel}`:plan.eligibilityScope==='BATCH'?`${plan.eligibleBatchIds.length} selected batches`:`All eligible ${this.sport(plan.sportId)} batches`;}
 searchStudents():void{if(this.renewal)return;this.studentError='';this.studentLoading=true;this.students=[];this.searchEvents.next();}
 selectStudent(student:MembershipStudent):void{if(this.busy||this.renewal)return;this.student=student;this.assignment.studentId=student.id;this.validation='';this.refreshQuote();}
 selectPlan(plan:MembershipPlan):void{if(this.busy)return;const oldSport=this.plan?.sportId;this.assignment.planId=plan.id||0;
  if(!this.renewal&&oldSport&&oldSport!==plan.sportId){this.student=null;this.assignment.studentId=0;}
  this.validation='';this.searchStudents();this.refreshQuote();
 }
 dateChanged():void{this.refreshQuote();}
 refreshQuote():void{this.quote=null;this.quoteFor='';this.quoteError='';this.quoteLoading=false;delete this.assignment.planVersion;this.quoteEvents.next();}
 private selectionKey():string{return [this.assignment.studentId,this.assignment.planId,this.assignment.startsOn,this.plan?.version].join('|');}
 private validDate():boolean{const value=this.assignment.startsOn;if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const [year,month,day]=value.split('-').map(Number);const date=new Date(year,month-1,day);return date.getFullYear()===year&&date.getMonth()===month-1&&date.getDate()===day;}
 private move(index:number):void{this.step=index;this.validation='';afterNextRender(()=>{const form=this.form?.nativeElement;const body=form?.querySelector<HTMLElement>('.ao-modal-body');if(body)body.scrollTop=0;form?.querySelector<HTMLElement>('section h3')?.focus({preventScroll:true});},{injector:this.injector});}
 go(index:number):void{if(this.busy||index<0||index>3)return;if(index<=this.step){this.move(index);return;}if(index>this.step+1&&index>this.visited)return;if(!this.canContinue())return;if(index>1&&!this.currentQuote){this.validation='Confirm eligibility and pricing before opening the final steps.';return;}this.move(index);this.visited=Math.max(this.visited,index);}
 private canContinue():boolean{
  if(!this.assignment.studentId||!this.plan||!this.student){this.validation='Select a student and an active membership plan.';return false;}
  if(this.step===1&&!this.form?.nativeElement.reportValidity())return false;
  if(this.step>=1&&!this.currentQuote){this.validation=this.quoteLoading?'Checking eligibility and pricing…':'Resolve the eligibility or pricing issue before continuing.';return false;}
  return true;
 }
 submit():void{if(this.busy)return;if(this.step<3){this.go(this.step+1);return;}if(!this.canContinue()||!this.currentQuote)return;this.prepare.emit({...this.assignment,planVersion:this.currentQuote.planVersion});}
 close():void{if(!this.busy)this.cancel.emit();}
}
