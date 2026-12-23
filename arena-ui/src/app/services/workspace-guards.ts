import {CommandCentreApi} from '../command-centre/command-centre.service';
import {RunningSessionsService} from '../sessions/running-sessions.service';
import {inject} from '@angular/core';
import {Router,RouterStateSnapshot} from '@angular/router';
import {map,catchError,of,switchMap} from 'rxjs';
import {WorkspaceAccessService} from '../navigation/workspace-access.service';
import {LIVE_FLOOR_PERMISSIONS} from '../navigation/navigation.config';
import {AuthService} from './auth';
import {TrainingCommandApi} from '../training/training-command.service';

/** Redirect for a denied workspace: the user's next authorized landing page, never a fixed screen. */
const authorizedLanding=(state:RouterStateSnapshot|undefined,reload=true)=>{const router=inject(Router),access=inject(WorkspaceAccessService);const denied=state?.url?.split(/[?#]/)[0];return access.landing(denied,reload).pipe(map(url=>router.parseUrl(url)),catchError(()=>of(router.parseUrl('/academy/actions'))));};

export const setupManagementGuard=(_route?:unknown,state?:RouterStateSnapshot)=>{
 const auth=inject(AuthService);
 return auth.hasRole('OWNER')||auth.hasRole('MANAGER')?true:authorizedLanding(state);
};
export const businessProfileGuard=()=>{
 const auth=inject(AuthService),router=inject(Router);
 if(!auth.hasRole('OWNER')&&!auth.hasRole('MANAGER'))return of(router.createUrlTree(['/academy/dashboard']));
 return auth.fetchBusinessBranding().pipe(map(b=>b.permissions.viewProfile?true:router.createUrlTree(['/academy/dashboard'])),catchError(()=>of(router.createUrlTree(['/academy/dashboard']))));
};

export const financialReportsGuard=()=>{const service=inject(RunningSessionsService),router=inject(Router);return service.authority().pipe(map(p=>{service.permissions.set(p);return p.canViewFinancials?true:router.createUrlTree(['/academy/dashboard']);}),catchError(()=>of(router.createUrlTree(['/academy/dashboard']))));};

export const commandCentreGuard=()=>{const api=inject(CommandCentreApi),router=inject(Router);return api.context().pipe(map(c=>c.allowedWidgets?.length?true:router.createUrlTree(['/academy/dashboard'])),catchError(()=>of(router.createUrlTree(['/academy/dashboard']))));};

/** Route permission -> effective floor permissions that make the destination usable for operational staff. */
const FLOOR_ROUTE_PERMISSIONS:Record<string,readonly string[]>={FACILITY_OPERATIONS:LIVE_FLOOR_PERMISSIONS,MANAGE_BOOKINGS:['MANAGE_BOOKINGS','MEMBERSHIP_VERIFY','MEMBERSHIP_SELL']};
/** Owners and managers pass; coaches need the coaching grant; operational staff need the matching floor permission.
 *  Denied users go to their authorized landing page (never an unauthorized coaching screen). */
export const coachOperationsGuard=(permission:string)=>(_route?:unknown,state?:RouterStateSnapshot)=>{
 const auth=inject(AuthService),access=inject(WorkspaceAccessService),router=inject(Router);
 if(auth.hasRole('OWNER')||auth.hasRole('MANAGER'))return true;
 const fallback=authorizedLanding(state,false);
 return access.load().pipe(switchMap(()=>{
  const floor=access.floorPermissions();
  const allowed=access.coachPermissions().includes(permission)||(FLOOR_ROUTE_PERMISSIONS[permission]||[permission]).some(p=>floor.includes(p));
  return allowed?of(true):fallback;
 }),catchError(()=>of(router.parseUrl('/academy/actions'))));
};

export const trainingCommandGuard=()=>{const api=inject(TrainingCommandApi),router=inject(Router);return api.context().pipe(map(c=>c.sections.includes('overview')?true:router.createUrlTree(['/academy/dashboard'])),catchError(()=>of(router.createUrlTree(['/academy/dashboard']))));};
