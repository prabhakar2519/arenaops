import {Injectable,inject,signal} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {tap} from 'rxjs';
import {RunningSessionsService} from '../sessions/running-sessions.service';
import {FinanceService} from '../finance/finance.service';
import {TrainingCommandApi,CommandActionInput} from '../training/training-command.service';
export type ActionPriority='ALL'|'URGENT'|'REVIEW'|'UPCOMING';
export type ActionCategory='ALL'|'OPERATIONS'|'FINANCE'|'APPROVALS'|'TRAINING'|'MEMBERSHIPS'|'STAFF_COACHES';
export interface ActionFilters {priority:ActionPriority;category:ActionCategory;ownership:'ALL'|'MY'|'SHARED';lifecycle:'PENDING'|'HISTORY';search:string;page:number;size:number;}
export const ACTION_FILTERS:ActionFilters={priority:'ALL',category:'ALL',ownership:'ALL',lifecycle:'PENDING',search:'',page:0,size:25};
export interface ActionHistory {outcome:string;actor:string|null;at:string|null;remarks:string|null;}
export interface ActionItem {id:string;category:ActionCategory;title:string;explanation:string;reference:string;sourceType:string;sourceId:number;state:string;priority:ActionPriority;ownership:string;path:string;createdAt:string|null;deadline:string|null;updatedAt:string|null;assignees:{staffId:number;name:string}[];params:Record<string,string>;details:Record<string,unknown>;commands:string[];history:ActionHistory[];}
export interface ActionFeed {scopeKey:string;asOf:string;timezone:string;categories:ActionCategory[];priorities:Record<ActionPriority,number>;pendingCount:number|null;complete:boolean;sources:{source:string;state:string;message:string}[];items:ActionItem[];total:number;page:number;size:number;}
@Injectable({providedIn:'root'})
export class ActionCentreApi {
 private http=inject(HttpClient);private sessions=inject(RunningSessionsService);private finance=inject(FinanceService);private training=inject(TrainingCommandApi);private readonly base='/api/academy/actions';
 readonly pending=signal<number|null>(null);readonly available=signal(false);private last=0;private badgeBusy=false;private generation=0;
 list(filters:ActionFilters){return this.http.get<ActionFeed>(this.base,{params:{...filters}}).pipe(tap(feed=>this.accept(feed)));}
 detail(id:string){return this.http.get<ActionItem>(this.base+'/detail',{params:{id}});}
 acknowledge(id:number){return this.http.put('/api/academy/command-centre/notifications/'+id+'/acknowledge',{});}
 discount(id:number,approve:boolean,reason:string){return this.sessions.decision(id,approve,reason);}
 adjustment(id:number,version:number,approve:boolean,reason:string,key:string){return this.finance.adjustmentDecision(id,{version,decision:approve?'APPROVE':'REJECT',reason},key);}
 followUp(id:number,input:CommandActionInput){return this.training.action(id,input);}
 accept(feed:ActionFeed){this.pending.set(feed.pendingCount);this.available.set(true);this.last=Date.now();}
 reset(){this.generation++;this.pending.set(null);this.available.set(false);this.last=0;}
 refreshBadge(force=false){if(this.badgeBusy||document.hidden||!force&&Date.now()-this.last<60000)return;this.badgeBusy=true;const generation=this.generation;this.http.get<ActionFeed>(this.base,{params:{size:1}}).subscribe({next:r=>{this.badgeBusy=false;if(generation===this.generation)this.accept(r);},error:()=>{this.badgeBusy=false;if(generation!==this.generation)return;this.available.set(false);this.pending.set(null);this.last=Date.now();}});}
}
