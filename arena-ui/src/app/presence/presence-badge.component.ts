import {Component,Input} from '@angular/core';
import {CommonModule} from '@angular/common';
import {PresenceStatus,lastSeenText,presenceLabel} from './presence.service';
/** Colour is never the only signal: the status word is always rendered (visually or for assistive technology). */
@Component({selector:'ao-presence-badge',standalone:true,imports:[CommonModule],template:`<span class="presence" [attr.data-status]="status||'UNKNOWN'" [attr.title]="title"><i aria-hidden="true"></i><span [class.sr-only]="compact">{{label}}</span><small *ngIf="showLastSeen&&status!=='ONLINE'&&status!=='NO_LOGIN'&&!compact">{{seen}}</small><span class="sr-only" *ngIf="compact&&showLastSeen&&status!=='ONLINE'"> · {{seen}}</span></span>`,
 styles:[`:host{display:inline-flex;min-width:0}.presence{display:inline-flex;align-items:center;gap:5px;font-size:11px;color:var(--text-muted,#526473);white-space:nowrap}i{width:8px;height:8px;border-radius:50%;flex:none;background:#94a3b8;box-shadow:0 0 0 2px var(--bg-card,#fff)}[data-status=ONLINE] i{background:#10b981}[data-status=ONLINE]>span{color:#047857;font-weight:600}[data-status=AWAY] i{background:#d97706}[data-status=AWAY]>span{color:#92400e}[data-status=NO_LOGIN] i{background:transparent;border:1px dashed #94a3b8}[data-status=UNKNOWN] i{background:transparent;border:1px solid #94a3b8}small{font-size:10px;color:var(--text-muted)}:host-context(body.dark-green) [data-status=ONLINE]>span{color:#6ee7b7}:host-context(body.dark-green) [data-status=AWAY]>span{color:#fcd34d}.sr-only{position:absolute!important;width:1px!important;height:1px!important;overflow:hidden!important;clip:rect(0,0,0,0)!important;white-space:nowrap!important}`]})
export class PresenceBadgeComponent {
 @Input() status:PresenceStatus|null|undefined;@Input() lastSeenAt:string|null|undefined;@Input() compact=false;@Input() showLastSeen=true;
 get label(){return presenceLabel(this.status);}
 get seen(){return lastSeenText(this.lastSeenAt);}
 get title(){return this.label+(this.status==='ONLINE'||this.status==='NO_LOGIN'?'':' · '+this.seen)+' · current app connectivity, not attendance';}
}
