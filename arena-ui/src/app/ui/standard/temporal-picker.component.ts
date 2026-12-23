import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
@Component({ selector: 'ao-temporal-picker', standalone: true, imports: [CommonModule, FormsModule], template: `
<section class="ao-picker" role="dialog" [attr.aria-label]="kind==='time'?'Choose time':'Choose date'" (keydown)="key($event)">
<header><strong>{{kind==='time'?'Choose time':'Choose date'}}</strong><button type="button" aria-label="Close picker" (click)="closed.emit()">×</button></header>
<ng-container *ngIf="kind!=='time'"><nav aria-label="Calendar month"><button type="button" aria-label="Previous month" (click)="monthBy(-1)">‹</button><select aria-label="Calendar month" [(ngModel)]="month"><option *ngFor="let m of months;index as i" [ngValue]="i">{{m}}</option></select><select aria-label="Calendar year" [(ngModel)]="year"><option *ngFor="let y of years" [ngValue]="y">{{y}}</option></select><button type="button" aria-label="Next month" (click)="monthBy(1)">›</button></nav>
<div class="ao-calendar" role="grid" aria-label="Calendar dates"><div role="row"><span *ngFor="let day of weekdays" role="columnheader">{{day}}</span></div><div *ngFor="let week of weeks;trackBy:trackWeek" role="row"><button *ngFor="let day of week" type="button" role="gridcell" [disabled]="!day||!allowed(day)" [attr.tabindex]="day&&dateFor(day)===focusableDate?0:-1" (focus)="focusedDate=dateFor(day)" [class.selected]="day&&date===dateFor(day)" [attr.aria-selected]="!!day&&date===dateFor(day)" [attr.aria-label]="day?dateFor(day):'Outside month'" (click)="chooseDay(day)">{{day||''}}</button></div></div><button class="ao-today" type="button" (click)="today()">Today</button></ng-container>
<div *ngIf="kind!=='date'" class="ao-time-fields"><label>Hour<input type="number" [(ngModel)]="hour" [min]="clock12?1:0" [max]="clock12?12:23"></label><label>Minute<input type="number" [(ngModel)]="minute" min="0" max="59"></label><label *ngIf="clock12">Period<select [(ngModel)]="period"><option>AM</option><option>PM</option></select></label><button type="button" (click)="toggleClock()">{{clock12?'Use 24-hour':'Use AM/PM'}}</button></div>
<p *ngIf="error" class="ao-picker-error" role="alert">{{error}}</p><footer><button type="button" (click)="closed.emit()">Cancel</button><button type="button" class="primary" (click)="apply()">Apply {{kind==='time'?'time':'date'}}</button></footer></section>`, styles: [`:host{position:fixed;z-index:10000;display:block;width:min(350px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;box-shadow:0 12px 38px #001e1633;border-radius:12px}`] })
export class TemporalPickerComponent {
    @Input()
    kind = 'date';
    @Input()
    validate: (value: string) => boolean = () => true;
    @Output()
    chosen = new EventEmitter<string>();
    @Output()
    closed = new EventEmitter<void>();
    date = '';
    focusedDate = '';
    year = new Date().getFullYear();
    month = new Date().getMonth();
    hour = 12;
    minute = 0;
    period = 'PM';
    clock12 = false;
    error = '';
    min = '';
    max = '';
    months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    weekdays = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
    initialize(value: string, min: string, max: string) {
        this.min = min;
        this.max = max;
        this.date = value.slice(0, 10);
        if (/^\d{4}-\d{2}-\d{2}$/.test(this.date)) {
            this.year = +this.date.slice(0, 4);
            this.month = +this.date.slice(5, 7) - 1;
        }
        const time = (this.kind === 'time' ? value : value.split('T')[1]) || '12:00';
        this.hour = +time.slice(0, 2);
        this.minute = +time.slice(3, 5);
    }
    get years() { const low = this.min ? +this.min.slice(0, 4) : Math.min(this.year, new Date().getFullYear()) - 120; const high = this.max ? +this.max.slice(0, 4) : Math.max(this.year, new Date().getFullYear()) + 20; return Array.from({ length: Math.max(0, high - low + 1) }, (_, i) => low + i); }
    get cells() { return [...Array(new Date(this.year, this.month, 1).getDay()).fill(0), ...Array.from({ length: new Date(this.year, this.month + 1, 0).getDate() }, (_, i) => i + 1)]; }
    get weeks() { const cells = this.cells; while (cells.length % 7)
        cells.push(0); return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7)); }
    trackWeek(index: number) { return index; }
    get focusableDate() { const prefix = this.dateFor(1).slice(0, 8); if (this.focusedDate.startsWith(prefix)&&this.allowed(+this.focusedDate.slice(-2)))
        return this.focusedDate; if (this.date.startsWith(prefix)&&this.allowed(+this.date.slice(-2)))
        return this.date; const first = this.cells.find(day => day && this.allowed(day)); return first ? this.dateFor(first) : ''; }
    dateFor(day: number) { return `${this.year}-${String(this.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`; }
    allowed(day: number) { const d = this.dateFor(day); return (!this.min || d >= this.min.slice(0, 10)) && (!this.max || d <= this.max.slice(0, 10)); }
    monthBy(delta: number) { const d = new Date(this.year, this.month + delta, 1); this.year = d.getFullYear(); this.month = d.getMonth(); }
    chooseDay(day: number) {
        if (day && this.allowed(day)) {
            this.date = this.dateFor(day);
            if (this.kind === 'date')
                this.apply();
        }
    }
    today() { const d = new Date(); this.year = d.getFullYear(); this.month = d.getMonth(); this.chooseDay(d.getDate()); }
    toggleClock() {
        if (this.clock12) {
            this.hour = this.hour % 12 + (this.period === 'PM' ? 12 : 0);
        }
        else {
            this.period = this.hour >= 12 ? 'PM' : 'AM';
            this.hour = this.hour % 12 || 12;
        }
        this.clock12 = !this.clock12;
    }
    apply() {
        const h = this.clock12 ? this.hour % 12 + (this.period === 'PM' ? 12 : 0) : this.hour;
        const time = `${String(h).padStart(2, '0')}:${String(this.minute).padStart(2, '0')}`;
        const value = this.kind === 'date' ? this.date : this.kind === 'time' ? time : `${this.date}T${time}`;
        if ((this.clock12 && (this.hour < 1 || this.hour > 12)) || (this.kind !== 'time' && !this.date) || h < 0 || h > 23 || this.minute < 0 || this.minute > 59 || !this.validate(value)) {
            this.error = 'Choose a value within this field’s allowed range and interval.';
            return;
        }
        this.chosen.emit(value);
    }
    key(event: KeyboardEvent) {
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            this.closed.emit();
        }
        if (event.key.startsWith('Arrow') && (event.target as HTMLElement).getAttribute('role') === 'gridcell') {
            event.preventDefault();
            const target = event.target as HTMLButtonElement;
            const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowDown' ? 7 : -7;
            const next = new Date(this.year, this.month, Number(target.textContent) + delta);
            const previousYear=this.year,previousMonth=this.month;
            this.year = next.getFullYear();
            this.month = next.getMonth();
            if(!this.allowed(next.getDate())){this.year=previousYear;this.month=previousMonth;return;}
            this.focusedDate=this.dateFor(next.getDate());
            setTimeout(() => document.querySelector<HTMLButtonElement>(`.ao-picker [aria-label="${this.dateFor(next.getDate())}"]`)?.focus());
        }
        if (event.key === 'Tab') {
            const host = (event.currentTarget as HTMLElement);
            const nodes = Array.from(host.querySelectorAll<HTMLElement>('button:not(:disabled),input,select'));
            const first = nodes[0], last = nodes.at(-1);
            if (event.shiftKey && event.target === first) {
                event.preventDefault();
                last?.focus();
            }
            else if (!event.shiftKey && event.target === last) {
                event.preventDefault();
                first?.focus();
            }
        }
    }
}
