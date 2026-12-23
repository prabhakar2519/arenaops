import {Component,Input,inject} from '@angular/core';
import {CommonModule} from '@angular/common';
import {PresenceBadgeComponent} from './presence-badge.component';
import {TeamPresenceApi,PresenceMember} from './presence.service';
/** Reusable "Team now" summary for Staff & Coaches, Training Dashboard and Live Floor. Read-only and current. */
@Component({selector:'ao-team-presence',standalone:true,imports:[CommonModule,PresenceBadgeComponent],template:`
<section class="team-presence" aria-label="Team presence" title="Application connectivity only; not attendance or productivity evidence" *ngIf="api.team$ | async as state">
 <div class="summary"><strong>Team now</strong>
  <ng-container *ngIf="state.data as d;else unavailable"><ng-container *ngIf="counts(d.members) as t"><span class="count online"><i aria-hidden="true"></i>{{t.online}} online</span><span class="count" *ngIf="t.away&&!compact">{{t.away}} away</span><span class="count" *ngIf="!compact">{{t.offline}} offline</span><small *ngIf="t.noLogin&&!compact">{{t.noLogin}} without app access</small><small *ngIf="filter">{{filter==='COACH'?'Coaches':''}} · current</small></ng-container><small *ngIf="!state.available" class="stale">Presence refresh failed · showing last known</small></ng-container>
  <ng-template #unavailable><small class="stale">Presence is unavailable right now. Status is unknown, not offline.</small></ng-template>
  <button type="button" class="toggle" *ngIf="state.data?.members?.length&&!expanded" (click)="open=!open" [attr.aria-expanded]="open">{{open?'Hide team':'Show team'}}</button>
 </div>
 <ul *ngIf="state.data&&(open||expanded)" [class.filtered]="filter">
  <li *ngFor="let m of members(state.data.members)"><span class="name">{{m.name}}<small>{{role(m)}}</small></span><ao-presence-badge [status]="m.status" [lastSeenAt]="m.lastSeenAt"/></li>
 </ul>
 <p class="note" *ngIf="!compact">Current app connectivity. Not attendance, productivity or payroll evidence.</p>
</section>`,styles:[`:host{display:block;min-width:0;margin:8px 0}.team-presence{border:1px solid var(--border-main,#d8e1e8);border-radius:10px;background:var(--bg-card,#fff);padding:8px 12px;font-size:12px}.summary{display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px}.summary strong{font-size:12px}.count{display:inline-flex;align-items:center;gap:5px;color:var(--text-muted)}.count.online{color:#047857;font-weight:600}.count.online i{width:8px;height:8px;border-radius:50%;background:#10b981}small{color:var(--text-muted);font-size:11px}.stale{color:var(--warning-text,#92400e)}.toggle{margin-left:auto;border:0;background:transparent;color:var(--brand,#047857);font-size:12px;min-height:32px;cursor:pointer}ul{list-style:none;margin:6px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:2px 16px}li{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 0;border-top:1px solid var(--border-main,#d8e1e8);min-width:0}.name{display:flex;flex-direction:column;min-width:0;overflow:hidden;text-overflow:ellipsis}.name small{font-size:10px}.note{margin:6px 0 0;font-size:10px;color:var(--text-muted)}:host-context(body.dark-green) .count.online{color:#6ee7b7}`]})
export class TeamPresenceComponent {
 readonly api=inject(TeamPresenceApi);
 /** Optional role filter: 'COACH' shows coaches/instructors only. */
 @Input() filter:''|'COACH'='';@Input() expanded=false;@Input() compact=false;open=false;
 members(rows:PresenceMember[]){const order:Record<string,number>={ONLINE:0,AWAY:1,OFFLINE:2,NO_LOGIN:3};return rows.filter(m=>!this.filter||(m.roles||[]).some(r=>r==='COACH'||r==='INSTRUCTOR')||m.designation==='COACH').sort((a,b)=>(order[a.status]??9)-(order[b.status]??9)||a.name.localeCompare(b.name));}
 counts(rows:PresenceMember[]){const list=this.members(rows);return {online:list.filter(m=>m.status==='ONLINE').length,away:list.filter(m=>m.status==='AWAY').length,offline:list.filter(m=>m.status==='OFFLINE').length,noLogin:list.filter(m=>m.status==='NO_LOGIN').length};}
 role(m:PresenceMember){const roles=m.roles||[];return roles.includes('MANAGER')?'Manager':roles.some(r=>r==='COACH'||r==='INSTRUCTOR')?'Coach':'Staff';}
}
