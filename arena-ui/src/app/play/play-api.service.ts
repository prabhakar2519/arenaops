import {OperationalSettings} from './facility-operations.service';
import {Injectable,inject} from '@angular/core';
import {HttpClient} from '@angular/common/http';
export interface PlayPolicy {settings?:OperationalSettings;sportId:number;version:number;slotMinutes:number;graceMinutes:number;overtimeMode:string;blockMinutes:number;opensAt:string;closesAt:string;}
export interface PlayBooking {paymentStatus?:string;requiredAdvance?:number;paidAmount?:number;trainingBatchId?:number;id:number;facilityId:number;playerName:string;status:string;reservedStart:string;reservedEnd:string;startedAt:string;plannedEndAt:string;seriesId?:number;membershipId?:number;customerId?:number;agreedAmount?:number;}
export interface PlayCalendar {date:string;timezone:string;policy:PlayPolicy;courts:{id:number;name:string;code:string;displayName:string;surfaceType?:string;facilityType?:string;kind?:string}[];bookings:PlayBooking[];}
export interface PlayMember {membership:{id:number;sportId:number;planName:string;customerName:string;type:string;price:number;startsOn:string;endsOn:string;status:string;purchasedMinutes:number;reservedMinutes:number;consumedMinutes:number;migrationReference?:string|null;legacyPrice?:number|null;migrationCutover?:string|null};paidAmount:number;availableMinutes:number;transactions:{id:number;action:string;minutes:number;recordedAt:string;sessionId:number}[];usage:PlayBooking[];}
@Injectable({providedIn:'root'})
export class PlayApi {
 private http=inject(HttpClient);private base='/api/academy/play';
 context(sport:number){return this.http.get<{policy:PlayPolicy;rules:any[];timezone:string}>(`${this.base}/sports/${sport}`);}
 policy(sport:number,policy:PlayPolicy){return this.http.put<PlayPolicy>(`${this.base}/sports/${sport}/policy`,policy);}
 rule(sport:number,rule:unknown){return this.http.post(`${this.base}/sports/${sport}/rates`,rule);}
 retire(id:number){return this.http.delete(`${this.base}/rates/${id}`);}
 quote(facility:number,start:string,end:string){return this.http.post<{amount:number;segments:{start:string;end:string;hourlyRate:number;amount:number}[]}>(`${this.base}/facilities/${facility}/quote`,{start,end});}
 calendar(sport:number,date:string){return this.http.get<PlayCalendar>(`${this.base}/sports/${sport}/calendar`,{params:{date}});}
 availability(sport:number,start:string,end:string){return this.http.post<FacilityAvailability[]>(`${this.base}/sports/${sport}/availability`,{start,end});}
 seriesList(sport:number){return this.http.get<BookingSeries[]>(`${this.base}/sports/${sport}/series`);}
 series(body:unknown,key:string){return this.http.post(`${this.base}/series`,body,{headers:{'Idempotency-Key':key}});}
 replaceFuture(id:number,body:unknown,key:string){return this.http.put(`${this.base}/series/${id}/future`,body,{headers:{'Idempotency-Key':key}});}
 cancelFuture(id:number,from:string){return this.http.post(`${this.base}/series/${id}/cancel-future`,{},{params:{from}});}
 customers(page=0){return this.http.get<{content:{id:number;name:string;mobile:string}[];totalPages:number}>('/api/academy/customers',{params:{page}});}
 eligible(sportId:number){return this.http.get<{id:number;label:string;customerName:string;availableMinutes:number}[]>(`${this.base}/memberships/eligible`,{params:{sportId}});}
 members(){return this.http.get<PlayMember[]>(`${this.base}/memberships`);}
 activate(body:unknown,key:string){return this.http.post(`${this.base}/memberships`,body,{headers:{'Idempotency-Key':key}});}
 pay(id:number,body:unknown,key:string){return this.http.post(`${this.base}/memberships/${id}/payments`,body,{headers:{'Idempotency-Key':key}});}
 reserve(body:unknown){return this.http.post('/api/academy/running-sessions/reserve',body);}
 modify(id:number,body:unknown){return this.http.put(`/api/academy/running-sessions/${id}/reservation`,body);}
}

export interface FacilityAvailability {facilityId:number;available:boolean;reason:string;occupiedStart?:string;occupiedEnd?:string;price?:{amount:number;segments:{start:string;end:string;hourlyRate:number;amount:number}[]};}
export interface BookingSeries {series:{id:number;customerName:string;facilityId:number;sportId:number;weekdays:string;startsAt:string;endsAt:string;startsOn:string;endsOn:string;allocation:string};occurrences:PlayBooking[];nextOccurrence:string|null;status:string;}
