import {AuthService} from '../services/auth';
import {tap} from 'rxjs';
import {inject, Injectable, Pipe, PipeTransform} from '@angular/core';
import {HttpClient, HttpParams} from '@angular/common/http';
export interface FinanceRecipient {kind:"CUSTOMER"|"STUDENT";id:number;name:string;reference:string;}
export interface FinanceAdjustment {id:number;chargeId:number;paymentId:number|null;kind:string;amount:number;reason:string;state:string;requestedBy:number;approvedBy:number|null;requestedAt:string;version:number;}
export interface FinanceSport {id:number;name:string;training:boolean;sessions:boolean;}
export interface FinanceContext {currency:string|null;legacyCurrencyConfirmed:boolean;version:number;businessDayCutoff:string;closingMode:string;blindCount:boolean;timezone:string;businessDate:string;owner:boolean;userId?:number;canCollect:boolean;sports:FinanceSport[];}
export interface Obligation {kind:'CHARGE'|'SESSION'|'MEMBERSHIP';id:number;studentId:number|null;customerId:number|null;sportId:number|null;facilityId:number|null;recipient:string;description:string;originalAmount:number;effectiveAmount?:number;paid:number;outstanding:number;dueDate:string|null;issuedAt:string|null;source:string;currency:string;membershipId:number|null;sessionId:number|null;staff:string|null;invoiceReference?:string|null;}
export interface FinancePage {content:Obligation[];totalElements:number;page:number;size:number;}
export interface FinanceBalance {currency:string;charged:number;applied:number;outstanding:number;overdue:number;unknownDueDate:number;}
export interface FinanceMovement {currency:string;gross:number;refunds:number;net:number;}
export interface FinanceOverview {balances:FinanceBalance[];movements:FinanceMovement[];aging:{currency:string;bucket:string;outstanding:number}[];balanceAsOf:string;period:{from:string;to:string};}
export interface FinancePayment {id:number;amount:number;currency:string;method:string;recordedAt:string|null;recordedBy:string|null;externalReference:string|null;studentId:number|null;customerId:number|null;sessionId:number|null;reference:string|null;receiptDocumentId?:number|null;}
export interface FinanceDocument {id:number;kind:string;snapshot:string;actor:string|null;issuedAt:string;}
export interface InvoiceDraft {studentId:number|null;customerId:number|null;guestName:string|null;sportId:number|null;facilityId:number|null;dueDate:string;notes:string;lines:{description:string;quantity:number;unitAmount:number}[];}
export interface FinanceFilters {search:string;source:string;sportId:string;status:string;sort:string;page:number;size:number;studentId?:string;customerId?:string;}
@Injectable({providedIn:'root'})
export class BusinessCurrency {
 private http=inject(HttpClient);private auth=inject(AuthService);private identity='';private requested=false;private code:string|null=null;
 get key(){return JSON.stringify(this.auth.currentUserValue);}
 symbol(){const code=this.ensure();if(!code)return 'currency unverified';return new Intl.NumberFormat(code==='INR'?'en-IN':'en',{style:'currency',currency:code}).formatToParts(0).find(v=>v.type==='currency')?.value||code;}
 format(value:number){return new FinanceMoneyPipe().transform(value,this.ensure());}
 ensure(){const identity=this.key;if(identity!==this.identity){this.identity=identity;this.requested=false;this.code=null;}if(!this.requested&&this.auth.currentUserValue&&!this.auth.hasRole('ADMIN')){this.requested=true;this.http.get<{currency:string|null;legacyCurrencyConfirmed:boolean}>('/api/finance/currency').subscribe({next:r=>this.accept(r,identity),error:()=>undefined});}return this.code;}
 accept(context:{currency:string|null;legacyCurrencyConfirmed:boolean},identity=this.key){if(identity!==this.key)return;this.identity=identity;this.requested=true;this.code=context.legacyCurrencyConfirmed?context.currency:null;}
}
@Pipe({name:'businessCurrencySymbol',standalone:true,pure:false})
export class BusinessCurrencySymbolPipe implements PipeTransform {private currency=inject(BusinessCurrency);transform(_value:unknown){return this.currency.symbol();}}
@Pipe({name:'businessMoney',standalone:true,pure:false})
export class BusinessMoneyPipe implements PipeTransform {
 private currency=inject(BusinessCurrency);private formatter=new FinanceMoneyPipe();
 transform(value:number|string|null|undefined):string {const code=this.currency.ensure();return this.formatter.transform(value===null||value===undefined?null:Number(value),code);}
}
export function financeLineTotal(quantity:number,unitAmount:number):number {if(!Number.isFinite(quantity)||!Number.isFinite(unitAmount))return 0;const cents=(BigInt(Math.round(quantity*100))*BigInt(Math.round(unitAmount*100))+50n)/100n;return Number(cents)/100;}
@Injectable({providedIn:'root'})
export class FinanceService {
 private http=inject(HttpClient);private currency=inject(BusinessCurrency);private base='/api/finance';
 recipients(search:string){return this.http.get<FinanceRecipient[]>(this.base+'/recipients',{params:{search}});}
 collect(value:{obligations:{kind:string;id:number;allocation:number|null}[];tenders:{method:string;amount:number;reference:string}[];familyReference:string|null;confirmed:boolean;notes:string;credit?:{account:{kind:string;id:number};amount:number}|null},key:string){return this.http.post<FinanceDocument>(this.base+'/collections',value,{headers:{'Idempotency-Key':key}});}
 detail(row:Obligation){return this.http.get<{obligation:Obligation;payments:FinancePayment[];historicalReceiptNote:string}>(this.base+'/obligations/'+row.kind+'/'+row.id);}
 promise(value:{kind:string;sourceId:number;amount:number;promisedOn:string;notes:string;replaces:number|null},key:string){return this.http.post<FinanceDocument>(this.base+'/promises',value,{headers:{'Idempotency-Key':key}});}
 promises(page=0){return this.http.get<{promise:{id:number;amount:number;promisedOn:string;notes:string};source:Obligation;fulfilled:number;status:string;reminderStatus:string}[]>(this.base+'/promises',{params:{page}});}
 adjustments(){return this.http.get<FinanceAdjustment[]>(this.base+'/adjustments');}
 requestAdjustment(value:{chargeId:number;paymentId:number|null;kind:string;amount:number;reason:string},key:string){return this.http.post<FinanceDocument>(this.base+'/adjustments',value,{headers:{'Idempotency-Key':key}});}
 adjustmentDecision(id:number,value:{version:number;decision:string;reason:string},key:string){return this.http.post<FinanceDocument>(this.base+'/adjustments/'+id+'/decision',value,{headers:{'Idempotency-Key':key}});}
 executeAdjustment(id:number,value:{version:number;reference:string|null;confirmed:boolean},key:string){return this.http.post<FinanceDocument>(this.base+'/adjustments/'+id+'/execute',value,{headers:{'Idempotency-Key':key}});}
 cashPreview(draft:CashClosingDraft){return this.http.get<{currency:string;opening:number|null;blindCount:boolean;expectedExcludingOpening?:number;from:string;to:string;scope:string}>(this.base+'/cash/preview',{params:this.params({custody:draft.custody,date:draft.businessDate,from:draft.from||'',to:draft.to||''})});}
 closings(){return this.http.get<{closing:CashClosing;laterTransactions:number;requiresReview:boolean}[]>(this.base+'/cash/closings');}
 closeCash(value:CashClosingDraft,key:string){return this.http.post<FinanceDocument>(this.base+'/cash/closings',value,{headers:{'Idempotency-Key':key}});}
 reopenCash(row:CashClosing,reason:string,key:string){return this.http.post<FinanceDocument>(this.base+'/cash/closings/'+row.id+'/reopen',{version:row.version,reason},{headers:{'Idempotency-Key':key}});}
 cashMovements(){return this.http.get<CashMovement[]>(this.base+'/cash/movements');}
 cashMovement(value:{kind:string;amount:number;fromCustody:string|null;toCustody:string|null;receiverId:number|null;reason:string},key:string){return this.http.post<FinanceDocument>(this.base+'/cash/movements',value,{headers:{'Idempotency-Key':key}});}
 acknowledgeCash(row:CashMovement,accepted:boolean,reason:string,key:string){return this.http.post<FinanceDocument>(this.base+'/cash/movements/'+row.id+'/acknowledge',{version:row.version,accepted,reason},{headers:{'Idempotency-Key':key}});}
 reconciliations(){return this.http.get<ReconciliationRow[]>(this.base+'/reconciliation');}
 reconcile(value:ReconciliationDraft,key:string){return this.http.post<FinanceDocument>(this.base+'/reconciliation',value,{headers:{'Idempotency-Key':key}});}
 report(period:string,from:string,to:string){return this.http.get<FinanceReport>(this.base+'/reports',{params:this.params({period,from,to})});}
 export(value:Record<string,string|number|null>,key:string){return this.http.post<FinanceExport>(this.base+'/exports',value,{headers:{'Idempotency-Key':key}});}
 exportJob(id:number){return this.http.get<FinanceExport>(this.base+'/exports/'+id);}
 download(id:number){return this.http.get(this.base+'/exports/'+id+'/download',{responseType:'blob'});}
 families(){return this.http.get<{reference:string;label:string;members:number}[]>(this.base+'/families');}
 family(value:{label:string;customerIds:number[];studentIds:number[]},key:string){return this.http.post<FinanceDocument>(this.base+'/families',value,{headers:{'Idempotency-Key':key}});}
 creditBalance(account:{kind:string;id:number}){return this.http.get<{account:{kind:string;id:number};name:string;balances:{currency:string;available:number}[];funds:{paymentId:number;currency:string;available:number}[]}>(this.base+'/credits',{params:{kind:account.kind,id:account.id}});}
 advance(value:{account:{kind:string;id:number};tenders:{method:string;amount:number;reference:string}[];confirmed:boolean;reason:string},key:string){return this.http.post<FinanceDocument>(this.base+'/advances',value,{headers:{'Idempotency-Key':key}});}
 refundCredit(value:{fundingPaymentId:number;amount:number;reason:string;reference:string;confirmed:boolean},key:string){return this.http.post<FinanceDocument>(this.base+'/credits/refunds',value,{headers:{'Idempotency-Key':key}});}
 statement(value:{kind:string;id:number|null;familyReference:string|null;from:string;to:string},page=0){return this.http.get<FinanceStatement>(this.base+'/statements',{params:this.params({...value,id:value.id??undefined,familyReference:value.familyReference||'',page})});}
 issueStatement(value:{kind:string;id:number|null;familyReference:string|null;from:string;to:string},key:string){return this.http.post<FinanceDocument>(this.base+'/statements',value,{headers:{'Idempotency-Key':key}});}
 receipt(paymentId:number){return this.http.post<FinanceDocument>(this.base+'/payments/'+paymentId+'/receipt',{});}
 context(){const identity=this.currency.key;return this.http.get<FinanceContext>(this.base+'/context').pipe(tap(r=>this.currency.accept(r,identity)));}
 settings(value:Partial<FinanceContext>){return this.http.put<FinanceContext>(this.base+'/settings',value).pipe(tap(r=>this.currency.accept(r)));}
 overview(period:string,from:string,to:string){return this.http.get<FinanceOverview>(this.base+'/overview',{params:this.params({period,from,to})});}
 obligations(filters:FinanceFilters){return this.http.get<FinancePage>(this.base+'/obligations',{params:this.params({...filters})});}
 payments(period:string,from:string,to:string,page:number){return this.http.get<FinancePayment[]>(this.base+'/payments',{params:this.params({period,from,to,page})});}
 invoice(value:InvoiceDraft,key:string){return this.http.post<FinanceDocument>(this.base+'/invoices',value,{headers:{'Idempotency-Key':key}});}
 document(id:number){return this.http.get<FinanceDocument>(this.base+'/documents/'+id);}
 private params(value:Record<string,string|number|undefined>){let params=new HttpParams();for(const [k,v] of Object.entries(value))if(v!==undefined&&v!=='')params=params.set(k,v);return params;}
}
@Pipe({name:'financeMoney',standalone:true})
export class FinanceMoneyPipe implements PipeTransform {
 transform(value:number|null|undefined,currency:string|null|undefined):string {if(value===null||value===undefined||!Number.isFinite(value))return 'Unavailable';if(!currency||currency==='UNVERIFIED')return new Intl.NumberFormat('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}).format(value)+' · currency unverified';try{return new Intl.NumberFormat(currency==='INR'?'en-IN':'en',{style:'currency',currency}).format(value);}catch{return String(value)+' · invalid currency';}}
}
export interface CashClosingDraft {custody:string;businessDate:string;from:string|null;to:string|null;opening:number;counted:number|null;denominations:{value:number;count:number}[];explanation:string;replaces:number|null;}
export interface CashClosing {id:number;custody:string;currency:string;businessDate:string;opening:number;collections:number;refunds:number;inflow:number;outflow:number;expected:number;counted:number;discrepancy:number;explanation:string;state:string;version:number;}
export interface CashMovement {id:number;kind:string;amount:number;currency:string;fromCustody:string|null;toCustody:string|null;senderId:number;receiverId:number|null;state:string;reason:string;version:number;}
export interface ReconciliationRow {payment:FinancePayment;reconciliation:{id:number;version:number;provider:string;externalReference:string|null;externalAmount:number|null;difference:number|null;evidence:string;ownerSelfVerified:boolean}|null;status:string;}
export interface ReconciliationDraft {paymentId:number;version:number;provider:string;externalReference:string;externalAmount:number|null;evidence:string;confirmedEvidence:boolean;ownerSelfVerification:boolean;}
export interface FinanceReportRow {currency:string;label:string;gross:number;refunds:number;net:number;transactions:number;}
export interface FinanceReport extends FinanceOverview {day:FinanceReportRow[];method:FinanceReportRow[];source:FinanceReportRow[];sport:FinanceReportRow[];staff:FinanceReportRow[];upcoming:{currency:string;projectedDue:number;obligations:number}[];renewalProjection?:{estimatedValue:number;upcoming:number;unpriced:number};insights:string[];forecastBasis:string;definitions:Record<string,string>;}
export interface FinanceExport {id:number;state:'PENDING'|'RUNNING'|'COMPLETED'|'FAILED'|'EXPIRED';format:string;rows:number|null;fileName:string|null;message:string|null;}

export interface FinanceStatement {recipient:string;reference?:string;business:{name:string;phone:string|null;email:string|null;address:string|null};period:{from:string;to:string};balances:{currency:string;historicalComplete:boolean;openingReceivable:number|null;closingReceivable:number|null;currentOutstanding:number;openingPrepaid:number;closingPrepaid:number;periodMonetary:number;historyNote:string}[];events:{reference:string;at:string;currency:string;kind:string;description:string;receivableDelta:number;creditDelta:number;monetary:number;actor:string|null;sourceKind:string;sourceId:number;receiptId:number|null;runningReceivable:number|null;runningCredit:number}[];totalElements:number;page:number;size:number;generatedAt:string;}
