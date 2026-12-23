import {ArenaInteractionCoordinator} from './ui/standard/interaction-coordinator.service';
import { MobileLifecycle } from './services/mobile-lifecycle';
import { ApplicationConfig, provideAppInitializer, inject, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withInterceptors } from '@angular/common/http';

import { routes } from './app.routes';
import { withCredentialsInterceptor } from './credentials.interceptor';
import { apiErrorInterceptor } from './api-error';

export const appConfig: ApplicationConfig = {
  providers: [
    provideAppInitializer(() => {inject(ArenaInteractionCoordinator);}),
    provideAppInitializer(() => inject(MobileLifecycle).start()),
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideHttpClient(withInterceptors([apiErrorInterceptor, withCredentialsInterceptor]))
  ]
};
