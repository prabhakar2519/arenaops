import { Injectable, OnDestroy } from '@angular/core';
/** Register before feature views so Android Back checks the top interaction first. */
@Injectable({ providedIn: 'root' })
export class ArenaInteractionCoordinator implements OnDestroy {
    private handlers: Array<(event: Event) => void> = [];
    private back = (event: Event) => { const confirmation = document.querySelector('dialog.ao-dialog[open]'); if (confirmation) {
        event.preventDefault();
        event.stopImmediatePropagation();
        confirmation.dispatchEvent(new Event('arenaops-modal-back', { bubbles: true, cancelable: true }));
        return;
    } for (const handler of [...this.handlers].reverse()) {
        handler(event);
        if (event.defaultPrevented)
            break;
    } };
    constructor() { window.addEventListener('arenaops-back', this.back, true); }
    register(handler: (event: Event) => void): () => void { this.handlers.push(handler); return () => { this.handlers = this.handlers.filter(candidate => candidate !== handler); }; }
    ngOnDestroy() { window.removeEventListener('arenaops-back', this.back, true); this.handlers = []; }
}
