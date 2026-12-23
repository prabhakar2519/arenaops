import type {FinanceCentreComponent} from './finance/finance-centre.component';
import type {TrainingMembershipsComponent} from './training/memberships/training-memberships.component';
import {trainingCommandGuard,coachOperationsGuard} from './services/workspace-guards';
import type {AttendanceStationComponent} from './attendance/attendance-station.component';
import type {CommandCentreComponent} from './command-centre/command-centre.component';
import {commandCentreGuard} from './services/workspace-guards';
import type {SmartAttendanceComponent} from './attendance/smart-attendance.component';
import type {PublicAttendanceComponent} from './attendance/public-attendance.component';
import type {CoachingScheduleComponent} from './training/coaching-schedule.component';
import type {AcademyManagementComponent} from './training/academy-management.component';
import type {PlayManagementComponent} from './play/play-management.component';
import {MVP_FEATURES} from './features';
import type {PublicClubComponent} from './checkin/public-club.component';
import type {ClubManagementComponent} from './checkin/club-management.component';
import type {FacilityQrComponent} from './checkin/facility-qr.component';
import {clubHostname} from './checkin/public-club.service';
import type {PublicCheckinComponent} from './checkin/public-checkin.component';
import {financialReportsGuard} from './services/workspace-guards';
import {setupManagementGuard,businessProfileGuard} from './services/workspace-guards';
import type {FacilityResourcesComponent} from './facilities/facility-resources.component';
import type {SportsActivitiesComponent} from './training/sports-activities.component';
import type {SportConfigurationComponent} from './training/sport-configuration.component';
import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import type {LoginComponent} from './login/login.component';
import type {AuthCallbackComponent} from './auth-callback/auth-callback.component';
import type {UserRegistrationComponent} from './user-registration/user-registration.component';
import type {AdminDashboardComponent} from './admin/admin-dashboard.component';
import type {AcademyComponent} from './academy/academy.component';
import type {TrainingWorkspaceComponent} from './training/training-workspace.component';
import type {TrainingComponent} from './training/training.component';
import type {BillingComponent} from './billing/billing.component';
import type {BusinessProfileComponent} from './business-profile/business-profile.component';
import type {MigrationCentreComponent} from './migration/migration-centre.component';
import type {StudentsComponent} from './students/students.component';
import type {AcademyOperationsComponent} from './students/academy-operations.component';
import type {ReportsComponent} from './sessions/reports.component';
import type {SessionHistoryComponent} from './sessions/session-history.component';
import type {RunningDashboardComponent} from './sessions/running-dashboard.component';
import { AuthService } from './services/auth';

const authGuard = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if(sessionStorage.getItem('arenaops.station'))return router.createUrlTree(['/attendance-station']);
  return auth.isAuthenticated() ? true : router.createUrlTree(['/login']);
};

const adminGuard = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.hasRole('ADMIN') ? true : router.createUrlTree(['/']);
};

export const routes: Routes = [
  {path:'academy/actions',loadComponent:()=>import('./actions/action-centre.component').then(m=>m.ActionCentreComponent),canActivate:[authGuard]},
  {path:'attendance-station',loadComponent:()=>import('./attendance/attendance-station.component').then(m=>m.AttendanceStationComponent)},
  {path:'academy/overview',loadComponent:()=>import('./command-centre/command-centre.component').then(m=>m.CommandCentreComponent),canActivate:[authGuard,commandCentreGuard]},
  {path:'attendance-check-in',loadComponent:()=>import('./attendance/public-attendance.component').then(m=>m.PublicAttendanceComponent)},
  {path:'academy/attendance',loadComponent:()=>import('./attendance/smart-attendance.component').then(m=>m.SmartAttendanceComponent),canActivate:[authGuard]},
  {path:'public/:slug/check-in',loadComponent:()=>import('./checkin/public-checkin.component').then(m=>m.PublicCheckinComponent)},
  {path:'public/:slug',loadComponent:()=>import('./checkin/public-club.component').then(m=>m.PublicClubComponent)},
  {path:'academy/public-site/preview',loadComponent:()=>import('./checkin/public-club.component').then(m=>m.PublicClubComponent),data:{ownerPreview:true},canActivate:[authGuard,()=>MVP_FEATURES.publicClubWebsite&&inject(AuthService).hasRole('OWNER')?true:inject(Router).createUrlTree(['/academy/dashboard'])]},
  {path:'check-in',loadComponent:()=>import('./checkin/public-checkin.component').then(m=>m.PublicCheckinComponent)},
  {path:'academy/business-profile',redirectTo:'business-profile',pathMatch:'full'},
  {path:'business-profile',loadComponent:()=>import('./business-profile/business-profile.component').then(m=>m.BusinessProfileComponent),canActivate:[authGuard,businessProfileGuard],canDeactivate:[(component:BusinessProfileComponent)=>component.canLeave()]},
  {path:'',loadComponent:()=>import('./checkin/public-club.component').then(m=>m.PublicClubComponent),canMatch:[()=>clubHostname()]},
  ...['','features','solutions','pricing','about','contact','privacy','terms','solutions/snooker','solutions/badminton','solutions/academies','solutions/recreational-clubs','solutions/multi-sport','features/bookings','features/training','features/attendance','features/memberships','features/finance'].map(path=>({path,pathMatch:'full' as const,loadComponent:()=>import('./marketing/marketing.component').then(m=>m.MarketingComponent),data:{marketingPage:path}})),
  {path:'admin/website',loadComponent:()=>import('./marketing/website-admin.component').then(m=>m.WebsiteAdminComponent),canActivate:[authGuard,adminGuard],canDeactivate:[(c:import('./marketing/website-admin.component').WebsiteAdminComponent)=>c.canLeave()]},
  {path:'academy/public-site',loadComponent:()=>import('./checkin/club-management.component').then(m=>m.ClubManagementComponent),data:{clubMode:'site'},canActivate:[authGuard,()=>MVP_FEATURES.publicClubWebsite&&inject(AuthService).hasRole('OWNER')?true:inject(Router).createUrlTree(['/academy/dashboard'])]},
  {path:'academy/customers',loadComponent:()=>import('./checkin/club-management.component').then(m=>m.ClubManagementComponent),data:{clubMode:'customers'},canActivate:[authGuard,coachOperationsGuard('CUSTOMER_SEARCH')]},
  {path:'academy/public-reservations',loadComponent:()=>import('./checkin/club-management.component').then(m=>m.ClubManagementComponent),data:{clubMode:'bookings'},canActivate:[authGuard,()=>MVP_FEATURES.publicReservationRequests?true:inject(Router).createUrlTree(['/academy/dashboard']),setupManagementGuard]},
  {path:'academy/facility-qr/:id',loadComponent:()=>import('./checkin/facility-qr.component').then(m=>m.FacilityQrComponent),canActivate:[authGuard,setupManagementGuard]},
  { path: 'login/callback', loadComponent:()=>import('./auth-callback/auth-callback.component').then(m=>m.AuthCallbackComponent) },
  { path: 'login', loadComponent:()=>import('./login/login.component').then(m=>m.LoginComponent), pathMatch: 'full' },
  { path: 'register', loadComponent:()=>import('./user-registration/user-registration.component').then(m=>m.UserRegistrationComponent) },
  { path: 'admin', loadComponent:()=>import('./admin/admin-dashboard.component').then(m=>m.AdminDashboardComponent), canActivate: [authGuard, adminGuard] },
  { path: 'billing', loadComponent:()=>import('./billing/billing.component').then(m=>m.BillingComponent), canActivate: [authGuard, () => inject(AuthService).hasRole('OWNER') ? true : inject(Router).createUrlTree(['/'])] },
  {path:'academy/sports',loadComponent:()=>import('./training/sports-activities.component').then(m=>m.SportsActivitiesComponent),canActivate:[authGuard,setupManagementGuard]},
  {path:'academy/sports/:id/configure',loadComponent:()=>import('./training/sport-configuration.component').then(m=>m.SportConfigurationComponent),canActivate:[authGuard,setupManagementGuard],canDeactivate:[(c:SportConfigurationComponent)=>c.canLeave()]},
  {path:'academy/batches',loadComponent:()=>import('./training/training-workspace.component').then(m=>m.TrainingWorkspaceComponent),canActivate:[authGuard,setupManagementGuard]},
  ...['staff'].map(section => ({path: `academy/${section}`, loadComponent:()=>import('./training/training.component').then(m=>m.TrainingComponent), data:{section}, canActivate:[authGuard, setupManagementGuard]})),
  {path:'academy/coaching',loadComponent:()=>import('./training/coaching-schedule.component').then(m=>m.CoachingScheduleComponent),canActivate:[authGuard]},
  {path:'academy/memberships',loadComponent:()=>import('./training/memberships/training-memberships.component').then(m=>m.TrainingMembershipsComponent),canActivate:[authGuard,setupManagementGuard]},
  {path:'academy/training',loadComponent:()=>import('./training/academy-management.component').then(m=>m.AcademyManagementComponent),canActivate:[authGuard,trainingCommandGuard]},
  {path:'academy/migrations',loadComponent:()=>import('./migration/migration-centre.component').then(m=>m.MigrationCentreComponent),canActivate:[authGuard,()=>inject(AuthService).hasRole('OWNER')||inject(Router).createUrlTree(['/academy/students'])]},
  {path:'academy/students/:id',loadComponent:()=>import('./students/students.component').then(m=>m.StudentsComponent),canActivate:[authGuard,setupManagementGuard]},
  {path:'academy/students',loadComponent:()=>import('./students/students.component').then(m=>m.StudentsComponent),canActivate:[authGuard,setupManagementGuard]},
  {path:'finance',loadComponent:()=>import('./finance/finance-centre.component').then(m=>m.FinanceCentreComponent),canActivate:[authGuard,financialReportsGuard]},
  {path:'academy/collections',redirectTo:'finance',pathMatch:'full'},
  {path:'academy/reports',loadComponent:()=>import('./sessions/reports.component').then(m=>m.ReportsComponent),canActivate:[authGuard,financialReportsGuard]},
  {path:'academy/history',loadComponent:()=>import('./sessions/session-history.component').then(m=>m.SessionHistoryComponent),canActivate:[authGuard]},
  {path:'academy/bookings',loadComponent:()=>import('./play/play-management.component').then(m=>m.PlayManagementComponent),canActivate:[authGuard,coachOperationsGuard('MANAGE_BOOKINGS')]},
  {path:'academy/dashboard',loadComponent:()=>import('./sessions/running-dashboard.component').then(m=>m.RunningDashboardComponent),canActivate:[authGuard,coachOperationsGuard('FACILITY_OPERATIONS')]},
  {path:'academy/setup',loadComponent:()=>import('./academy/academy.component').then(m=>m.AcademyComponent),data:{page:'setup'},canActivate:[authGuard,setupManagementGuard]},
  {path:'academy/facilities',loadComponent:()=>import('./facilities/facility-resources.component').then(m=>m.FacilityResourcesComponent),runGuardsAndResolvers:'paramsOrQueryParamsChange',canActivate:[authGuard,setupManagementGuard],canDeactivate:[(c:FacilityResourcesComponent)=>c.canLeave()]},
  ...['setup'].map(page=>({path:`academy/${page}`,loadComponent:()=>import('./academy/academy.component').then(m=>m.AcademyComponent),data:{page},canActivate:[authGuard,setupManagementGuard]})),
  { path: '**', redirectTo: '' }
];
