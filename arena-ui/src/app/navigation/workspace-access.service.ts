import {HttpClient} from '@angular/common/http';
import {Injectable, inject, signal} from '@angular/core';
import {Observable, catchError, filter, forkJoin, map, of, switchMap, take, tap} from 'rxjs';
import {CommandCentreApi, CommandContext} from '../command-centre/command-centre.service';
import {RunningSessionsService} from '../sessions/running-sessions.service';
import {AuthService} from '../services/auth';
import {NavigationContext, buildNavigation, homePath} from './navigation.config';

/** Server-reported permissions of the signed-in business member (coaching grants plus effective floor permissions). */
export interface MemberPermissions {permissions:string[];available?:string[];operations?:string[];}

/**
 * Single source for workspace access inputs shared by the sidebar, mobile navigation, route guards and
 * landing-page resolution. Everything is derived from existing server authorities; the backend stays authoritative.
 */
@Injectable({providedIn:'root'})
export class WorkspaceAccessService {
 private http=inject(HttpClient);private auth=inject(AuthService);
 private commandCentre=inject(CommandCentreApi);private sessions=inject(RunningSessionsService);
 /** Additional coaching grants stored on the membership. */
 readonly coachPermissions=signal<string[]>([]);
 /** Effective operational floor permissions (role defaults or owner-customized; full for owners/managers). */
 readonly floorPermissions=signal<string[]>([]);
 /** Customer access is blocked (subscription/account state). */
 readonly restricted=signal(false);
 /** True once the current user's access inputs have been read at least once. */
 readonly loaded=signal(false);

 /** Clears cached access when the signed-in user changes. */
 reset():void {this.coachPermissions.set([]);this.floorPermissions.set([]);this.restricted.set(false);this.loaded.set(false);this.sessions.permissions.set(null);this.commandCentre.contextValue.set(null);}

 /** Reads every input the navigation model needs. Individual failures degrade to "not granted", never to extra access. */
 load():Observable<void> {
  const managesStaff=this.auth.hasRole('OWNER')||this.auth.hasRole('MANAGER');
  return forkJoin({
   member:this.http.get<MemberPermissions>('/api/academy/coaching/permissions').pipe(catchError(()=>of<MemberPermissions>({permissions:[],operations:[]}))),
   context:this.commandCentre.context().pipe(catchError(e=>{this.restricted.set(e?.error?.errorCode==='CUSTOMER_ACCESS_BLOCKED');return of(null as CommandContext|null);})),
   authority:this.sessions.authority().pipe(catchError(()=>of(null)))
  }).pipe(tap(r=>{
   this.coachPermissions.set(managesStaff?[]:r.member.permissions||[]);
   this.floorPermissions.set(r.member.operations||[]);
   if(r.context)this.restricted.set(false);
   this.sessions.permissions.set(r.authority);
   this.loaded.set(true);
  }),map(()=>undefined));
 }

 /** Inputs to the shared navigation model, derived only from existing authorization and capability sources. */
 context():NavigationContext {
  const context=this.commandCentre.contextValue();
  const sports=context?.sports||[];
  return {
   owner:this.auth.hasRole('OWNER'),manager:this.auth.hasRole('MANAGER'),staff:this.auth.hasRole('STAFF'),coach:this.auth.hasRole('INSTRUCTOR')||this.auth.hasRole('COACH'),
   restricted:this.restricted(),
   recreation:!sports.length||sports.some(s=>s.sessions!==false),
   training:!!context?.trainingEnabled,
   academyEligible:!!this.auth.academyContextValue?.eligible,
   businessOverview:!!context?.allowedWidgets?.length,
   financials:!!this.sessions.permissions()?.canViewFinancials,
   viewProfile:!!this.auth.businessBrandingValue?.permissions?.viewProfile,
   coachPermissions:this.coachPermissions(),
   floorPermissions:this.floorPermissions()
  };
 }

 /**
  * Authorized landing page. Waits for the signed-in user and every access input, prefers the server's landing
  * (owner/role policy), and otherwise falls back to the next authorized workspace. Never returns an unauthorized screen.
  */
 landing(avoid?:string,reload=true):Observable<string> {
  return this.auth.currentUser$.pipe(filter(Boolean),take(1),switchMap(()=>reload||!this.loaded()?this.load():of(undefined)),map(()=>{
   const context=this.context();const groups=buildNavigation(context);
   const preferred=this.commandCentre.contextValue()?.landingPath;
   const target=homePath(context,preferred===avoid?null:preferred,groups);
   if(target&&target!==avoid)return target;
   const other=groups.flatMap(g=>g.items).find(i=>i.path!==avoid);
   // Action Centre is guarded only by authentication and shows an empty, permission-filtered feed.
   return other?.path||'/academy/actions';
  }));
 }
}
