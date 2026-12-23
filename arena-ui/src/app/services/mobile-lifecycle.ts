import { Injectable, NgZone, inject } from '@angular/core';
import { Location } from '@angular/common';
import { Router } from '@angular/router';
import { App } from '@capacitor/app';
import { AuthService } from './auth';
import { nativeApp, mobileRedirect, mobileLogoutRedirect } from './mobile';

@Injectable({ providedIn: 'root' })
export class MobileLifecycle {
  private router = inject(Router);
  private zone = inject(NgZone);
  private location = inject(Location);
  private auth = inject(AuthService);
  private lastUrl = '';

  async start(): Promise<void> {
    if (!nativeApp) return;
    const handleUrl = (raw: string) => {
      let url: URL;
      try { url = new URL(raw); } catch { return; }
      const target = `${url.protocol}//${url.host}${url.pathname}`;
      if (![mobileRedirect, mobileLogoutRedirect].includes(target) || url.username || url.password || url.hash) return;
      if (raw === this.lastUrl) return;
      this.lastUrl = raw;
      this.zone.run(() => {
        if (target === mobileLogoutRedirect) {
          void this.router.navigateByUrl('/login', { replaceUrl: true });
        } else {
          // The existing callback checks state and consumes the PKCE verifier.
          // A killed process loses sessionStorage: fail closed and restart login.
          void this.router.navigate(['/login/callback'], {
            queryParams: Object.fromEntries(url.searchParams), replaceUrl: true
          });
        }
      });
    };
    await App.addListener('appUrlOpen', event => handleUrl(event.url));
    await App.addListener('backButton', ({ canGoBack }) => {
      if(!window.dispatchEvent(new Event('arenaops-back',{cancelable:true}))) return;
      this.zone.run(() => {
        if (canGoBack) this.location.back();
        else void App.minimizeApp();
      });
    });
    await App.addListener('appStateChange', ({ isActive }) => {
      this.zone.run(()=>window.dispatchEvent(new CustomEvent('arenaops-app-state',{detail:{isActive}})));
      if (!isActive || !this.auth.isAuthenticated() || sessionStorage.getItem('arenaops.oauth.verifier')) return;
      this.zone.run(() => this.auth.validateSession().subscribe({
        error: () => void this.router.navigateByUrl('/login', { replaceUrl: true })
      }));
    });
    const launch = await App.getLaunchUrl();
    if (launch) handleUrl(launch.url);
  }
}
