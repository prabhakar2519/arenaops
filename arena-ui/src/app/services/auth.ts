import { apiUrl, nativeApp, mobileRedirect, mobileLogoutRedirect, openIdentity } from './mobile';
import {UiFeedbackService} from '../ui/ui-feedback.service';
import type { BusinessBranding } from '../business-profile/business-profile.service';
import { environment } from '../../environments/environment';
import { authorizationUrl, consumeVerifier } from './oidc';
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, defer, of } from 'rxjs';
import { tap, timeout, switchMap, map } from 'rxjs/operators';

export type UserRole = 'ADMIN' | 'PLATFORM_ADMIN' | 'OWNER' | 'MANAGER' | 'INSTRUCTOR' | 'COACH' | 'STAFF' | null;

export interface AcademyContext { eligible: boolean; workspaceEligible?: boolean; name?: string; timezone?: string; skipped?: boolean; setupComplete?: boolean; version?: number; }

export interface User {
  username?: string;
  name?: string;
  role?: UserRole;
  roles?: string[];
  error?: any;
}

export interface Parlour {
  id: number;
  name: string;
  sport?: string;
  ownerName?: string;
  phone?: string;
  email?: string;
  city?: string;
  state?: string;
  publicSlug?: string;
  bookingUrl?: string;
}

export interface SportRegistrationOptions {
  entitledSports: string[];
  registeredSports: string[];
  availableSports: string[];
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private static readonly RETURN_TO_LOGIN_KEY = 'arenaops.returnToLogin';
  private static readonly ACCESS_DENIED_MESSAGE_KEY = 'arenaops.accessDeniedMessage';
  private static readonly FORCE_FRESH_LOGIN_KEY = 'arenaops.forceFreshLogin';
  private http = inject(HttpClient);
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();

  private businessBrandingSubject=new BehaviorSubject<BusinessBranding|null>(null);
  get businessBrandingValue(){return this.businessBrandingSubject.value;}
  setBusinessBranding(branding:BusinessBranding|null){this.businessBrandingSubject.next(branding);}
  fetchBusinessBranding(){return this.http.get<BusinessBranding>('/api/business-profile/branding').pipe(tap(b=>this.setBusinessBranding(b)));}
  private academyContextSubject = new BehaviorSubject<AcademyContext | null>(null);
  public academyContext$ = this.academyContextSubject.asObservable();
  get academyContextValue(): AcademyContext | null { return this.academyContextSubject.value; }
  fetchAcademyContext(): Observable<AcademyContext> {
    return this.http.get<AcademyContext>('/api/academy/context').pipe(tap(context => this.academyContextSubject.next(context)));
  }

  private parlourNameSubject = new BehaviorSubject<string | null>(null);
  public parlourName$ = this.parlourNameSubject.asObservable();

  private parloursSubject = new BehaviorSubject<Parlour[]>([]);
  public parlours$ = this.parloursSubject.asObservable();

  private registrationOptionsSubject = new BehaviorSubject<SportRegistrationOptions | null>(null);
  public registrationOptions$ = this.registrationOptionsSubject.asObservable();

  private activeSportSubject = new BehaviorSubject<string>('SNOOKER');
  public activeSport$ = this.activeSportSubject.asObservable();

  constructor() {
    if(sessionStorage.getItem('arenaops.logoutPending')){
      localStorage.removeItem('currentUser');sessionStorage.setItem(AuthService.FORCE_FRESH_LOGIN_KEY,'true');
    }
    // Check local storage for existing session info (profile only)
    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
      this.currentUserSubject.next(JSON.parse(savedUser));
    }
    const savedParlourName = localStorage.getItem('parlourName');
    if (savedParlourName) {
      this.parlourNameSubject.next(savedParlourName);
    }
    const savedParlours = localStorage.getItem('parlours');
    if (savedParlours) {
      this.parloursSubject.next(JSON.parse(savedParlours));
    }
    const savedActiveSport = localStorage.getItem('activeSport');
    if (savedActiveSport) {
      this.activeSportSubject.next(savedActiveSport);
    }
  }

  setParlourName(name: string): void {
    this.parlourNameSubject.next(name);
    localStorage.setItem('parlourName', name);
  }

  setParlours(parlours: Parlour[]): void {
    this.parloursSubject.next(parlours);
    localStorage.setItem('parlours', JSON.stringify(parlours));
  }

  fetchParlours(): Observable<Parlour[]> {
    return this.http.get<Parlour[]>('/api/parlours').pipe(
      tap(parlours => this.setParlours(parlours || []))
    );
  }

  fetchRegistrationOptions(): Observable<SportRegistrationOptions> {
    return this.http.get<SportRegistrationOptions>('/api/parlours/registration-options').pipe(
      tap(options => this.registrationOptionsSubject.next(options))
    );
  }

  get registrationOptionsValue(): SportRegistrationOptions | null {
    return this.registrationOptionsSubject.value;
  }

  get canRegisterAnotherSport(): boolean {
    return (this.registrationOptionsValue?.availableSports?.length || 0) > 0;
  }

  setActiveSport(sport: string): void {
    const normalizedSport = this.normalizeSport(sport);
    this.activeSportSubject.next(normalizedSport);
    localStorage.setItem('activeSport', normalizedSport);
  }

  get activeSportValue(): string {
    return this.activeSportSubject.value;
  }

  get parloursValue(): Parlour[] {
    return this.parloursSubject.value;
  }

  getParlourForSport(sport: string): Parlour | undefined {
    const normalizedSport = this.normalizeSport(sport);
    return this.parloursValue.find(parlour => this.normalizeSport(parlour.sport) === normalizedSport);
  }

  get availableSports(): string[] {
    const registeredSports = this.parloursValue
        .map(parlour => this.normalizeSport(parlour.sport))
        .filter(Boolean);
    const entitledSports = this.hasRole('OWNER')
      ? (this.registrationOptionsValue?.entitledSports || []).map(sport => this.normalizeSport(sport))
      : [];
    return [...new Set([...registeredSports, ...entitledSports])];
  }

  async loginWithKeycloak(): Promise<void> {
    const url = new URL(await authorizationUrl(environment, window.location.origin, sessionStorage, crypto, false, nativeApp ? mobileRedirect : undefined));
    if (sessionStorage.getItem(AuthService.FORCE_FRESH_LOGIN_KEY) === 'true') {
      sessionStorage.removeItem(AuthService.FORCE_FRESH_LOGIN_KEY);
      url.searchParams.set('prompt', 'login');
      url.searchParams.set('max_age', '0');
    }
    await openIdentity(url.toString());
  }

  checkAvailability(): Observable<unknown> {
    return this.http.get('/api/readiness').pipe(timeout(10000));
  }

  async resetPasswordWithKeycloak(): Promise<void> {
    await openIdentity(await authorizationUrl(environment, window.location.origin, sessionStorage, crypto, true, nativeApp ? mobileRedirect : undefined));
  }

  validateSession(): Observable<User> {
    // Call backend to validate session and get user info
    // The backend (BFF) will check its own session
    return this.http.get<User>('/api/user').pipe(
      timeout(20000),
      switchMap(user => this.membershipUser(user)),
      tap({
        next: user => {
          localStorage.setItem('currentUser', JSON.stringify(user));
          this.currentUserSubject.next(user);
        },
        error: () => {
          localStorage.removeItem('currentUser');
          this.currentUserSubject.next(null);
    this.academyContextSubject.next(null);this.setBusinessBranding(null);
        }
      })
    );
  }

  exchangeCodeForToken(code: string, state?: string): Observable<User> {
    const redirectUri = nativeApp ? mobileRedirect : `${window.location.origin}/login/callback`;

    // Exchange the authorization code for a session on the backend
    // The backend (BFF) stores the tokens and returns only user info
    return defer(() => {
      const codeVerifier = consumeVerifier(state, sessionStorage);
      return this.http.post<User>('/api/token', { code, redirectUri, codeVerifier });
    }).pipe(
      timeout(20000),
      switchMap(user => this.membershipUser(user)),
      tap({
        next: user => {

          // Store user profile in localStorage for UI purposes
          sessionStorage.removeItem('arenaops.logoutPending');
          localStorage.setItem('currentUser', JSON.stringify(user));
          this.currentUserSubject.next(user);
        },
        error: () => {
          localStorage.removeItem('currentUser');
          this.currentUserSubject.next(null);
    this.academyContextSubject.next(null);this.setBusinessBranding(null);
        }
      })
    );
  }


  private feedback=inject(UiFeedbackService);
  logout(): void {
    const user=this.currentUserSubject.value;
    if(!user){window.location.replace('/login');return;}
    let initiated=false;
    this.feedback.confirm({id:'arenaops-sign-out',title:'Sign out of ArenaOps?',
      message:'You will need to sign in again to access your workspace.',
      details:[this.businessBrandingValue?.displayName||this.academyContextValue?.name||'',user.name||user.username||'',user.role||''].filter(Boolean),
      confirmText:'Sign out',cancelText:'Stay signed in',variant:'destructive',dismissible:true,canDismiss:()=>!initiated,busyText:'Signing out…',
      action:()=>defer(async()=>{
        initiated=true;sessionStorage.setItem('arenaops.logoutPending','true');
        window.dispatchEvent(new Event('arenaops-signing-out'));
        const response=await fetch(apiUrl('/api/sign-out'),{method:'POST',credentials:'include',signal:AbortSignal.timeout(30000)});
        if(response.status===401){localStorage.removeItem('currentUser');this.currentUserSubject.next(null);sessionStorage.clear();sessionStorage.setItem(AuthService.FORCE_FRESH_LOGIN_KEY,'true');sessionStorage.setItem(AuthService.ACCESS_DENIED_MESSAGE_KEY,'Your session has expired. Sign in again to access your workspace.');window.location.replace('/login?reason=session-expired');return;}
        if(!response.ok)throw {status:response.status,error:{description:'Sign out could not be confirmed. Retry to securely end your session.'}};
        localStorage.removeItem('currentUser');localStorage.removeItem('parlourName');localStorage.removeItem('parlours');localStorage.removeItem('activeSport');sessionStorage.clear();
        this.currentUserSubject.next(null);this.academyContextSubject.next(null);this.setBusinessBranding(null);
        this.parlourNameSubject.next(null);this.parloursSubject.next([]);this.activeSportSubject.next('SNOOKER');this.registrationOptionsSubject.next(null);
        // Replace the document: protected views and unsaved application state leave memory.
        window.location.replace(nativeApp?'/login':'/');
      })
    }).subscribe();
  }

  async enterAttendanceStation(config:unknown):Promise<void> {
    const response=await fetch(apiUrl('/api/logout'),{method:'POST',credentials:'include'});
    if(!response.ok)throw Error('Sign out could not complete. Station activation was not completed.');
    localStorage.removeItem('currentUser');localStorage.removeItem('parlourName');localStorage.removeItem('parlours');localStorage.removeItem('activeSport');
    sessionStorage.clear();sessionStorage.setItem('arenaops.station',JSON.stringify(config));
    this.currentUserSubject.next(null);this.academyContextSubject.next(null);this.setBusinessBranding(null);
  }

  logoutAfterAccessDenied(message: string): void {
    // Clear the BFF session, but keep the user on the callback page so the
    // actual access error is visible. Redirecting to Keycloak's end-session
    // endpoint without an id_token_hint opens its logout confirmation page
    // and makes a rejected login look like an unexpected logout.
    fetch(apiUrl('/api/logout'), { method: 'POST', credentials: 'include', keepalive: true }).catch(() => undefined);
    localStorage.clear();
    sessionStorage.clear();
    sessionStorage.setItem(AuthService.ACCESS_DENIED_MESSAGE_KEY, message);
    sessionStorage.setItem(AuthService.FORCE_FRESH_LOGIN_KEY, 'true');
    this.currentUserSubject.next(null);
    this.academyContextSubject.next(null);this.setBusinessBranding(null);
    this.parlourNameSubject.next(null);
    this.parloursSubject.next([]);
    this.activeSportSubject.next('SNOOKER');
  }

  consumeAccessDeniedMessage(): string | null {
    const message = sessionStorage.getItem(AuthService.ACCESS_DENIED_MESSAGE_KEY);
    sessionStorage.removeItem(AuthService.ACCESS_DENIED_MESSAGE_KEY);
    return message;
  }

  consumeReturnToLogin(): boolean {
    const shouldReturn = sessionStorage.getItem(AuthService.RETURN_TO_LOGIN_KEY) === 'true';
    if (shouldReturn) {
      sessionStorage.removeItem(AuthService.RETURN_TO_LOGIN_KEY);
    }
    return shouldReturn;
  }

  get currentUserValue(): User | null {
    return this.currentUserSubject.value;
  }

  private membershipUser(user:User):Observable<User> {
    if(user.role==='ADMIN'||user.role==='PLATFORM_ADMIN'||user.role==='OWNER')return of(user);
    // Business roles come from the server membership for every business type (clubs as well as academies);
    // Keycloak realm roles alone never describe operational staff.
    return this.fetchAcademyContext().pipe(switchMap(context=>context.eligible||context.workspaceEligible ? this.http.get<{roles:string[]}>('/api/academy/membership').pipe(map(m=>({...user,roles:m.roles,role: (m.roles.includes('MANAGER')?'MANAGER':m.roles.includes('INSTRUCTOR')?'INSTRUCTOR':'STAFF') as UserRole}))) : of(user)));
  }
  hasRole(role: UserRole): boolean {
    if(role==='ADMIN'&&this.currentUserValue?.role==='PLATFORM_ADMIN')return true;
    return this.currentUserValue?.role===role||!!(role&&this.currentUserValue?.roles?.includes(role));
  }

  isAuthenticated(): boolean {
    return !!this.currentUserValue;
  }

  private normalizeSport(sport?: string | null): string {
    return (sport || 'SNOOKER').trim().toUpperCase();
  }
}
