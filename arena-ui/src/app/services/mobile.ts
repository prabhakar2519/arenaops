import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { environment } from '../../environments/environment';

export const nativeApp = Capacitor.isNativePlatform();
export const mobileRedirect = 'in.arenaops.app://auth/login/callback';
export const mobileLogoutRedirect = 'in.arenaops.app://auth/logout';
const sitOrigin = 'https://sit.arenaops.in';

export function apiUrl(path: string): string {
  if (!nativeApp) return path;
  if (environment.arenaEnv !== 'sit' || environment.keycloakBaseUrl !== `${sitOrigin}/auth`) {
    throw new Error('Android testing builds require the ArenaOps SIT configuration.');
  }
  return `${sitOrigin}${path}`;
}

export async function openIdentity(url: string): Promise<void> {
  if (nativeApp) {
    apiUrl('/api/readiness'); // Fail closed if packaged with a non-SIT configuration.
    await Browser.open({ url });
  } else {
    window.location.href = url;
  }
}
