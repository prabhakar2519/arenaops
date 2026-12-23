import { ArenaInteractionCoordinator } from './interaction-coordinator.service';
import { AfterViewInit, Component, ComponentRef, Directive, ElementRef, EventEmitter, HostListener, Input, Injector, NgModule, NgZone, OnDestroy, Output, Renderer2, ViewContainerRef, afterNextRender, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TemporalPickerComponent } from './temporal-picker.component';
import { UiFeedbackService } from '../ui-feedback.service';
let sequence = 0;
@Directive({ selector: 'input,select,textarea', standalone: true })
export class ArenaControlDirective implements AfterViewInit, OnDestroy {
    private el: ElementRef<HTMLElement> = inject(ElementRef);
    private renderer = inject(Renderer2);
    private observer?: MutationObserver;
    ngAfterViewInit() { this.renderer.addClass(this.el.nativeElement, 'ao-control'); this.update(); this.observer = new MutationObserver(() => this.update()); this.observer.observe(this.el.nativeElement, { attributes: true, attributeFilter: ['required', 'disabled', 'aria-invalid'] }); }
    private marker?: HTMLElement;
    private update() {
        const e = this.el.nativeElement, label = e.closest('label');
        if (!label)
            return;
        label.classList.add('ao-field');
        label.classList.toggle('ao-required', e.hasAttribute('required'));
        const text = this.marker ? (label.textContent || '').replace('*', '') : label.textContent || '';
        const existing = label.querySelector('.required,.field-required') || text.includes('*');
        if (e.hasAttribute('required') && !existing) {
            if (!this.marker) {
                this.marker = document.createElement('span');
                this.marker.className = 'ao-required-marker';
                this.marker.setAttribute('aria-hidden', 'true');
                // Paint the mark through an aria-hidden child so native label text stays intact.
                this.marker.textContent = '';
                const node = Array.from(label.childNodes).find(n => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
                if (node) {
                    const caption = document.createElement('span');
                    label.insertBefore(caption, node);
                    caption.append(node, this.marker);
                }
                else {
                    const caption = Array.from(label.children).find(child => child.tagName === 'SPAN' && !child.querySelector('input,select,textarea'));
                    if (caption)
                        caption.appendChild(this.marker);
                    else {
                        this.marker.classList.add('floating');
                        label.appendChild(this.marker);
                    }
                }
            }
        }
        else {
            this.marker?.remove();
            this.marker = undefined;
        }
        if (e instanceof HTMLInputElement && ['checkbox', 'radio'].includes(e.type))
            label.classList.add('ao-selection');
    }
    ngOnDestroy() { this.observer?.disconnect(); this.marker?.remove(); }
}
@Directive({ selector: 'input[type=date],input[type=time],input[type=datetime-local]', standalone: true })
export class ArenaTemporalDirective implements AfterViewInit, OnDestroy {
    private el: ElementRef<HTMLInputElement> = inject(ElementRef);
    private vc = inject(ViewContainerRef);
    private renderer = inject(Renderer2);
    private interactions = inject(ArenaInteractionCoordinator);
    private popup?: ComponentRef<TemporalPickerComponent>;
    private button?: HTMLButtonElement;
    private cleanup: Function[] = [];
    private popupCleanup: Function[] = [];
    ngAfterViewInit() {
        const input = this.el.nativeElement;
        if (!input.hasAttribute('aria-label') && !input.hasAttribute('aria-labelledby')) {
            const label = Array.from(input.labels || []).map(l => { const copy = l.cloneNode(true) as HTMLElement; copy.querySelectorAll('[aria-hidden=true],button,input,select,textarea').forEach(node => node.remove()); return copy.textContent?.trim(); }).join(' ');
            if (label)
                input.setAttribute('aria-label', label);
        }
        this.button = document.createElement('button');
        this.button.type = 'button';
        this.button.className = 'ao-picker-trigger';
        this.button.textContent = input.type === 'time' ? '◷' : '▦';
        this.button.setAttribute('aria-label', input.type === 'time' ? 'Open time picker' : 'Open calendar');
        this.button.setAttribute('aria-description', input.getAttribute('aria-label') || input.name || 'Date/time field');
        this.button.title = `${this.button.getAttribute('aria-label')} for ${input.getAttribute('aria-label') || input.name || 'field'}`;
        this.button.setAttribute('aria-haspopup', 'dialog');
        input.insertAdjacentElement('afterend', this.button);
        const label = input.closest('label');
        if (label) {
            label.classList.add('ao-temporal-field');
            const place = () => {
                if (this.button)
                    this.button.style.top = `${input.offsetTop + 2}px`;
            };
            const resize = new ResizeObserver(place);
            resize.observe(label);
            resize.observe(input);
            this.cleanup.push(() => resize.disconnect());
            setTimeout(place);
        }
        this.cleanup.push(this.renderer.listen(this.button, 'click', (e: Event) => { e.preventDefault(); e.stopPropagation(); this.open(); }));
        this.syncDisabled();
        const observer = new MutationObserver(() => this.syncDisabled());
        observer.observe(input, { attributes: true, attributeFilter: ['disabled', 'readonly'] });
        this.cleanup.push(() => observer.disconnect());
    }
    private syncDisabled() {
        if (this.button)
            this.button.disabled = this.el.nativeElement.disabled || this.el.nativeElement.readOnly;
    }
    @HostListener('click', ['$event'])
    click(event: Event) {
        if (!this.el.nativeElement.disabled && !this.el.nativeElement.readOnly) {
            event.preventDefault();
            this.open();
        }
    }
    @HostListener('keydown', ['$event'])
    keyboard(e: KeyboardEvent) {
        if (e.altKey && e.key === 'ArrowDown') {
            e.preventDefault();
            this.open();
        }
    }
    private open() {
        if (this.popup || this.el.nativeElement.disabled || this.el.nativeElement.readOnly)
            return;
        window.dispatchEvent(new Event('arena-picker-opening'));
        const input = this.el.nativeElement;
        const ref = this.vc.createComponent(TemporalPickerComponent);
        this.popup = ref;
        ref.instance.kind = input.type;
        ref.instance.initialize(input.value, input.min, input.max);
        ref.instance.validate = value => { const check = input.cloneNode() as HTMLInputElement; check.value = value; return !!check.value && check.checkValidity(); };
        ref.instance.chosen.subscribe(value => { input.value = value; input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); this.close(); });
        ref.instance.closed.subscribe(() => this.close());
        ref.changeDetectorRef.detectChanges();
        const node = ref.location.nativeElement as HTMLElement;
        (input.closest('dialog[open]') || document.body).appendChild(node);
        const rect = input.getBoundingClientRect();
        node.style.left = `${Math.max(12, Math.min(rect.left, innerWidth - 362))}px`;
        node.style.top = `${Math.max(12, Math.min(rect.bottom + 8, innerHeight - Math.min(node.offsetHeight, innerHeight - 24) - 12))}px`;
        setTimeout(() => node.querySelector<HTMLElement>('[aria-selected=true],select,input,button')?.focus());
        const outside = (e: Event) => {
            if (!node.contains(e.target as Node) && e.target !== input && e.target !== this.button)
                this.close(false);
        };
        const escape = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopImmediatePropagation();
                this.close();
            }
        };
        document.addEventListener('pointerdown', outside, true);
        document.addEventListener('keydown', escape, true);
        const back = (e: Event) => { e.preventDefault(); e.stopImmediatePropagation(); this.close(); };
        const removeBack = this.interactions.register(back);
        const another = () => this.close(false);
        window.addEventListener('arena-picker-opening', another);
        this.popupCleanup.push(() => { document.removeEventListener('pointerdown', outside, true); document.removeEventListener('keydown', escape, true); removeBack(); window.removeEventListener('arena-picker-opening', another); });
    }
    private close(focus = true) {
        this.popupCleanup.splice(0).forEach(fn => fn());
        this.popup?.destroy();
        this.popup = undefined;
        if (focus)
            this.el.nativeElement.focus({ preventScroll: true });
    }
    ngOnDestroy() { this.close(false); this.cleanup.forEach(fn => fn()); this.button?.remove(); }
}
@Component({ selector: 'ao-wizard-stepper', standalone: true, imports: [CommonModule], template: `<nav class="ao-wizard" [attr.aria-label]="label"><ol><li *ngFor="let name of steps;index as i" [class.current]="i===active" [class.completed]="i < active" [attr.aria-current]="i===active?'step':null"><button *ngIf="navigable;else fixed" type="button" [attr.aria-label]="(i+1)+'. '+name" (click)="stepChange.emit(i)"><span aria-hidden="true">{{i < active?'✓':i+1}}</span>{{i+1}}. {{name}}<small>{{i===active?'Current':i < active?'Completed':'Remaining'}}</small></button><ng-template #fixed><div><span aria-hidden="true">{{i < active?'✓':i+1}}</span>{{name}}<small>{{i===active?'Current':i < active?'Completed':'Remaining'}}</small></div></ng-template></li></ol></nav>` })
export class ArenaWizardStepper {
    @Input()
    steps: string[] = [];
    @Input()
    active = 0;
    @Input()
    navigable = false;
    @Input()
    label = 'Form steps';
    @Output()
    stepChange = new EventEmitter<number>();
}
@Component({ selector: 'ao-date-range', standalone: true, template: `<div class="ao-date-range" role="group" [attr.aria-label]="label"><ng-content/></div>` })
export class ArenaDateRange {
    @Input()
    label = 'Date range';
}
@Directive({ selector: 'dialog,[role=dialog],.dialog,.payment-dialog', standalone: true })
export class ArenaModalDirective implements AfterViewInit, OnDestroy {
    private el: ElementRef<HTMLElement> = inject(ElementRef);
    private feedback = inject(UiFeedbackService);
    private renderer = inject(Renderer2);
    private interactions = inject(ArenaInteractionCoordinator);
    private observer?: MutationObserver;
    private cleanup: Function[] = [];
    private zone = inject(NgZone);
    private injector = inject(Injector);
    private frames = new WeakSet<HTMLElement>();
    private baseline = '';
    private edited = false;
    private pending = false;
    private bypass = false;
    private previous = document.activeElement as HTMLElement | null;
    private wasOpen = false;
    // The feature advances this only after replacing a draft with saved data.
    @Input() set arenaDraftRevision(_revision: unknown) {
        afterNextRender(() => { this.edited = false; this.baseline = this.snapshot(); }, { injector: this.injector });
    }
    ngAfterViewInit() {
        const root = this.el.nativeElement;
        root.dataset['arenaModal'] = '';
        this.layout();
        // Some legacy views construct arrays while rendering. Observing their DOM
        // inside Angular would schedule another render after every observed mutation.
        this.zone.runOutsideAngular(() => {
            this.observer = new MutationObserver(() => this.layout());
            this.observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
        });
        this.cleanup.push(this.renderer.listen(root, 'input', () => this.edited = true), this.renderer.listen(root, 'change', () => this.edited = true));
        const capture = (event: Event) => this.guard(event);
        this.cleanup.push(this.interactions.register(capture));
        for (const [target, event] of [[document, 'click'], [document, 'keydown'], [root, 'cancel']] as const) {
            target.addEventListener(event, capture, true);
            this.cleanup.push(() => target.removeEventListener(event, capture, true));
        }
        if (!(root instanceof HTMLDialogElement)) {
            root.setAttribute('role', 'dialog');
            root.setAttribute('aria-modal', 'true');
            if (!root.hasAttribute('tabindex'))
                root.tabIndex = -1;
            setTimeout(() => root.querySelector<HTMLElement>('button,input,select,textarea')?.focus());
        }
    }
    private snapshot() { return JSON.stringify(Array.from(this.el.nativeElement.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input:not([type=search]):not([readonly]),textarea:not([readonly]),select')).filter(e => !e.disabled).map(e => [e.getAttribute('name'), e instanceof HTMLInputElement && ['checkbox', 'radio'].includes(e.type) ? e.checked : e.value])); }
    private layout() {
        const root = this.el.nativeElement;
        const visible = !!root.getClientRects().length && (!(root instanceof HTMLDialogElement) || root.open);
        if (!visible) {
            if (this.wasOpen) {
                this.edited = false;
                this.baseline = '';
                this.wasOpen = false;
            }
            // Prepare before native autofocus; wrapping an active field would blur it.
            if (!(root instanceof HTMLDialogElement) || !root.querySelector('form,h2,h3'))
                return;
        }
        if (visible)
            this.wasOpen = true;
        const directForm = Array.from(root.children).find(e => e.tagName === 'FORM') as HTMLElement | undefined;
        const frame = directForm || root;
        if (!root.dataset['size']) {
            const n = root.querySelectorAll('input,select,textarea').length;
            root.dataset['size'] = root.classList.contains('student-dialog') || root.classList.contains('reservation-drawer') || n > 10 ? 'large' : n > 4 ? 'medium' : 'small';
        }
        if (!this.frames.has(frame)) {
            this.frames.add(frame);
            frame.classList.add('ao-modal-frame');
            let header = Array.from(frame.children).find(e => e.tagName === 'HEADER' || e.classList.contains('drawer-heading')) as HTMLElement | undefined;
            let footer = Array.from(frame.children).find(e => e.tagName === 'FOOTER' || e.classList.contains('modal-actions')) as HTMLElement | undefined;
            if (!header) {
                const title = frame.querySelector('h2,h3');
                if (title) {
                    header = document.createElement('header');
                    frame.prepend(header);
                    header.appendChild(title);
                    const close = frame.querySelector<HTMLElement>('button.close,button[aria-label^="Close"]');
                    if (close)
                        header.appendChild(close);
                }
            }
            if (!footer) {
                const actions = Array.from(frame.children).filter(e => e.tagName === 'BUTTON');
                if (actions.length) {
                    footer = document.createElement('footer');
                    frame.append(footer);
                    actions.forEach(e => footer!.appendChild(e));
                }
            }
            // Legacy overlays can reuse their existing Cancel action as the header close.
            if (header && !root.classList.contains('ao-dialog') && !header.querySelector('button.close,button.dialog-close,button[aria-label^="Close"]')) {
                const cancel = footer?.querySelector<HTMLButtonElement>('button[data-cancel]') || Array.from(footer?.querySelectorAll<HTMLButtonElement>('button') || []).find(button => /^(cancel|close)$/i.test(button.textContent?.trim() || ''));
                if (cancel) {
                    const close = document.createElement('button');
                    close.type = 'button';
                    close.className = 'close';
                    close.textContent = '×';
                    close.setAttribute('aria-label', 'Close dialog');
                    header.appendChild(close);
                    this.cleanup.push(this.renderer.listen(close, 'click', () => {
                        if (cancel.isConnected && !cancel.disabled)
                            cancel.click();
                    }));
                }
            }
            const body = document.createElement('div');
            body.className = 'ao-modal-body';
            const nodes = Array.from(frame.childNodes).filter(n => n !== header && n !== footer);
            if (nodes.length) {
                frame.insertBefore(body, footer || null);
                nodes.forEach(n => body.appendChild(n));
            }
            if (header) {
                const title = header.querySelector<HTMLElement>('h1,h2,h3');
                if (title && !root.hasAttribute('aria-labelledby') && !root.hasAttribute('aria-label')) {
                    title.id ||= `arena-modal-${++sequence}`;
                    root.setAttribute('aria-labelledby', title.id);
                }
            }
        }
        const body = Array.from(frame.children).find(child => child.classList.contains('ao-modal-body'));
        const nextFooter = body && Array.from(body.children).find(child => child.tagName === 'FOOTER' || child.classList.contains('modal-actions'));
        if (nextFooter)
            frame.appendChild(nextFooter);
        if (!this.edited)
            this.baseline = this.snapshot();
    }
    private top() { const root = this.el.nativeElement; const active = Array.from(document.querySelectorAll<HTMLElement>('[data-arena-modal]')).filter(e => e.getClientRects().length && (!(e instanceof HTMLDialogElement) || e.open)); return active.at(-1) === root; }
    private guard(event: Event) {
        if (!this.top() || this.bypass || this.el.nativeElement.classList.contains('ao-dialog'))
            return;
        if (document.querySelector('.ao-picker'))
            return;
        if (event.type === 'keydown' && (event as KeyboardEvent).key === 'Tab') {
            const nodes = Array.from(this.el.nativeElement.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href]')).filter(e => e.getClientRects().length);
            const first = nodes[0], last = nodes.at(-1);
            const e = event as KeyboardEvent;
            if (e.shiftKey && (event.target === first || !this.el.nativeElement.contains(event.target as Node))) {
                e.preventDefault();
                last?.focus();
            }
            else if (!e.shiftKey && (event.target === last || !this.el.nativeElement.contains(event.target as Node))) {
                e.preventDefault();
                first?.focus();
            }
            return;
        }
        if (document.querySelector('.ao-picker'))
            return;
        const target = event.target as HTMLElement;
        const button = target?.closest?.('button');
        const click = event.type === 'click' && button && this.el.nativeElement.contains(button) && (button.matches('.close,.dialog-close,[data-arena-close]') || /^(cancel|close|reset form)$/i.test(button.textContent?.trim() || '') || /^Close/.test(button.getAttribute('aria-label') || ''));
        const backdrop = event.type === 'click' && target?.matches?.('[data-arena-dismiss]') && (target.nextElementSibling === this.el.nativeElement || target.contains(this.el.nativeElement));
        const keyboard = event.type === 'keydown' && (event as KeyboardEvent).key === 'Escape';
        if (!click && !backdrop && !keyboard && event.type !== 'arenaops-back' && event.type !== 'cancel')
            return;
        if (this.el.nativeElement.getAttribute('aria-busy') === 'true') {
            if (keyboard || event.type === 'arenaops-back' || event.type === 'cancel') {
                event.preventDefault();
                event.stopImmediatePropagation();
            }
            return;
        }
        if (!this.edited || this.snapshot() === this.baseline) {
            if (keyboard || event.type === 'arenaops-back') {
                event.preventDefault();
                event.stopImmediatePropagation();
                this.dismiss();
            }
            return;
        }
        event.preventDefault();
        event.stopImmediatePropagation();
        if (this.pending)
            return;
        this.pending = true;
        this.feedback.confirm({ id: 'arena-discard', title: 'Discard changes?', message: 'Your changes have not been saved.', cancelText: 'Continue Editing', confirmText: 'Discard Changes', variant: 'destructive', dismissible: true }).subscribe(discard => {
            this.pending = false;
            if (!discard)
                return;
            // Let the shared confirmation leave the DOM before replaying Escape;
            // legacy drawers correctly ignore Escape while a native dialog is open.
            afterNextRender(() => {
                if (!this.el.nativeElement.isConnected)
                    return;
                this.bypass = true;
                this.edited = false;
                this.baseline = this.snapshot();
                if (click)
                    button?.click();
                else if (backdrop)
                    target.click();
                else
                    this.dismiss();
                queueMicrotask(() => {
                    if (this.el.nativeElement.isConnected && !this.edited)
                        this.baseline = this.snapshot();
                });
                this.bypass = false;
            }, { injector: this.injector });
        });
    }
    private dismiss() {
        const root = this.el.nativeElement;
        const header = root.querySelector(':scope > header,:scope > .drawer-heading,:scope > form > header');
        const close = header?.querySelector<HTMLButtonElement>('button[data-arena-close],button[aria-label^="Close"],button.close,button.dialog-close');
        const previous = this.bypass;
        this.bypass = true;
        try {
            if (close) {
                if (!close.disabled)
                    close.click();
                return;
            }
            if (root instanceof HTMLDialogElement) {
                const allowed = root.dispatchEvent(new Event('cancel', { cancelable: true }));
                if (allowed)
                    root.close();
                return;
            }
            const backdrop = root.parentElement?.closest<HTMLElement>('[data-arena-dismiss]');
            if (backdrop)
                backdrop.click();
            else
                root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        }
        finally {
            this.bypass = previous;
        }
    }
    ngOnDestroy() {
        this.observer?.disconnect();
        this.cleanup.forEach(fn => fn());
        if (!(this.el.nativeElement instanceof HTMLDialogElement))
            this.previous?.isConnected && this.previous.focus({ preventScroll: true });
    }
}
@Directive({ selector: 'form', standalone: true })
export class ArenaModalFormDirective implements AfterViewInit {
    private el: ElementRef<HTMLFormElement> = inject(ElementRef);
    ngAfterViewInit() {
        const form = this.el.nativeElement;
        const panel = form.closest<HTMLElement>('.drawer-panel');
        if (!panel || panel.querySelector(':scope > .ao-form-footer'))
            return;
        const actions = Array.from(form.children).filter(e => e.tagName === 'BUTTON' || e.classList.contains('form-actions'));
        if (!actions.length)
            return;
        // Keep all projected sections in the scrollable body. Associate the pinned
        // submit controls with the original form so NgForm and native validation stay intact.
        form.id ||= `arena-form-${++sequence}`;
        const footer = document.createElement('footer');
        footer.className = 'ao-form-footer';
        actions.forEach(action => {
            footer.appendChild(action);
            const buttons = action instanceof HTMLButtonElement ? [action] : Array.from(action.querySelectorAll('button'));
            buttons.forEach(button => {
                if (!button.hasAttribute('form'))
                    button.setAttribute('form', form.id);
            });
        });
        const close = panel.querySelector<HTMLButtonElement>('header button[aria-label^="Close"]');
        if (close && !Array.from(footer.querySelectorAll('button')).some(button => /^(cancel|back|close)$/i.test(button.textContent?.trim() || ''))) {
            const cancel = document.createElement('button');
            cancel.type = 'button';
            cancel.textContent = 'Cancel';
            cancel.addEventListener('click', () => { if (!close.disabled) close.click(); });
            footer.prepend(cancel);
        }
        panel.appendChild(footer);
    }
}
@NgModule({ imports: [ArenaModalFormDirective, ArenaControlDirective, ArenaTemporalDirective, ArenaModalDirective, ArenaWizardStepper, ArenaDateRange], exports: [ArenaModalFormDirective, ArenaControlDirective, ArenaTemporalDirective, ArenaModalDirective, ArenaWizardStepper, ArenaDateRange] })
export class ArenaFormsModule {
}
