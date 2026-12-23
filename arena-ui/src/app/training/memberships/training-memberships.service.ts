import {inject,Injectable} from '@angular/core';
import {HttpClient} from '@angular/common/http';
export type PlanKind='DURATION'|'SESSION';
export interface MembershipPlan {id?:number;version?:number;sportId:number;name:string;price:number;validityDays:number;sessionsPerWeek:number|null;sessionMinutes:number|null;validityUnit?:'MONTHS'|'DAYS';description:string;active:boolean;planKind:PlanKind|null;durationMonths:number|null;sessionCredits:number|null;billingMode:'ROLLING'|'CALENDAR';eligibilityScope:'SPORT'|'LEVEL'|'BATCH';trainingLevel:string|null;eligibleBatchIds:number[];admissionFee:number;activationPercent:number;deductionMode:'CONFIRMED_PARTICIPATION'|'CONFIRMED_PRESENT';}
export interface MembershipPolicies {graceDays:number;expiredPolicy:'ALLOW'|'WARN'|'REQUIRE_APPROVAL'|'BLOCK';feesPolicy:'ALLOW'|'WARN'|'REQUIRE_APPROVAL'|'BLOCK';}
export interface TrainingMembership {id:number;version:number;studentId:number;customerName:string;planName:string;sportId:number;trainingPlanId:number;startsOn:string;endsOn:string;price:number;status:string;trainingPlanKind:PlanKind|null;trainingSessionCredits:number|null;trainingEligibilityScope:string|null;trainingLevel:string|null;trainingAdmissionFee:number|null;activationOverrideBy:string|null;activationOverrideReason:string|null;activationOverrideAt?:string|null;trainingActivationPercent?:number|null;}
export interface MembershipRow {membership:TrainingMembership;paid:number;outstanding:number;paymentStatus:string;validityStatus:string;sessionsRemaining:number;studentCode?:string;lifecycle?:string;overdue?:boolean;dueDate?:string|null;batches?:string[];renewal?:RenewalDetails;}
export interface MembershipWorkspace {memberships:MembershipRow[];today:string;canManage:boolean;summary?:MembershipTotals;}
export interface MembershipAssignment {studentId:number;planId:number;startsOn:string;planVersion?:number;renewalOf?:number;}
export interface MembershipQuote {startsOn:string;endsOn:string;tuition:number;admissionFee:number;total:number;activationAmount:number;planVersion:number;billingMode:string;}
export interface MembershipHistory {summary:MembershipRow;charges:{id:number;description:string;amount:number;dueDate:string}[];payments:{id:number;amount:number;method:string;paymentDate:string;reference:string}[];credits:{id:number;delta:number;balanceAfter:number;reason:string;recordedAt:string;recordedBy:string}[];}
export interface MembershipStudent {id:number;firstName:string;lastName:string;studentCode:string;phone?:string|null;guardianName?:string|null;guardianPhone?:string|null;batches?:string[];sportIds?:number[];}
export interface MembershipTotals {total:number;students:number;active:number;pending:number;expiring:number;expired:number;outstanding:number;planStudents?:Record<string,number>;}
export type RenewalCategory='UPCOMING'|'EXPIRED'|'AWAITING_PAYMENT'|'RENEWED'|'DISCONTINUED';
/** Reminder status reflects the staff expiry alert actually raised by the dashboard notice scheduler; no student-facing message is sent. */
export type RenewalReminderStatus='ALERT_OPEN'|'ALERT_RESOLVED'|'NOT_RAISED'|'NOT_APPLICABLE';
export interface RenewalDetails {category:RenewalCategory;estimatedTuition:number|null;invoice:MembershipRow|null;reminderStatus:RenewalReminderStatus;reminderAt:string|null;reminderDueOn:string|null;}
export interface RenewalTotals {upcoming:number;expiring7:number;expired:number;awaitingPayment:number;renewedThisMonth:number;estimatedValue:number;unpriced:number;awaitingOutstanding?:number;collectedThisMonth?:number;reminderLeadDays?:number;}
export interface MembershipDirectory {content:MembershipRow[];totalElements:number;totalPages:number;page:number;size:number;today:string;summary:MembershipTotals;canManage:boolean;renewalSummary?:RenewalTotals;}
export interface MembershipDirectoryFilters {studentId?:string;search:string;sportId:string;planId:string;lifecycle:string;payment:string;type:string;batchId:string;expiry:string;outstanding:string;overdue:string;from:string;to:string;sort:string;page:string;size:string;renewals:string;renewalCategory:string;}
@Injectable({providedIn:'root'})
export class TrainingMembershipsService {
 private http=inject(HttpClient);private base='/api/academy/training';
 policies(){return this.http.get<MembershipPolicies>('/api/academy/attendance/settings');}
 plans(){return this.http.get<MembershipPlan[]>(this.base+'/plans');}
 workspace(){return this.http.get<MembershipWorkspace>(this.base+'/memberships/workspace',{params:{includeMemberships:false}});}
 directory(params:MembershipDirectoryFilters){return this.http.get<MembershipDirectory>(this.base+'/memberships/directory',{params:{...params}});}
 savePlan(plan:MembershipPlan){return plan.id?this.http.put<MembershipPlan>(this.base+'/plans/'+plan.id,plan):this.http.post<MembershipPlan>(this.base+'/plans',plan);}
 students(search:string,sportId?:number){return this.http.get<{content:MembershipStudent[];totalElements?:number}>(`/api/academy/admissions/directory`,{params:{search,status:'ACTIVE',...(sportId?{sportId}:{}),page:0,size:20}});}
 quote(body:MembershipAssignment){return this.http.post<MembershipQuote>(this.base+'/memberships/quote',body);}
 assign(body:MembershipAssignment,key:string,renewal:boolean){return this.http.post(this.base+'/memberships'+(renewal?'/renew':''),body,{headers:{'Idempotency-Key':key}});}
 pay(id:number,amount:number,method:string,key:string){return this.http.post(`/api/academy/play/memberships/${id}/payments`,{amount,method},{headers:{'Idempotency-Key':key}});}
 history(id:number){return this.http.get<MembershipHistory>(this.base+'/memberships/'+id+'/history');}
 activate(id:number,version:number,reason:string){return this.http.post(this.base+'/memberships/'+id+'/activation-exception',{version,reason});}
}
