import {Injectable, inject, signal} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {map,tap} from 'rxjs';
export interface DashboardDisplay {mode:'COMPACT'|'COMFORTABLE';defaultPeriod:string;detailsExpanded:boolean;}
export interface CommandContext {academyId:number;timezone:string;role:string;owner:boolean;trainingEnabled:boolean;allowedWidgets:string[];order:string[];hidden:string[];preferenceVersion:number;landingPage:string;landingPath:string;sports:{id:number;name:string;training?:boolean;sessions?:boolean}[];display?:DashboardDisplay;}
/** Live Floor is the server's fallback landing; a training-only business has no recreational floor, so authorized
 * owners/managers/coaches land on the Training Dashboard instead (its guard still redirects anyone it does not authorize). */
export function trainingOnlyLanding(c:CommandContext):CommandContext {
 const trainingOnly=!!c?.trainingEnabled&&!!c.sports?.length&&c.sports.every(s=>s.sessions===false);
 return trainingOnly&&c.landingPath==='/academy/dashboard'&&c.role!=='STAFF'?{...c,landingPath:'/academy/training'}:c;
}
@Injectable({providedIn:'root'})
export class CommandCentreApi {
 private http=inject(HttpClient);readonly contextValue=signal<CommandContext|null>(null);readonly base='/api/academy/command-centre';
 context(){return this.http.get<CommandContext>(this.base+'/context').pipe(map(trainingOnlyLanding),tap(c=>this.contextValue.set(c)));}
 analytics(params:Record<string,string>){return this.http.get<any>(this.base+'/analytics',{params});}
 live(params:Record<string,string>){return this.http.get<any>(this.base+'/live',{params});}
 details(widget:string,params:Record<string,string>){return this.http.get<any>(this.base+'/details/'+widget,{params});}
 preferences(c:CommandContext){return this.http.put<CommandContext>(this.base+'/preferences',{version:c.preferenceVersion,order:c.order,hidden:c.hidden,landingPage:c.landingPage,...(c.display?{display:c.display}:{})}).pipe(tap(v=>this.contextValue.set(v)));}
 reset(){return this.http.delete<CommandContext>(this.base+'/preferences').pipe(tap(v=>this.contextValue.set(v)));}
 access(){return this.http.get<any[]>(this.base+'/access');}
 saveAccess(role:string,value:unknown){return this.http.put<any>(this.base+'/access/'+role,value);}
 settings(){return this.http.get<any>(this.base+'/settings');}
 saveSettings(value:unknown){return this.http.put<any>(this.base+'/settings',value);}
}
