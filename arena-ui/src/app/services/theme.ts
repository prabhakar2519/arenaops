import { Injectable, signal } from '@angular/core';

export type Theme = 'dark-green' | 'light';

@Injectable({
    providedIn: 'root'
})
export class ThemeService {
    theme = signal<Theme>('light');

    constructor() {
        this.applyTheme('light');
    }

    private applyTheme(theme: Theme) {
        const body = document.getElementsByTagName('body')[0];
        body.classList.remove('dark-green', 'light');
        body.classList.add(theme);
    }
}
