import {Component,Input} from '@angular/core';
import {CommonModule} from '@angular/common';

/** Local line artwork: snooker uses a cue and three balls, never an eight ball. */
@Component({selector:'ao-sport-icon',standalone:true,imports:[CommonModule],template:`
<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
 <g *ngIf="kind==='badminton'"><ellipse cx="11" cy="10" rx="6" ry="8" transform="rotate(30 11 10)"/><path d="m8 17-5 10M6 7l10 6M7 4l11 6M6 11l7 7M9 3l6 14M13 3l4 10M23 23l-3-10 4 1 3-2 2 4-2 10M21 16l6 7M25 15l-1 9"/><path d="M23 24c-3 2-1 6 2 5 2-1 3-3 2-4Z"/></g>
 <g *ngIf="kind==='snooker'"><path d="M4 27 26 3l2 2L6 29Z"/><circle cx="23" cy="24" r="4"/><circle cx="13" cy="24" r="3"/><circle cx="23" cy="14" r="3"/><path d="m24 5 2 2"/></g>
 <g *ngIf="kind==='swimming'"><circle cx="21" cy="7" r="3"/><path d="m5 14 7-6 6 5 6 2M11 9l6 8M3 22q4-4 8 0t8 0 10 0M3 28q4-4 8 0t8 0 10 0"/></g>
 <g *ngIf="kind==='other'"><circle cx="16" cy="16" r="12"/><path d="m16 9 6 4-2 7h-8l-2-7ZM16 9V4m6 9 5-2m-7 9 4 5m-12-5-4 5m2-12-5-2"/></g>
</svg>`,styles:[`:host{display:inline-flex;flex:0 0 28px;width:28px;height:28px;color:var(--sport-icon-color,var(--brand))}svg{width:100%;height:100%}`]})
export class SportIconComponent {
 @Input() sport='';
 get kind():string {const value=this.sport.toUpperCase();return value.includes('BADMINTON')?'badminton':/SNOOKER|BILLIARD|POOL/.test(value)?'snooker':/SWIM|AQUATIC/.test(value)?'swimming':'other';}
}
