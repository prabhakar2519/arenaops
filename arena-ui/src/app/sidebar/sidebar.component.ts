import {ActionCountComponent} from '../actions/action-entry.component';
import {HttpClient} from '@angular/common/http';
import {CommandCentreApi} from '../command-centre/command-centre.service';
import {NavigationIconComponent} from '../ui/navigation-icon.component';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {RunningSessionsService} from '../sessions/running-sessions.service';
import { Component, ElementRef, ViewChild, inject, OnInit, DestroyRef, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { AuthService } from '../services/auth';
import {NavigationContext,NavigationGroup,NavigationItem,activeItemId,buildNavigation,mobilePrimary} from '../navigation/navigation.config';
import {WorkspaceAccessService} from '../navigation/workspace-access.service';

@Component({selector:'ao-sidebar',standalone:true,imports:[ActionCountComponent,CommonModule,RouterLink,NavigationIconComponent],styleUrl:'./sidebar-structure.scss',template:`
 <button #menuToggle class="mobile-nav-toggle" (click)="toggleNavigation()" [attr.aria-expanded]="open" aria-controls="workspace-navigation">☰ <span>Workspace menu</span></button>
 <button *ngIf="open" class="navigation-backdrop" aria-label="Close navigation" (click)="closeNavigation()" data-arena-dismiss></button>
 <aside #drawer class="workspace-sidebar" [class.open]="open" [class.collapsed]="collapsed&&!open" (keydown)="drawerKeydown($event)">
 <div class="sidebar-caption"><span class="caption-label">Your workspace</span><button type="button" class="sidebar-collapse" (click)="toggleCollapsed()" [attr.aria-pressed]="collapsed" [attr.aria-label]="collapsed?'Expand sidebar':'Collapse sidebar'" [attr.title]="collapsed?'Expand sidebar':'Collapse sidebar'"><span aria-hidden="true">{{collapsed?'»':'«'}}</span></button></div>
 <nav id="workspace-navigation" aria-label="Workspace navigation">
 <ng-container *ngIf="auth.hasRole('ADMIN')"><div class="admin-nav-group">Business</div><a routerLink="/admin/website" (click)="closeNavigation()"><ao-navigation-icon name="home"/>Website &amp; Growth</a><a *ngFor="let item of adminLinks" routerLink="/admin" [queryParams]="item.id==='overview'?{}:{view:item.id}" [class.active]="adminView===item.id" [attr.aria-current]="adminView===item.id?'page':null" (click)="closeNavigation()"><ao-navigation-icon [name]="item.icon"/>{{item.label}}</a></ng-container>
 <ng-container *ngIf="!auth.hasRole('ADMIN')">
  <ng-container *ngFor="let g of groups;trackBy:trackGroup">
   <a *ngIf="g.single" class="primary-heading single-destination" [attr.data-nav]="g.items[0].id" [routerLink]="g.items[0].path" [queryParams]="g.items[0].queryParams||null" [class.active]="active===g.items[0].id" [attr.aria-current]="active===g.items[0].id?'page':null" [attr.title]="collapsed?g.label:null" [attr.aria-label]="collapsed?g.label:null" (click)="closeNavigation()"><span aria-hidden="true"><ao-navigation-icon [name]="g.icon"/></span><span class="nav-label">{{g.label}}</span></a>
   <details *ngIf="!g.single" [attr.data-group]="g.id" [class.has-active]="groupActive(g)" [open]="collapsed||expanded(g)" (toggle)="remember(g,$event)">
    <summary class="primary-heading" [attr.title]="collapsed?g.label:null"><span class="heading-space" aria-hidden="true"><ao-navigation-icon [name]="g.icon"/></span><span class="heading-label">{{g.label}}</span></summary>
    <a *ngFor="let i of g.items;trackBy:trackItem" [attr.data-nav]="i.id" [routerLink]="i.path" [queryParams]="i.queryParams||null" [class.active]="active===i.id" [attr.aria-current]="active===i.id?'page':null" [attr.title]="collapsed?i.label:null" [attr.aria-label]="collapsed?i.label:null" (click)="closeNavigation()"><span aria-hidden="true"><ao-navigation-icon [name]="i.icon"/></span><span class="nav-label">{{i.label}} <ao-action-count *ngIf="i.id==='action-centre'"/></span></a>
   </details>
  </ng-container>
 </ng-container>
 </nav>
 <footer class="sidebar-footer"><small>Powered by ArenaOps</small><details class="account-navigation"><summary [attr.title]="collapsed?'Profile & account':null">Profile &amp; account</summary><p>{{(auth.currentUser$ | async)?.name || (auth.currentUser$ | async)?.username}}</p><button type="button" (click)="auth.resetPasswordWithKeycloak()">Reset password</button><button type="button" (click)="auth.logout()">Sign out</button></details></footer>
 </aside>
 <nav class="mobile-bottom-nav" aria-label="Mobile navigation">
 <ng-container *ngIf="!auth.hasRole('ADMIN')"><a *ngFor="let i of mobileItems;trackBy:trackItem" [attr.data-nav]="i.id" [routerLink]="i.path" [queryParams]="i.queryParams||null" [class.active]="active===i.id&&!open" [attr.aria-current]="active===i.id?'page':null" (click)="closeNavigation()"><span><ao-navigation-icon [name]="i.id==='overview'?'home':i.icon" /></span>{{i.mobileLabel||i.label}}</a></ng-container>
 <ng-container *ngIf="auth.hasRole('ADMIN')"><a [attr.href]="dashboardTarget" [class.active]="dashboardIsActive && !open" [attr.aria-current]="dashboardIsActive?'page':null" (click)="navigateDashboard($event);closeNavigation()"><span><ao-navigation-icon name="home" /></span>Home</a><a routerLink="/admin" [queryParams]="{view:'customers'}" [class.active]="adminView==='customers'" (click)="closeNavigation()"><span><ao-navigation-icon name="people"/></span>Customers</a><a routerLink="/admin" [queryParams]="{view:'invite'}" [class.active]="adminView==='invite'" (click)="closeNavigation()"><span><ao-navigation-icon name="bookings"/></span>Invite</a></ng-container>
 <button #moreToggle type="button" [class.active]="open" (click)="toggleNavigation()" [attr.aria-expanded]="open" aria-controls="workspace-navigation"><span><ao-navigation-icon name="menu" /></span>More</button>
 </nav>`})
export class SidebarComponent implements OnInit {

 private access=inject(WorkspaceAccessService);
 get coachPermissions():string[]{return this.access.coachPermissions();}
 /** Customer access is blocked (subscription/account state); only renewal remains navigable. */
 get restricted():boolean{return this.access.restricted();}
 get coachWorkspace(){return !this.canManageStaff&&(this.auth.hasRole('INSTRUCTOR')||this.auth.hasRole('COACH')||!this.auth.hasRole('STAFF')&&this.coachPermissions.includes('SCAN_ATTENDANCE'));}
 get routerAtCoach(){return this.router.url.startsWith('/academy/coaching');}
 get coachView(){return this.router.parseUrl(this.router.url).queryParams['view']||'overview';}
 private http=inject(HttpClient);
 readonly adminLinks=[{id:'overview',label:'Overview',icon:'reports'},{id:'customers',label:'Customers',icon:'people'},{id:'onboarding',label:'Onboarding',icon:'attendance'},{id:'subscriptions',label:'Subscriptions',icon:'bookings'},{id:'billing',label:'Billing & Payments',icon:'wallet'}];
 get adminView(){return this.router.parseUrl(this.router.url).queryParams['view']||'overview';}
 @ViewChild('moreToggle') private moreToggle?: ElementRef<HTMLButtonElement>;
 private navigationTrigger?: HTMLElement;
 @HostListener('window:arenaops-menu') onMenuRequest():void {this.toggleNavigation();}
 @ViewChild('menuToggle') private menuToggle?: ElementRef<HTMLButtonElement>;
 @ViewChild('drawer') private drawer?: ElementRef<HTMLElement>;
 toggleNavigation():void {
  if(this.open){this.closeNavigation();return;}
  this.navigationTrigger=document.activeElement as HTMLElement;
  this.open=true;
  setTimeout(()=>{if(this.open)this.drawer?.nativeElement.querySelector<HTMLElement>('summary,a')?.focus();});
 }
 @HostListener('window:arenaops-back',['$event']) onNativeBack(event:Event):void {if(this.open){event.preventDefault();this.closeNavigation();}}
 @HostListener('document:keydown.escape')
 onEscape():void {this.closeNavigation();}
 closeNavigation():void {if(!this.open)return;this.open=false;(this.navigationTrigger?.isConnected?this.navigationTrigger:this.moreToggle?.nativeElement)?.focus();}
 drawerKeydown(event:KeyboardEvent):void {
  if(!this.open)return;
  if(event.key==='Escape'){event.preventDefault();this.closeNavigation();return;}
  if(event.key!=='Tab')return;
  const items=Array.from(this.drawer!.nativeElement.querySelectorAll<HTMLElement>('a,summary,button')).filter(el=>el.getClientRects().length);
  const first=items[0],last=items[items.length-1];
  if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
  else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
 }

 readonly commandCentre=inject(CommandCentreApi);
 get canSeeBusiness(){return !!this.commandCentre.contextValue()?.allowedWidgets?.length;}
 readonly sessions=inject(RunningSessionsService);private destroyRef=inject(DestroyRef);
 ngOnInit():void {this.router.events?.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(e=>{if(e instanceof NavigationEnd)this.revealActiveGroup();});this.auth.currentUser$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(user=>{this.access.reset();if(user&&!this.auth.hasRole('ADMIN'))this.access.load().subscribe({error:()=>undefined});});}

 auth=inject(AuthService); private router=inject(Router); open=false;
 get canViewProfile():boolean{return this.canManageStaff && !!this.auth.businessBrandingValue?.permissions.viewProfile;}
 get canManageStaff():boolean {return this.auth.hasRole('OWNER')||this.auth.hasRole('MANAGER');}
 get canManage():boolean {return !!this.auth.academyContextValue?.eligible && (this.auth.hasRole('OWNER')||this.auth.hasRole('MANAGER'));}
 get canAccessAttendance():boolean {return !!this.auth.academyContextValue?.eligible && (this.canManage || this.auth.hasRole('INSTRUCTOR') || this.auth.hasRole('COACH')||this.coachPermissions.includes('SCAN_ATTENDANCE'));}
 get canUseOperations():boolean {return this.canManage||this.auth.hasRole('STAFF')||this.coachPermissions.includes('FACILITY_OPERATIONS');}
 get dashboardTarget():string {return this.auth.hasRole('ADMIN')?'/admin':this.coachWorkspace?'/academy/coaching':this.canSeeBusiness?'/academy/overview':'/academy/dashboard';}
 get dashboardIsActive():boolean {return this.coachWorkspace?this.routerAtCoach&&this.coachView==='overview':this.router.isActive(this.dashboardTarget,true);}
 navigateDashboard(event:MouseEvent):void {
  event.preventDefault();
  void this.router.navigate([this.dashboardTarget]);
 }

 /** Inputs to the shared navigation model; see WorkspaceAccessService. */
 get navigationContext():NavigationContext {return this.access.context();}
 private cache:{key:string;groups:NavigationGroup[];mobile:NavigationItem[]}|null=null;
 private model(){const context=this.navigationContext;const key=JSON.stringify(context);if(this.cache?.key!==key){const groups=buildNavigation(context);this.cache={key,groups,mobile:mobilePrimary(context,groups)};}return this.cache;}
 get groups():NavigationGroup[] {return this.model().groups;}
 get mobileItems():NavigationItem[] {return this.model().mobile;}
 get active():string|null {return activeItemId(this.groups,this.router.url||'');}
 groupActive(g:NavigationGroup):boolean {const id=this.active;return g.items.some(i=>i.id===id);}
 private toggled:Record<string,boolean>={};
 /** Groups start expanded; navigating into a group re-expands it (see revealActiveGroup). */
 expanded(g:NavigationGroup):boolean {return this.toggled[g.id]??true;}
 remember(g:NavigationGroup,event:Event):void {if(this.collapsed)return;this.toggled[g.id]=(event.target as HTMLDetailsElement).open;}
 revealActiveGroup():void {const g=this.groups.find(x=>this.groupActive(x));if(g)this.toggled[g.id]=true;}
 trackGroup(_:number,g:NavigationGroup){return g.id;}
 trackItem(_:number,i:NavigationItem){return i.id;}

 collapsed=this.readCollapsed();
 toggleCollapsed():void {this.collapsed=!this.collapsed;try{localStorage.setItem('arenaops.sidebar.collapsed',this.collapsed?'1':'0');}catch{/* storage unavailable: keep in-memory state */}}
 private readCollapsed():boolean {try{return typeof localStorage!=='undefined'&&localStorage.getItem('arenaops.sidebar.collapsed')==='1';}catch{return false;}}
}
