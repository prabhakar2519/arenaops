import {Component,Input,HostBinding} from '@angular/core';
import {CommonModule} from '@angular/common';
import {SportIconComponent} from './sport-icon.component';

/** Presentation only: projected content keeps all existing state and action handlers. */
@Component({selector:'article[aoFacilityCard]',standalone:true,imports:[CommonModule,SportIconComponent],template:`
 <header class="frost-header">
  <ao-sport-icon [sport]="sport" />
  <div class="frost-title"><h2>{{facilityTitle}}</h2><small>{{sport | titlecase}} · {{context}}</small></div>
  <span class="frost-status live-state" [class.paused]="paused">{{status}}</span>
 </header>
 <ng-content />`,styles:[`
 :host([data-state="running"]){--facility-header:#DBEAFE;--facility-body:#EFF6FF;--facility-heading:#1D4ED8;--facility-icon:#1D4ED8;--facility-border:#BFDBFE;--running-ink:#1D4ED8;--text-main:#16324F;--text-muted:#455B73;--facility-secondary-bg:#FFFFFF;--facility-secondary-text:#1D4ED8;}
 :host([data-state="reserved"]){--facility-header:#EDE9FE;--facility-body:#F5F3FF;--facility-heading:#6D28D9;--facility-icon:#6D28D9;--facility-border:#DDD6FE;--running-ink:#6D28D9;--text-main:#35205A;--text-muted:#615276;}
 :host([data-state="ending"]){--facility-header:#FEF3C7;--facility-body:#FFFBEB;--facility-heading:#92400E;--facility-icon:#92400E;--facility-border:#FDE68A;--running-ink:#92400E;--text-main:#4F3219;--text-muted:#75583D;--facility-secondary-bg:#FFFFFF;--facility-secondary-text:#92400E;}
 :host([data-state="overtime"]){--facility-header:#FEE2E2;--facility-body:#FEF2F2;--facility-heading:#B91C1C;--facility-icon:#B91C1C;--facility-border:#FECACA;--running-ink:#B91C1C;--text-main:#542525;--text-muted:#794C4C;--facility-secondary-bg:#FFFFFF;--facility-secondary-text:#B91C1C;}
 :host([data-state="conflict"]){--facility-header:#FECACA;--facility-body:#FCE8E8;--facility-heading:#991B1B;--facility-icon:#991B1B;--facility-border:#F87171;--running-ink:#991B1B;--text-main:#542525;--text-muted:#794C4C;--facility-secondary-bg:#FFFFFF;--facility-secondary-text:#991B1B;}
 :host{display:flex;flex-direction:column;min-width:0;overflow:hidden;border:1px solid var(--facility-border);border-radius:12px;background:var(--facility-body);color:var(--text-main);box-shadow:var(--shadow-main);padding:0;}
 .frost-header{--sport-icon-color:var(--facility-icon);display:grid;grid-template-columns:28px minmax(0,1fr);gap:4px 10px;align-items:center;min-height:100px;padding:12px;background:var(--facility-header);color:var(--facility-heading);border-bottom:1px solid var(--facility-border);}
 .frost-title{min-width:0;}h2{margin:0 0 3px;color:var(--facility-heading);font:600 16px/1.3 var(--font-main);overflow-wrap:anywhere;}
 small{display:block;font:400 14px/1.35 var(--font-main);color:var(--text-muted);overflow-wrap:anywhere;}
 .frost-status{grid-column:2;justify-self:start;display:inline-flex;align-items:center;gap:5px;font:600 14px/1.3 var(--font-main);color:var(--facility-heading);}
 .frost-status::before{content:'';width:6px;height:6px;border-radius:50%;background:var(--running-ink);flex-shrink:0;}
 .frost-status.paused::before{background:var(--warning-accent);}
 :host(.compact-facility) .frost-header{min-height:54px;padding:8px 12px;grid-template-columns:22px minmax(0,1fr) auto;gap:3px 8px}:host(.compact-facility) .frost-status{grid-column:3;grid-row:1 / span 2;font-size:12px}:host(.compact-facility) .frost-title h2{font-size:16px;margin:0}:host(.compact-facility) .frost-title small{font-size:12px}:host(.compact-facility) ao-sport-icon{width:22px}
 @media(max-width:600px){.frost-header{padding:10px;gap:4px 7px;}h2{font-size:14px;}}
`]})
export class FacilityCardComponent {
 @HostBinding('attr.data-state') get cardState():string {const s=this.status.toLowerCase();return s.includes('conflict')?'conflict':s.includes('overtime')?'overtime':s.includes('ending')?'ending':s.includes('reserved')?'reserved':s.includes('progress')||s.includes('running')||s.includes('paused')?'running':'available';}
 @HostBinding('attr.data-sport') get sportIdentity():string {return this.sport.toUpperCase();}
 @HostBinding('class.compact-facility') @Input() compact=false;
 @Input() facilityTitle='';@Input() context='';@Input() sport='';@Input() status='';@Input() paused=false;
}
