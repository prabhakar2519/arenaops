import {PRODUCT_BRAND} from '../branding/product-brand';
import {ProductLogoComponent} from '../branding/product-logo.component';
import {ArenaFormsModule} from '../ui/standard/form-standard.module';
import {NotificationCentreComponent} from '../command-centre/notification-centre.component';
import {CommandCentreApi} from '../command-centre/command-centre.service';
import {interval} from 'rxjs';
import { DashboardInformationService } from '../sessions/dashboard-information.service';
import { BusinessLogoComponent } from '../ui/business-logo.component';
import { Component, OnInit, inject, DestroyRef, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router, NavigationEnd } from '@angular/router';
import { AuthService } from '../services/auth';
import { ThemeService } from '../services/theme';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
    selector: 'app-header',
    standalone: true,
    imports:[ArenaFormsModule,CommonModule, RouterLink, BusinessLogoComponent,NotificationCentreComponent,ProductLogoComponent], // Added CommonModule for *ngIf
    templateUrl: './header.component.html',
    styleUrls: ['./header.component.scss']
})
export class HeaderComponent implements OnInit {
    readonly brand = PRODUCT_BRAND;
    auth = inject(AuthService);
    readonly theme = inject(ThemeService);
    readonly information = inject(DashboardInformationService);
    get canSeeNotifications():boolean {return this.auth.hasRole('OWNER')||this.auth.hasRole('MANAGER')||this.auth.hasRole('INSTRUCTOR')||this.auth.hasRole('COACH');}
    private commandCentre=inject(CommandCentreApi);
    /** Assigned business role from the server workspace context; falls back to the signed-in role. */
    roleLabel(role:string|undefined|null):string {
        const business=this.commandCentre.contextValue()?.role;
        const labels:Record<string,string>={OWNER:'Owner',FULL_MANAGER:'Operations Manager',MANAGER:'Manager',COACH:'Coach',INSTRUCTOR:'Coach',STAFF:'Staff',ADMIN:'Administrator',PLATFORM_ADMIN:'Administrator'};
        const key=business||role||'';
        return labels[key]||(key?key.charAt(0)+key.slice(1).toLowerCase():'');
    }
    router = inject(Router);
    linkCopied = false;
    showBookingLinkPanel = false;

    private destroyRef = inject(DestroyRef);
    private informationUser = '';
    academyEligible = false;
    trainingIncomplete = false;
    @HostListener('window:focus') refreshBranding(){if(this.auth.isAuthenticated()&&!this.auth.hasRole('ADMIN'))this.auth.fetchBusinessBranding().subscribe({error:()=>this.auth.setBusinessBranding(null)});}
    ngOnInit(): void {
        interval(15000).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(()=>{if(!document.hidden&&!this.router.url.startsWith('/academy/overview')&&this.auth.isAuthenticated()&&this.canSeeNotifications)this.information.refresh();});
        this.router.events.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(e=>{if(e instanceof NavigationEnd)this.refreshBranding();});
        this.auth.academyContext$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(context => {
            this.academyEligible = !!context?.eligible;
            this.trainingIncomplete = !!context?.eligible && !context.setupComplete;
            if(context)this.information.refreshTraining();
        });
        this.auth.currentUser$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(user => {
            const key=user ? `${user.username}|${user.role}|${(user.roles || []).join(',')}` : '';
            if(key!==this.informationUser){this.information.reset();this.informationUser=key;}
            if(!user||this.auth.hasRole('ADMIN')){this.auth.setBusinessBranding(null);this.information.reset();return;}
            this.refreshBranding();
            this.auth.fetchAcademyContext().subscribe({error:()=>undefined});
        });
    }

    get sports(): string[] {
        return this.auth.availableSports;
    }

    get hasMultipleSports(): boolean {
        return this.sports.length > 1;
    }

    sportLabel(sport: string): string {
        if (!this.hasMultipleSports) {
            return 'Dashboard';
        }
        return sport === 'BADMINTON' ? 'Badminton' : 'Snooker';
    }

    get logoIcon(): string {
        return this.auth.activeSportValue === 'BADMINTON' ? '🏸' : '🎱';
    }

    get isStaffUser(): boolean {
        return this.auth.hasRole('STAFF');
    }

    get isPublicBookingPage(): boolean {
        return this.router.url.startsWith('/book/');
    }

    get businessName(): string {
        if (!this.auth.isAuthenticated() || this.auth.hasRole('ADMIN')) return this.brand.name;
        return this.auth.businessBrandingValue?.displayName?.trim() || this.auth.academyContextValue?.name?.trim()
            || this.activeParlourForBooking?.name?.trim()
            || 'Business workspace';
    }

    get businessInitial(): string {
        return this.businessName.slice(0, 1).toUpperCase();
    }

    get homeTarget(): string {
        if (this.isPublicBookingPage) return this.router.url;
        if (this.auth.hasRole('ADMIN')) return '/admin';
        return this.auth.isAuthenticated() ? this.commandCentre.contextValue()?.landingPath||'/academy/dashboard' : '/';
    }

    get bookingLink(): string {
        if (this.isPublicBookingPage || !this.canShareBookingLink) {
            return '';
        }

        const parlour = this.activeParlourForBooking;
        const bookingPath = parlour?.bookingUrl || (parlour?.publicSlug ? `/book/${parlour.publicSlug}` : '');
        return bookingPath ? `${window.location.origin}${bookingPath}` : '';
    }

    get canShareBookingLink(): boolean {
        return this.auth.isAuthenticated() && !this.auth.hasRole('ADMIN') && (this.auth.hasRole('OWNER') || this.auth.hasRole('STAFF'));
    }

    get activeParlourForBooking() {
        const routeSport = this.router.url.startsWith('/badminton') ? 'BADMINTON'
            : this.router.url.startsWith('/dashboard') ? 'SNOOKER'
                : this.auth.activeSportValue;
        return this.auth.getParlourForSport(routeSport) || this.auth.parloursValue[0];
    }

    navigateToSport(sport: string): void {
        this.auth.setActiveSport(sport);
        const parlour = this.auth.getParlourForSport(sport);
        if (!parlour && this.auth.hasRole('OWNER')) {
            this.router.navigate(['/parlour-registration']);
            return;
        }
        if (parlour) {
            this.auth.setParlourName(parlour.name);
        }
        this.router.navigate([sport === 'BADMINTON' ? '/badminton' : '/dashboard']);
    }

    isSportActive(sport: string): boolean {
        const currentUrl = this.router.url;
        return sport === 'BADMINTON' ? currentUrl.startsWith('/badminton') : currentUrl.startsWith('/dashboard');
    }

    openWorkspaceMenu():void {window.dispatchEvent(new Event('arenaops-menu'));}

    logout(event?:Event) {
        const menu=(event?.currentTarget as HTMLElement|undefined)?.closest('details');
        menu?.removeAttribute('open');menu?.querySelector('summary')?.focus();
        this.auth.logout();
    }

    login() {
        void this.router.navigate(['/login']);
    }

    toggleBookingLinkPanel(): void {
        this.showBookingLinkPanel = !this.showBookingLinkPanel;
    }

    copyBookingLink(): void {
        if (!this.bookingLink) {
            return;
        }

        const copied = () => {
            this.linkCopied = true;
            setTimeout(() => this.linkCopied = false, 1800);
        };

        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(this.bookingLink).then(copied).catch(() => this.copyBookingLinkFallback(copied));
            return;
        }

        this.copyBookingLinkFallback(copied);
    }

    openBookingLink(): void {
        if (this.bookingLink) {
            window.open(this.bookingLink, '_blank', 'noopener');
        }
    }

    private copyBookingLinkFallback(copied: () => void): void {
        try {
            const input = document.createElement('input');
            input.value = this.bookingLink;
            input.setAttribute('readonly', 'true');
            input.style.position = 'fixed';
            input.style.opacity = '0';
            document.body.appendChild(input);
            input.focus();
            input.select();
            document.execCommand('copy');
            document.body.removeChild(input);
            copied();
        } catch {
            this.showBookingLinkPanel = true;
        }
    }
}
