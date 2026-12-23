import {Component,Input,OnDestroy,OnChanges} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {ArenaFormsModule} from '../ui/standard/form-standard.module';
import {CourtVisualComponent} from '../play/court-visual.component';
@Component({selector:'ao-marketing-demo',standalone:true,imports:[CommonModule,FormsModule,ArenaFormsModule,CourtVisualComponent],template:`
<section class="demo" aria-label="Interactive product demonstration">
 <header><div><strong>{{productName}} / Product tour</strong><small>FICTIONAL DEMONSTRATION · Browser only · No real payments</small></div><button type="button" (click)="reset()">Reset demo</button></header>
 <nav aria-label="Demo workspaces"><button *ngFor="let name of tabs" [attr.aria-pressed]="tab===name" [class.selected]="tab===name" (click)="tab=name">{{name}}</button></nav>
 <div class="demo-body">
 <ng-container *ngIf="tab==='Dashboard'||tab==='Finance'">
  <h3>{{tab==='Finance'?'Finance Centre':'Business Overview'}}</h3><p>Northside Sports · Illustrative trading day</p>
  <div class="metrics"><div><small>Collected</small><strong>₹18,400</strong></div><div><small>Outstanding</small><strong>₹2,600</strong></div><div><small>Active sessions</small><strong>3</strong></div><div><small>Facility utilization</small><strong>68%</strong></div></div>
  <div class="report-grid"><div class="chart"><h4>Collections over seven sample days</h4><div class="bars" role="img" aria-label="Daily sample collections: 8000, 12000, 9500, 14500, 11000, 16000 and 18400 rupees"><div *ngFor="let v of bars;index as i"><span [style.height.%]="v / 200"></span><small>{{days[i]}}</small></div></div></div><div><h4>Collections by source</h4><p>Facility sessions <b>₹10,400</b></p><p>Training fees <b>₹6,000</b></p><p>Memberships <b>₹2,000</b></p></div></div>
  <div class="table-scroll"><table><caption>Fictional payment records</caption><thead><tr><th>Customer</th><th>Source</th><th>Amount</th><th>Status</th></tr></thead><tbody><tr><td>Meera Shah</td><td>Training fee</td><td>₹3,000</td><td>Collected</td></tr><tr><td>Arjun Nair</td><td>Court booking</td><td>₹500</td><td>Collected</td></tr><tr><td>Riya Sen</td><td>Membership</td><td>₹2,600</td><td>Outstanding</td></tr></tbody></table></div>
 </ng-container>
 <ng-container *ngIf="tab==='Snooker'">
  <h3>Live Floor · Snooker</h3><p>Select a table, start a session and preview a sample bill.</p><div class="facilities"><article *ngFor="let n of [1,2,3]" [class.chosen]="table===n"><div class="snooker" aria-label="Green baize snooker table"><i></i><i></i><i></i><i></i><i></i><i></i><span class="ball white"></span><span class="ball red"></span><span class="ball yellow"></span></div><h4>Table {{n}}</h4><p>{{table===n&&running?'Running':table===n?'Selected':'Available'}}</p><button (click)="selectTable(n)" [disabled]="running" [attr.aria-pressed]="table===n">Select table {{n}}</button></article></div>
  <div class="action-row"><strong class="timer">{{duration}}</strong><span>Sample rate ₹240 / hour · 15-minute minimum</span><button (click)="start()" [disabled]="running||!table">Start simulated session</button><button (click)="end()" [disabled]="!running">End simulated session</button></div>
 </ng-container>
 <ng-container *ngIf="tab==='Badminton'">
  <h3>Bookings · Badminton</h3><p>Choose a court and sample slot. Reservations stay in this browser.</p><div class="facilities"><article *ngFor="let n of [1,2,3]" [class.chosen]="court===n"><ao-court-visual [surfaceType]="n===3?'WOODEN':'SYNTHETIC'"/><h4>Court {{n}}</h4><button (click)="court=n" [attr.aria-pressed]="court===n">Select court {{n}}</button></article></div>
  <div class="action-row"><label>Sample time slot<select [(ngModel)]="slot" name="demoSlot"><option>17:00–18:00</option><option>18:00–19:00</option><option>19:00–20:00</option></select></label><span>Illustrative fee ₹500 / hour</span><button (click)="reserve()" [disabled]="!court||reserved.includes(court+'|'+slot)">Simulate reservation</button></div><ul><li *ngFor="let r of reserved">Court {{r.replace('|',' · ')}} · Reserved in demo</li></ul>
 </ng-container>
 <ng-container *ngIf="tab==='Academy'">
  <h3>Smart Attendance · Evening skills</h3><p>Badminton · 17:00–18:00 · Coach Leela · Court 2</p><div class="action-row"><strong>{{present}} present / {{students.length}} students</strong><button (click)="markRemaining()" [disabled]="confirmed">Mark remaining present</button><button (click)="confirm()" [disabled]="confirmed">Confirm sample attendance</button></div>
  <div *ngFor="let s of students" class="roster"><span class="initials">{{s.initials}}</span><div><strong>{{s.name}}</strong><small>{{s.id}} · Fictional student</small></div><label>Attendance for {{s.name}}<select [(ngModel)]="s.status" [name]="s.id" [disabled]="confirmed"><option>Unmarked</option><option>Present</option><option>Absent</option><option>Late</option><option>Approved leave</option></select></label></div><button *ngIf="confirmed" (click)="confirmed=false">Correct sample attendance</button>
 </ng-container>
 <ng-container *ngIf="tab==='Memberships'">
 <h3>Training Memberships</h3><p>Sample plans illustrate product workflows; these are not platform subscription offers.</p><div class="facilities"><article><small>DURATION · Badminton</small><h4>Monthly skills</h4><strong class="price">₹2,000</strong><p>Fixed 30 days · Rolling billing</p><p>Sport-level eligibility</p><button (click)="membershipMessage='Sample plan selected. No membership has been assigned.'">Review sample plan</button></article><article><small>SESSIONS · Badminton</small><h4>Skills 12</h4><strong class="price">₹3,000</strong><p>12 confirmed sessions · 60-day validity</p><p>Check-in alone does not deduct credit</p><button (click)="membershipMessage='12-session sample plan selected. No membership has been assigned.'">Review sample sessions</button></article></div><div class="renewal"><strong>Riya Sen · Monthly skills</strong><p>{{renewed?'Renewal payment awaited':'Expiring in 7 sample days'}} · ₹2,000 projected renewal fee</p><button [disabled]="renewed" (click)="renewed=true;membershipMessage='One sample renewal prepared. Payment has not been collected.'">Prepare sample renewal</button></div><p role="status">{{membershipMessage}}</p>
 </ng-container>
 <p role="status" class="demo-message">{{message}}</p>
 </div>
</section>`,styleUrl:'./marketing-demo.component.scss'})
export class MarketingDemoComponent implements OnDestroy,OnChanges {
 @Input() productName='';@Input() initialTab='Dashboard';tab='Dashboard';readonly tabs=['Dashboard','Snooker','Badminton','Academy','Finance','Memberships'];
 table=0;court=0;slot='17:00–18:00';reserved:string[]=[];running=false;seconds=0;private started=0;private timer?:ReturnType<typeof setInterval>;message='';confirmed=false;renewed=false;membershipMessage='';
 students=this.roster();readonly bars=[8000,12000,9500,14500,11000,16000,18400];readonly days=['M','T','W','T','F','S','S'];
 ngOnChanges(){if(this.tabs.includes(this.initialTab))this.tab=this.initialTab;}
 roster(){return [{name:'Meera Shah',initials:'MS',id:'DEMO-01',status:'Present'},{name:'Arjun Nair',initials:'AN',id:'DEMO-02',status:'Unmarked'},{name:'Riya Sen',initials:'RS',id:'DEMO-03',status:'Absent'},{name:'Dev Patel',initials:'DP',id:'DEMO-04',status:'Unmarked'}];}
 get present(){return this.students.filter(s=>s.status==='Present').length;}
 get duration(){return `${Math.floor(this.seconds/3600).toString().padStart(2,'0')}:${Math.floor(this.seconds/60)%60<10?'0':''}${Math.floor(this.seconds/60)%60}:${(this.seconds%60).toString().padStart(2,'0')}`;}
 selectTable(n:number){if(!this.running)this.table=n;}
 start(){if(this.running||!this.table)return;this.running=true;this.started=Date.now();this.message='Simulated session running. No real session was started.';this.timer=setInterval(()=>this.seconds=Math.floor((Date.now()-this.started)/1000),1000);}
 end(){if(!this.running)return;clearInterval(this.timer);this.running=false;this.message=`Sample bill: ₹${Math.max(60,Math.ceil(this.seconds/60)*4)} at the illustrative rate. No payment requested.`;}
 reserve(){const k=this.court+'|'+this.slot;if(!this.court||this.reserved.includes(k))return;this.reserved.push(k);this.message='Sample reservation saved in browser memory.';}
 markRemaining(){if(!this.confirmed)for(const s of this.students)if(s.status==='Unmarked')s.status='Present';}
 confirm(){if(this.students.some(s=>s.status==='Unmarked')){this.message='Review all unmarked students before confirming.';return;}this.confirmed=true;this.message='Sample attendance confirmed. No student records were changed.';}
 reset(){clearInterval(this.timer);this.table=0;this.court=0;this.seconds=0;this.running=false;this.reserved=[];this.students=this.roster();this.confirmed=false;this.renewed=false;this.membershipMessage='';this.message='Demo reset.';}
 ngOnDestroy(){clearInterval(this.timer);}
}
