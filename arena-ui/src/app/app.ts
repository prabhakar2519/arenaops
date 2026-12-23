import {clubHostname} from './checkin/public-club.service';
import { Component, OnInit, HostListener, inject, signal } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { HeaderComponent } from './header/header.component';
import { AuthService } from './services/auth';
import { CommonModule } from '@angular/common';
import {UiFeedbackComponent} from './ui/ui-feedback.component';
import { SidebarComponent } from './sidebar/sidebar.component';
import { ThemeService } from './services/theme';
import { PresenceClient } from './presence/presence.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, HeaderComponent, CommonModule, SidebarComponent, UiFeedbackComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App implements OnInit {
  protected readonly title = signal('arena-ui');
  readonly auth = inject(AuthService);
  private readonly theme = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly presence = inject(PresenceClient);

  get publicCheckin():boolean {return window.location.pathname==='/attendance-check-in'||window.location.pathname.startsWith('/public/')||clubHostname()||this.router.url.split(/[?#]/)[0]==='/check-in'||window.location.pathname==='/check-in';}
  get marketingLayout():boolean {const p=this.router.url.split(/[?#]/)[0];return p==='/'||['/features','/solutions','/pricing','/about','/contact','/privacy','/terms'].some(r=>p===r||p.startsWith(r+'/'));}
  get publicLayout():boolean {return this.marketingLayout||window.location.pathname==='/attendance-station'||this.publicCheckin||window.location.pathname==='/academy/public-site/preview';}
  @HostListener('window:storage',['$event']) signedOutElsewhere(event:StorageEvent){if(event.key==='currentUser'&&!event.newValue&&this.auth.isAuthenticated())window.location.replace('/login');}
  @HostListener('window:pagehide',['$event']) cacheHide(event:PageTransitionEvent){if(event.persisted&&this.auth.isAuthenticated())document.documentElement.style.visibility='hidden';}
  @HostListener('window:pageshow',['$event']) restoreSession(event:PageTransitionEvent){if(!event.persisted)return;if(!localStorage.getItem('currentUser')&&this.auth.isAuthenticated()){window.location.replace('/login');return;}if(this.auth.isAuthenticated())this.auth.validateSession().subscribe({next:()=>document.documentElement.style.visibility='',error:()=>window.location.replace('/login')});else document.documentElement.style.visibility='';}
  ngOnInit(): void {
    if(window.location.pathname==='/attendance-station'||this.publicCheckin)return;
    if(sessionStorage.getItem('arenaops.station')){void this.router.navigateByUrl('/attendance-station',{replaceUrl:true});return;}
    // Team presence heartbeat for signed-in workspace members (never for public, station or platform-admin pages).
    this.presence.start();
    if (this.auth.consumeReturnToLogin()) {
      void this.router.navigate(['/login'], { replaceUrl: true });
      return;
    }

    if (this.auth.isAuthenticated() && !window.location.pathname.startsWith('/login')) {
      this.auth.validateSession().subscribe({
        error: () => void this.router.navigate(['/login'], { replaceUrl: true })
      });
    }
  }
}
