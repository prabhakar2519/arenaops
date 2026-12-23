import {Injectable,inject} from '@angular/core';
import {HttpClient} from '@angular/common/http';
export interface OperationalSettings {upcomingMinutes:number;reminderMinutes:number;urgentMinutes:number;arrivalGraceMinutes:number;noShowMode:string;notifyStaff:boolean;lateArrivalMode:string;cancellationNoticeMinutes:number;refundBeforePercent:number;refundAfterPercent:number;noShowRefundPercent:number;reschedulingAllowed:boolean;advanceMode:string;advanceType:string;advanceValue:number;paymentHoldMinutes:number;partialSettlementAllowed:boolean;transfersAllowed:boolean;timingPolicy?:string;}
export const DEFAULT_OPERATIONS:OperationalSettings={upcomingMinutes:60,reminderMinutes:15,urgentMinutes:5,arrivalGraceMinutes:15,noShowMode:'MANUAL',notifyStaff:true,lateArrivalMode:'REMAINING',cancellationNoticeMinutes:1440,refundBeforePercent:0,refundAfterPercent:0,noShowRefundPercent:0,reschedulingAllowed:true,advanceMode:'NONE',advanceType:'PERCENT',advanceValue:0,paymentHoldMinutes:15,partialSettlementAllowed:true,transfersAllowed:true,timingPolicy:'FLEXIBLE'};
export interface Destination {facilityId:number;name:string;facilityType:string;surfaceType?:string;hourlyRate:number;price:number|null;expectedEnd:string|null;cutoff:string|null;}
export interface Availability {facilityId:number;requestedMinutes:number;maximumMinutes:number;reservationAt:string|null;shorter:Destination|null;alternatives:Destination[];}
export interface TransferOptions {version:number;currentFacility:number;currentRate:number;accumulatedCharges:number;destinations:Destination[];}
export interface OperationsContext {deadlines?:{sessionId:number;deadline:string}[];canOperate:boolean;policies:{sportId:number;settings:OperationalSettings}[];notices:{id:number;sessionId:number;kind:string;message:string;createdAt:string}[];}
@Injectable({providedIn:'root'})
export class FacilityOperationsApi {
 private http=inject(HttpClient);private base='/api/academy/play/operations';
 utilization(from:string,to:string){return this.http.get<import('../sessions/report-model').ReportStat[]>(`${this.base}/utilization`,{params:{from,to}});}
 acknowledge(id:number){return this.http.put('/api/academy/command-centre/notifications/'+id+'/acknowledge',{});}
 context(){return this.http.get<OperationsContext>(this.base);}
 settings(sport:number,version:number,settings:OperationalSettings){return this.http.put(`${this.base}/sports/${sport}/policy`,settings,{params:{version}});}
 creditPolicy(){return this.http.get<any>(`${this.base}/credit-policy`);}
 saveCredit(policy:unknown){return this.http.put(`${this.base}/credit-policy`,policy);}
 credit(customer:number){return this.http.get<any>(`${this.base}/customers/${customer}/credit`);}
 availability(facilityId:number,durationMinutes?:number,membershipId?:number){return this.http.post<Availability>(`${this.base}/availability`,{facilityId,durationMinutes,membershipId});}
 options(id:number){return this.http.get<TransferOptions>(`${this.base}/sessions/${id}/transfers`);}
 transfer(id:number,version:number,d:Destination){return this.http.post(`${this.base}/sessions/${id}/transfers`,{destinationId:d.facilityId,version,expectedRate:d.hourlyRate});}
 details(id:number){return this.http.get<any>(`${this.base}/sessions/${id}`);}
 payments(id:number,payments:{amount:number;method:string}[],key:string,externalReference=''){return this.http.post(`${this.base}/sessions/${id}/payments`,{payments,externalReference},{headers:{'Idempotency-Key':key}});}
 noShow(id:number){return this.http.post(`${this.base}/sessions/${id}/no-show`,{});}
 arrivalOptions(id:number,mode:string){return this.http.get<Destination[]>(`${this.base}/sessions/${id}/arrival-options`,{params:{mode}});}
 arrival(id:number,mode:string,facilityId:number,version:number,preview:boolean,expectedAmount?:number){return this.http.post<any>(`${this.base}/sessions/${id}/${preview?'arrival-preview':'arrival'}`,{mode,facilityId,version,expectedAmount});}
 cancel(id:number,expectedRefund:number,overrideRefund?:number,reason?:string){return this.http.post(`${this.base}/sessions/${id}/cancellation`,{expectedRefund,overrideRefund,reason});}
 cancellation(id:number){return this.http.get<any>(`${this.base}/sessions/${id}/cancellation`);}
 refunds(){return this.http.get<any[]>(`${this.base}/refunds`);}
 refund(id:number,amount:number,reference:string,key:string,method='CASH'){return this.http.post(`${this.base}/refunds/${id}/payments`,{amount,reference,method},{headers:{'Idempotency-Key':key}});}
}
