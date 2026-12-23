import {BusinessCurrencySymbolPipe,BusinessMoneyPipe} from '../../finance/finance.service';
import {Component,ElementRef,EventEmitter,Input,OnInit,Output,ViewChild} from '@angular/core';
import {CommonModule} from '@angular/common';import {FormsModule} from '@angular/forms';
import {ArenaFormsModule} from '../../ui/standard/form-standard.module';import {MembershipRow} from './training-memberships.service';
/** Reusable receipt form. The caller retains the existing ledger mutation and retry key. */
@Component({selector:'ao-membership-payment',standalone:true,imports:[BusinessCurrencySymbolPipe,BusinessMoneyPipe,CommonModule,FormsModule,ArenaFormsModule],templateUrl:'./membership-payment.component.html',styleUrl:'./membership-payment.component.scss'})
export class MembershipPaymentComponent implements OnInit {
 @Input({required:true}) row!:MembershipRow;@Input() today='';@Input() busy=false;@Input() error='';@Input() retry:{amount:number;method:string}|null=null;
 @Output() cancel=new EventEmitter<void>();@Output() record=new EventEmitter<{amount:number;method:string}>();
 @ViewChild('panel') set panel(value:ElementRef<HTMLDialogElement>|undefined){if(value&&!value.nativeElement.open)value.nativeElement.showModal();}
 amount:number|null=null;method='CASH';attempted=false;
 ngOnInit(){this.amount=this.retry?.amount??Number(this.row.outstanding);this.method=this.retry?.method||'CASH';this.attempted=!!this.retry;}
 get remaining(){return Math.max(0,this.row.outstanding-(this.amount||0));}
 get threshold(){const percent=this.row.membership.trainingActivationPercent;return percent==null?null:Math.ceil(this.row.membership.price*percent)/100;}
 get qualifies(){return this.threshold!==null&&this.row.paid+(this.amount||0)>=this.threshold;}
 submit(){if(this.busy||!this.amount||this.amount>this.row.outstanding||this.amount<=0)return;this.attempted=true;this.record.emit({amount:this.amount,method:this.method});}
 close(){if(!this.busy)this.cancel.emit();}
}
