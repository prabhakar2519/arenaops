import { Injectable, signal } from '@angular/core';

export type Theme = 'dark-green' | 'light';

@Injectable({ providedIn: 'root' })
export class ThemeService {
    private readonly storageKey = 'arenaops-theme';
    private readonly currentTheme = signal<Theme>('light');
    readonly theme = this.currentTheme.asReadonly();

    constructor() {
        let theme: Theme = 'light';
        try {
            if (localStorage.getItem(this.storageKey) === 'dark-green') theme = 'dark-green';
        } catch { /* Use light mode when browser storage is unavailable. */ }
        // Arena Elite remains recoverable independently of light/dark preference.
        let fusion = true;
        try { fusion = localStorage.getItem('arenaops-visual-identity') !== 'arena-elite'; }
        catch { /* Default to the visual pilot when storage is unavailable. */ }
        document.body.classList.toggle('arena-fusion', fusion);
        this.applyTheme(theme);
    }

    toggleTheme(): void {
        const theme = this.theme() === 'light' ? 'dark-green' : 'light';
        this.applyTheme(theme);
        try {
            localStorage.setItem(this.storageKey, theme);
        } catch { /* Theme switching also works without browser storage. */ }
    }

    private applyTheme(theme: Theme): void {
        this.currentTheme.set(theme);
        document.body.classList.remove('dark-green', 'light');
        document.body.classList.add(theme);
    }
}
