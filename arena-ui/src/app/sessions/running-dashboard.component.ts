import {BusinessCurrencySymbolPipe,BusinessMoneyPipe} from '../finance/finance.service';
import {ArenaFormsModule} from '../ui/standard/form-standard.module';
import {SessionOperationsComponent} from '../play/session-operations.component';
import {FacilityOperationsApi,OperationsContext,DEFAULT_OPERATIONS,Availability,TransferOptions,Destination} from '../play/facility-operations.service';
import {overdueBadminton,academyTimestamp} from './badminton-overdue';
import {FacilityCardComponent} from '../ui/facility-card.component';
import {FacilityVisualComponent} from '../facilities/facility-visual.component';
import {PlayCalendar, PlayApi} from '../play/play-api.service';
import {facilityCheckinUrl} from '../checkin/facility-qr.utils';
import {MVP_FEATURES} from '../features';
import {BarcodeFormat,QRCodeWriter} from '@zxing/library';
import { CommonModule } from '@angular/common';
import { AfterViewChecked, Component, ElementRef, OnDestroy, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DashboardInformationService } from './dashboard-information.service';
import { interval, Subscription } from 'rxjs';
import { apiError } from '../api-error';
import { AuthService } from '../services/auth';
import { TeamPresenceComponent } from '../presence/team-presence.component';
import { WorkspaceAccessService } from '../navigation/workspace-access.service';
import { StaffCollections, RunningDashboard, RunningSession, RunningSessionsService, SessionFacility,CustomerCheckin,FacilityQr,StopQuote,DiscountInbox,DiscountRequest } from './running-sessions.service';

@Component({ selector: 'app-running-dashboard', standalone: true, imports:[BusinessCurrencySymbolPipe,BusinessMoneyPipe,ArenaFormsModule,CommonModule, FormsModule, RouterLink,FacilityCardComponent,FacilityVisualComponent,SessionOperationsComponent,TeamPresenceComponent], templateUrl: './running-dashboard.component.html', styleUrls: ['./running-dashboard.component.scss','./dashboard-structure.scss'] })
export class RunningDashboardComponent implements OnInit, OnDestroy, AfterViewChecked {
  layout:'GRID'|'LIST'='GRID';activeState='';showPastSlots=false;customerSearch='';
  get heldFacilities(){return this.activeFacilities.filter(f=>!f.available&&!this.running.some(s=>s.facilityId===f.id));}
  get sampledTime(){return this.sampledAt;}
  get isFloor(){return ['ALL','AVAILABLE','RUNNING'].includes(this.activeTab);}
  get activeFacilities(){return (this.data?.facilities||[]).filter(f=>f.active&&f.configured);}
  selectFloor(value:string){if(['ALL','AVAILABLE','RUNNING'].includes(value)){this.activeTab=value as typeof this.activeTab;this.activeState='';}}
  setLayout(value:'GRID'|'LIST'){this.layout=value;try{localStorage.setItem('arena.live-floor.layout',value);}catch{}}
  trackSession(_:number,s:RunningSession){return s.id;}trackFacility(_:number,f:SessionFacility){return f.id;}
  hasFacilityVisual(sport:string,type:string):boolean {return sport?.toUpperCase()==='BADMINTON' || (sport?.toUpperCase()==='SNOOKER' && ['ENGLISH','SEMI_ENGLISH','FRENCH','POOL'].includes(type));}
  maskMobile(value:string){return value.length>4?'•••• '+value.slice(-4):value;}
  checkinRemaining(c:CustomerCheckin){const n=Math.max(0,Math.ceil((new Date(c.expiresAt).getTime()-this.now)/1000));return n?n+'s remaining':'Expired';}
  deadline(s:RunningSession){return this.operations.deadlines?.find(d=>d.sessionId===s.id)?.deadline||s.plannedEndAt||'';}
  acknowledge(id:number){if(this.busy)return;this.busy=true;this.ops.acknowledge(id).subscribe({next:()=>{this.busy=false;this.refresh(false);},error:e=>{this.busy=false;this.error=apiError(e).description;}});}
  get visibleReservationHours(){return this.reservationHours.filter(h=>this.showPastSlots||h.status!=='Past');}
  // Smart reservation helpers: local academy timestamps only; the backend remains authoritative for overlap, hours and price.
  reservationMinutes=60;reservationEstimate:number|null=null;calendarNotice='';private reservationQuoteGeneration=0;
  readonly durationShortcuts=[30,60,90,120];
  private shiftLocal(local:string,minutes:number):string{return new Date(Date.parse(local.slice(0,16)+':00Z')+minutes*60000).toISOString().slice(0,16);}
  private localMinutes(from:string,to:string):number{return Math.round((Date.parse(to.slice(0,16)+':00Z')-Date.parse(from.slice(0,16)+':00Z'))/60000);}
  get flexibleReservation():boolean{return !!this.startTarget&&this.startTarget.sport!=='BADMINTON';}
  setReservationMinutes(value:number):void{const minutes=Math.round(Number(value));if(!this.reservedStart||!Number.isFinite(minutes)||minutes<1)return;this.reservationMinutes=minutes;this.reservedEnd=this.shiftLocal(this.reservedStart,minutes);this.reservationChanged();}
  reservationStartChanged():void{if(this.flexibleReservation&&this.reservedStart)this.reservedEnd=this.shiftLocal(this.reservedStart,this.reservationMinutes);this.reservationChanged();}
  reservationEndChanged():void{if(this.reservedStart&&this.reservedEnd){const minutes=this.localMinutes(this.reservedStart,this.reservedEnd);if(minutes>0)this.reservationMinutes=minutes;}this.reservationChanged();}
  reservationChanged():void{this.error='';const generation=++this.reservationQuoteGeneration;this.reservationEstimate=null;if(!this.reservationMode||!this.startTarget||!this.reservedStart||!this.reservedEnd||this.reservedEnd<=this.reservedStart)return;this.play.quote(this.startTarget.id,this.reservedStart,this.reservedEnd).subscribe({next:p=>{if(generation===this.reservationQuoteGeneration)this.reservationEstimate=p.amount;},error:()=>{if(generation===this.reservationQuoteGeneration)this.reservationEstimate=null;}});}
  private bookingWindow(b:{status:string;startedAt?:string|null;plannedEndAt?:string|null;reservedStart?:string|null;reservedEnd?:string|null}):{start:string;end:string|null;running:boolean}{const running=b.status==='STARTED';return {running,start:((running?b.startedAt:b.reservedStart)||'').slice(0,16),end:((running?b.plannedEndAt:b.reservedEnd)||'').slice(0,16)||null};}
  private get facilityBookings():any[]{const id=this.startTarget?.id;return ((this.reservationCalendar?.bookings||[...this.reserved,...this.running]) as any[]).filter(b=>b.facilityId===id&&(b.status==='STARTED'||b.status==='RESERVED'));}
  get reservationTimeline():{start:string;end:string;kind:'FREE'|'BOOKED'|'RUNNING'|'TRAINING';label:string;expected:boolean;width:number}[]{
    if(!this.startTarget||!this.reservationDate)return [];
    const policy=this.reservationCalendar?.policy,hm=(v:string)=>v.slice(0,5);
    const dayEnd=policy&&hm(policy.closesAt)!=='00:00'?this.reservationDate+'T'+hm(policy.closesAt):this.shiftLocal(this.reservationDate+'T00:00',1440);
    let dayStart=this.reservationDate+'T'+(policy?hm(policy.opensAt):'00:00');const now=this.academyTime(this.now).slice(0,16);
    if(!this.showPastSlots&&now>dayStart)dayStart=now<dayEnd?now:dayEnd;
    if(dayStart>=dayEnd)return [];
    const span=this.localMinutes(dayStart,dayEnd),rows:{start:string;end:string;kind:'FREE'|'BOOKED'|'RUNNING'|'TRAINING';label:string;expected:boolean;width:number}[]=[];
    const push=(start:string,end:string,kind:'FREE'|'BOOKED'|'RUNNING'|'TRAINING',label:string,expected:boolean)=>{if(end>start)rows.push({start,end,kind,label,expected,width:Math.max(2,this.localMinutes(start,end)/span*100)});};
    const items=this.facilityBookings.map(b=>({...this.bookingWindow(b),training:!!b.trainingBatchId,name:b.playerName as string|null})).filter(b=>b.start&&b.start<dayEnd&&(!b.end||b.end>dayStart)).sort((a,b)=>a.start.localeCompare(b.start));
    let cursor=dayStart,expected=false;
    for(const b of items){const start=b.start<cursor?cursor:b.start;push(cursor,start,'FREE',expected?'Expected free · not guaranteed':'Free',expected);
      const end=b.end?(b.end<dayEnd?b.end:dayEnd):(now>start?(now<dayEnd?now:dayEnd):start);
      push(start,end,b.running?'RUNNING':b.training?'TRAINING':'BOOKED',b.running?(b.end?'Running · planned end '+b.end.slice(11):'Running · open-ended'):(b.training?'Training':'Reserved')+(b.name?' · '+b.name:''),false);
      if(b.running)expected=true;if(end>cursor)cursor=end;}
    push(cursor,dayEnd,'FREE',expected?'Expected free · not guaranteed':'Free',expected);
    return rows;
  }
  selectTimelineGap(row:{start:string;kind:string;expected:boolean}):void{if(row.kind!=='FREE'||row.expected)return;this.reservedStart=row.start;this.reservationStartChanged();}
  get reservationOverlap():string{if(!this.reservedStart||!this.reservedEnd||this.reservedEnd<=this.reservedStart)return '';const hit=this.facilityBookings.map(b=>({...this.bookingWindow(b),training:!!b.trainingBatchId})).find(b=>!!b.start&&b.start<this.reservedEnd&&(!b.end||b.end>this.reservedStart));if(!hit)return '';return hit.running?`Overlaps a running session${hit.end?' planned to end at '+hit.end.slice(11):' with no planned end'}. Choose a later start or another facility.`:`Overlaps ${hit.training?'a training allocation':'a reservation'} ${hit.start.slice(11)}–${(hit.end||'').slice(11)}. Choose a free window.`;}
  // Walk-in visibility: confirmed availability comes from the floor snapshot; running planned ends are expectations only.
  get walkInOptions():{free:{facility:SessionFacility;next?:RunningSession}[];expected:{session:RunningSession;at:string}[]}{const t=this.startTarget;if(!t||this.reservationMode||this.checkinTarget)return {free:[],expected:[]};return {free:this.available.filter(f=>f.id!==t.id&&f.sportId===t.sportId).map(facility=>({facility,next:this.upcoming(facility.id)})).slice(0,6),expected:this.running.filter(s=>s.sportId===t.sportId&&!!this.deadline(s)).map(session=>({session,at:this.deadline(session)})).sort((a,b)=>a.at.localeCompare(b.at)).slice(0,4)};}
  useWalkInFacility(facility:SessionFacility):void{this.startTarget=facility;this.availability=null;this.error='';this.previewPrice();}
  checkinAvailability(c:CustomerCheckin):string{const f=this.data?.facilities.find(f=>f.id===c.facilityId);if(!f)return 'Unknown';if(this.running.some(s=>s.facilityId===f.id))return 'Running';if(!f.available)return 'Reserved';const next=this.upcoming(f.id);return next?.reservedStart?'Available until '+next.reservedStart.slice(11,16):'Available';}
  get matchingCustomers(){const q=this.customerSearch.trim().toLowerCase();return this.knownCustomers.filter(c=>!q||[c.name,c.mobile].some(s=>s.toLowerCase().includes(q)));}
  operationsSessionId=0;
  private access=inject(WorkspaceAccessService);
  /** Floor action visibility from the same effective permissions the server enforces (owners/managers: all). */
  can(permission:string):boolean {return this.auth.hasRole('OWNER')||this.auth.hasRole('MANAGER')||this.access.floorPermissions().includes(permission);}
  /** Today's own collections (and the team's when permitted); never business revenue. */
  collections:StaffCollections|null=null;
  private loadCollections():void {if(!this.can('COLLECT_PAYMENTS')&&!this.can('TEAM_COLLECTIONS')){this.collections=null;return;}this.service.myCollections().subscribe({next:c=>this.collections=c,error:()=>this.collections=null});}
  readonly ops=inject(FacilityOperationsApi);operations:OperationsContext={canOperate:false,policies:[],notices:[]};
  availability:Availability|null=null;transferTarget:RunningSession|null=null;transferOptions:TransferOptions|null=null;transferChoice:Destination|null=null;transferConfirmed=false;
  knownCustomers:{id:number;name:string;mobile:string}[]=[];knownCustomerId:number|undefined;creditInfo:any=null;creditApprovalReason='';
  policy(sport:number){return this.operations.policies.find(p=>p.sportId===sport)?.settings||DEFAULT_OPERATIONS;}
  upcoming(id:number):RunningSession|undefined {const b=this.nextBooking(id);const sport=this.data?.facilities.find(f=>f.id===id)?.sportId||0;return b&&this.minutesUntil(b.reservedStart!)<=this.policy(sport).upcomingMinutes?b:undefined;}
  chooseKnownCustomer(){const c=this.knownCustomers.find(c=>c.id===this.knownCustomerId);this.creditInfo=null;if(c){this.playerName=c.name;this.playerMobile=c.mobile;this.ops.credit(c.id).subscribe({next:v=>this.creditInfo=v,error:e=>this.error=apiError(e).description});}}
  openTransfer(s:RunningSession){this.error='';this.transferTarget=s;this.transferChoice=null;this.transferOptions=null;this.transferConfirmed=false;this.ops.options(s.id).subscribe({next:v=>this.transferOptions=v,error:e=>this.error=apiError(e).description});}
  transferRateLabel(d:Destination){const current=this.transferOptions?.currentRate??d.hourlyRate;return d.hourlyRate>current?'Rate increases':d.hourlyRate<current?'Rate decreases':'Same rate';}
  confirmTransfer(){if(!this.transferTarget||!this.transferOptions||!this.transferChoice||!this.transferConfirmed||this.busy)return;this.busy=true;this.ops.transfer(this.transferTarget.id,this.transferOptions.version,this.transferChoice).subscribe({next:()=>{this.busy=false;this.transferTarget=null;this.message='Facility transferred. Session timer and bill continue.';this.refresh();},error:e=>{this.busy=false;this.error=apiError(e).description;this.transferConfirmed=false;}});}
  selectAlternative(d:Destination,shorter=false){if(!this.startTarget)return;const f=this.data?.facilities.find(f=>f.id===d.facilityId);if(!f)return;this.startTarget=f;if(shorter&&d.expectedEnd)this.durationMinutes=Math.max(1,Math.round((Date.parse(d.expectedEnd+'Z')-Date.parse(this.academyTime(this.now)+'Z'))/60000));this.availability=null;this.previewPrice();this.message='Alternative selected. Review the duration and price, then confirm Start session.';}
  @ViewChild('dashboardTabs') private dashboardTabs?: ElementRef<HTMLElement>;
  private revealedTab?: HTMLElement;
  ngAfterViewChecked(): void {
    const strip = this.dashboardTabs?.nativeElement;
    const selected = strip?.querySelector<HTMLElement>('button.active');
    if (!strip || !selected || selected === this.revealedTab) return;
    this.revealedTab = selected;
    // Scroll only the strip: scrollIntoView would also move the page vertically.
    const bounds = strip.getBoundingClientRect();
    const tab = selected.getBoundingClientRect();
    if (tab.left < bounds.left + 8) strip.scrollLeft -= bounds.left + 8 - tab.left;
    else if (tab.right > bounds.right - 8) strip.scrollLeft += tab.right - bounds.right + 8;
  }
readonly features=MVP_FEATURES;  private readonly service = inject(RunningSessionsService);
  readonly auth = inject(AuthService);
  readonly information = inject(DashboardInformationService);
  private readonly route = inject(ActivatedRoute);
  private viewSubscription?: Subscription;
  private poll?: Subscription;
  private checkinPoll?: Subscription;
  private checkinRequest?: Subscription;
  private checkinLoading=false;
  private ticker?: Subscription;
  qrError='';qrNeedsSetup=false;qrFacility:SessionFacility|null=null;
  pendingCheckins:CustomerCheckin[]=[];checkinError='';qr:FacilityQr|null=null;qrImage='';qrBusy=false;checkinTarget:CustomerCheckin|null=null;checkinEnd='';
  loadCheckins():void {if(this.checkinLoading)return;this.checkinLoading=true;this.checkinRequest=this.service.checkins().subscribe({next:rows=>{this.pendingCheckins=rows.filter(c=>new Date(c.expiresAt).getTime()>this.now);this.checkinError='';},error:()=>{this.checkinLoading=false;this.checkinError='Customer check-ins could not be refreshed. Retry before starting.';},complete:()=>{this.checkinLoading=false;}});}
  startCheckinPolling(period=2000):void {this.checkinPoll?.unsubscribe();this.loadCheckins();this.checkinPoll=interval(period).subscribe(()=>this.loadCheckins());}
  customerReady(id:number):boolean{return this.pendingCheckins.some(c=>c.facilityId===id&&new Date(c.expiresAt).getTime()>this.now);}
  checkinDisplayUrl(url:string,origin=window.location.origin,env=window.ARENAOPS_CONFIG?.arenaEnv):string {
    return facilityCheckinUrl(url,origin,env);
  }
  showQr(facility:SessionFacility):void {if(this.features.snookerFacilitiesOnly&&facility.sport!=='SNOOKER')return;if(this.qrBusy)return;this.qrBusy=true;this.qrError='';this.qrNeedsSetup=false;this.qrFacility=facility;this.service.issueCheckinQr(facility.id).subscribe({next:q=>{try{const url=this.checkinDisplayUrl(q.url);q={...q,url};const matrix=new QRCodeWriter().encode(url,BarcodeFormat.QR_CODE,280,280,new Map());const canvas=document.createElement('canvas');canvas.width=matrix.getWidth();canvas.height=matrix.getHeight();const ctx=canvas.getContext('2d');if(!ctx)throw Error();const data=ctx.createImageData(canvas.width,canvas.height);for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){const i=(y*canvas.width+x)*4,v=matrix.get(x,y)?0:255;data.data[i]=v;data.data[i+1]=v;data.data[i+2]=v;data.data[i+3]=255;}ctx.putImageData(data,0,0);this.qrImage=canvas.toDataURL('image/png');this.qr=q;}catch{this.qrError='QR display is unavailable. Quick Start is still available.';}this.qrBusy=false;},error:e=>{this.qrBusy=false;const error=apiError(e);this.qrNeedsSetup=error.errorCode==='PUBLIC_SITE_NOT_PUBLISHED';this.qrError=this.qrNeedsSetup&&!this.features.publicClubWebsite?'QR check-in is unavailable for this club. Manual Start session remains available.':error.description;}});}
  openCheckin(c:CustomerCheckin):void {const f=this.data?.facilities.find(f=>f.id===c.facilityId);if(!f)return;this.openStart(f);this.checkinTarget=c;this.playerName=c.name;this.playerMobile=c.mobile;this.checkinError='';}
  confirmCheckin():void {if(!this.checkinTarget||this.busy)return;this.busy=true;this.service.confirmCheckin(this.checkinTarget.id,this.plannedEndAt||undefined).subscribe({next:()=>{this.busy=false;this.checkinTarget=null;this.startTarget=null;this.message='Customer session started.';this.activeTab='RUNNING';this.refresh();},error:e=>{this.busy=false;this.checkinError=e.status===409?'This table is running or reserved for that time. Refresh and choose another time, or use another facility.':apiError(e).description;}});}
  cancelCheckin(c:CustomerCheckin):void {if(this.busy)return;this.busy=true;this.service.cancelCheckin(c.id).subscribe({next:()=>{this.busy=false;this.loadCheckins();},error:e=>{this.busy=false;this.checkinError=apiError(e).description;}});}
  data: RunningDashboard | null = null;
  /** Amount collected since the previous refresh, shown briefly on the Collected today tile. */
  collectionDelta:number|null=null;private collectionDeltaTimer?:ReturnType<typeof setTimeout>;
  /** Highlights a new collection between refreshes (same business day); a lower value (new day/refund) only updates the total. */
  noteCollection(previous:number|null|undefined,next:number|null|undefined):void {
   if(previous==null||next==null||!(next>previous))return;
   this.collectionDelta=Math.round((next-previous)*100)/100;clearTimeout(this.collectionDeltaTimer);
   this.collectionDeltaTimer=setTimeout(()=>this.collectionDelta=null,8000);
  }
  loading = true; busy = false; error = ''; message = '';
  errorCorrelationId?: string;
  now = Date.now();private sampledAt=Date.now();
  startTarget: SessionFacility | null = null;
  playerName = '';
  playerMobile = '';
  readonly play=inject(PlayApi);
  eligibleMemberships:{id:number;label:string;customerName:string;availableMinutes:number}[]=[];
  sessionMode='FIXED';durationMinutes=60;estimate:number|null=null;membershipId:number|undefined;
  extendTarget:RunningSession|null=null;extendEnd='';
  previewPrice():void {if(!this.startTarget||this.sessionMode==='OPEN'){this.estimate=null;this.plannedEndAt='';return;}const start=this.academyTime(this.now),end=this.academyTime(this.now+this.durationMinutes*60000);this.plannedEndAt=end;this.play.quote(this.startTarget.id,start,end).subscribe({next:p=>this.estimate=p.amount,error:()=>this.estimate=null});}
  get overdueBadmintonSessions():RunningSession[]{return overdueBadminton(this.running,academyTimestamp(this.now-5*60000,this.timezone));}
  courtState(s:RunningSession):string {const next=this.nextBooking(s.facilityId);if(next?.reservedStart&&next.reservedStart<=this.academyTime(this.now))return 'Reservation conflict';if(s.pausedAt)return 'Paused';const end=this.deadline(s);if(end&&end.slice(0,16)<=this.academyTime(this.now))return 'Overtime';return end&&this.minutesUntil(end)<=10?'Ending soon':'Running';}
  minutesUntil(value:string):number {return Math.max(0,Math.floor((Date.parse(value+'Z')-Date.parse(this.academyTime(this.now)+'Z'))/60000));}
  remaining(s:RunningSession):string {const end=this.deadline(s);if(!end)return 'No deadline';const diff=Math.floor((Date.parse(end+'Z')-Date.parse(this.academyTime(this.now)+'Z'))/60000);return diff<0?Math.abs(diff)+' min overtime':diff+' min remaining · '+end.slice(11,16);}
  nextBooking(id:number):RunningSession|undefined {return this.reservationsFor(id).filter(b=>!!b.reservedStart&&!!b.reservedEnd&&b.reservedEnd>this.academyTime(this.now)).sort((a,b)=>a.reservedStart!.localeCompare(b.reservedStart!))[0];}
  openExtension(s:RunningSession):void {this.extendTarget=s;this.extendEnd=this.academyTime(this.now+60*60000);}
  extendSession():void {if(!this.extendTarget||!this.extendEnd)return;this.action(this.service.extend(this.extendTarget.id,this.extendEnd),'Session extended.');this.extendTarget=null;}

  reservationMode = false;
  reservedStart = ''; reservedEnd = ''; plannedEndAt = '';
  get timezone(): string { return this.auth.academyContextValue?.timezone || 'Asia/Kolkata'; }
  private academyTime(time: number): string {
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:this.timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(time);
    const part=(type:string)=>parts.find(p=>p.type===type)?.value;return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`;
  }
  canStartReserved(session: RunningSession): boolean { const current=this.academyTime(this.now);return !!session.reservedStart && !!session.reservedEnd && current>=session.reservedStart.slice(0,16) && current<session.reservedEnd.slice(0,16); }
  get bookableFacilities(): SessionFacility[] { return (this.data?.facilities || []).filter(f=>(!this.features.snookerFacilitiesOnly||f.sport==='SNOOKER')&&f.active && f.configured && Number(f.hourlyRate)>0); }
  openReservation(): void { const facility=this.bookableFacilities[0]; if(facility)this.openStart(facility,true); }
  reservationDate = '';
  reservationCalendar: PlayCalendar | null = null;
  calendarLoading = false;
  calendarError = '';
  private calendarGeneration = 0;
  readonly sameFacility = (a: SessionFacility | null, b: SessionFacility | null) => a?.id === b?.id;
  loadReservationDay(): void {
    const generation = ++this.calendarGeneration;
    this.reservationCalendar = null; this.calendarError = ''; this.calendarLoading = false;
    if (!this.startTarget || !this.reservationDate) return;
    this.calendarNotice = '';
    const strict = this.startTarget.sport === 'BADMINTON';
    this.calendarLoading = true;
    this.play.calendar(this.startTarget.sportId, this.reservationDate).subscribe({
      next: calendar => { if (generation !== this.calendarGeneration) return; this.reservationCalendar = calendar; this.calendarLoading = false; this.selectFirstHour(); },
      error: () => { if (generation !== this.calendarGeneration) return; this.calendarLoading = false; if (strict) { this.calendarError = 'Bookings could not be loaded. Retry before reserving.'; return; } this.calendarNotice = 'Server bookings could not be loaded; showing bookings visible on this floor. Overlaps are still checked when you reserve.'; this.selectFirstHour(); }
    });
  }
  get reservationHours() {
    const policy = this.reservationCalendar?.policy;
    const minutes = (value: string) => Number(value.slice(0,2))*60 + Number(value.slice(3,5));
    const opening = policy ? minutes(policy.opensAt) : 0;
    const closing = policy ? minutes(policy.closesAt) : 1440;
    const timestamp = (minute: number) => minute === 1440 ? new Date(Date.parse(this.reservationDate+'T00:00:00Z')+86400000).toISOString().slice(0,10)+'T00:00' : this.reservationDate+'T'+String(Math.floor(minute/60)).padStart(2,'0')+':'+String(minute%60).padStart(2,'0');
    const bookings = this.reservationCalendar?.bookings || [...this.reserved, ...this.running];
    const rows = [];
    for (let minute=opening; minute+60<=closing; minute+=60) {
      const start=timestamp(minute), end=timestamp(minute+60);
      const overlaps=bookings.filter(b=>{
        const bookingStart=(b.status==='RESERVED' ? b.reservedStart : b.startedAt)?.slice(0,16);
        const bookingEnd=(b.status==='RESERVED' ? b.reservedEnd : b.plannedEndAt)?.slice(0,16);
        return b.facilityId===this.startTarget?.id && !!bookingStart && bookingStart<end && (!bookingEnd || bookingEnd>start);
      });
      const past=start<=this.academyTime(this.now);
      rows.push({start,end,label:start.slice(11)+' – '+end.slice(11),available:!past&&!overlaps.length,status:overlaps.length ? overlaps.map(b=>b.status==='STARTED'?'Running':('trainingBatchId' in b && b.trainingBatchId ? 'Training' : 'Booked')).join(', ') : past?'Past':'Available'});
    }
    return rows;
  }
  selectReservationHour(hour: {start:string;end:string}): void { this.reservedStart=hour.start; this.reservedEnd=this.flexibleReservation?this.shiftLocal(hour.start,this.reservationMinutes):hour.end; this.reservationChanged(); }
  private selectFirstHour(): void { const hour=this.reservationHours.find(h=>h.available); if(hour)this.selectReservationHour(hour); }
  stopTarget: RunningSession | null = null;
  cancelConfirmation = false;
  paidAmount = '';paymentMethod='CASH';paymentReference='';settlementMethod='CASH';settlementReference='';
  stopQuote:StopQuote|null=null;quoteLoading=false;discountAmount=0;discountReason='';private quoteGeneration=0;
  inbox:DiscountInbox={canApprove:false,requests:[]};decisionTarget:DiscountRequest|null=null;decisionApprove=true;decisionReason='';
  settlementDiscount=0;settlementDiscountReason='';
  get originalBill():number{return this.stopQuote && !this.stopTarget?.agreedAmount && this.stopQuote.durationSeconds<60&&!this.quickStop?0:Number(this.stopQuote?.originalBill||0);}
  withinDiscountAuthority(amount:number,gross:number):boolean {const p=this.stopQuote?.authority||this.service.permissions();return !!p?.discountEnabled&&(p.maxPercent==null||amount*100<=gross*p.maxPercent)&&(p.maxAmount==null||amount<=p.maxAmount)&&(p.dailyRemaining==null||amount<=p.dailyRemaining);}
  get discountPending():boolean{return this.discountAmount>0&&!this.withinDiscountAuthority(this.discountAmount,this.originalBill);}
  get payable():number{return Math.max(0,this.originalBill-(this.discountPending?0:Number(this.discountAmount||0)));}
  get outstanding():number{return Math.max(0,this.payable-Number(this.stopTarget?.paidAmount||0)-(this.markUnsettled||this.quickStop?0:Number(this.paidAmount||0)));}
  clearUnconfirmedCollection():void {if(this.markUnsettled||this.quickStop)this.paidAmount='0';}
  // QUICK and UNSETTLED are distinct stored stop types (backend gives QUICK precedence), so the UI offers exactly one option.
  get settlementOption():'COLLECT'|'LATER'|'QUICK'{return this.quickStop?'QUICK':this.markUnsettled?'LATER':'COLLECT';}
  set settlementOption(value:'COLLECT'|'LATER'|'QUICK'){this.quickStop=value==='QUICK';this.markUnsettled=value==='LATER';if(value==='COLLECT')this.collectFull();else this.clearUnconfirmedCollection();}
  get previouslyReceived():number{return Number(this.stopTarget?.paidAmount||0);}
  get amountToCollect():number{return Math.max(0,this.payable-this.previouslyReceived);}
  collectFull():void{this.paidAmount=String(this.amountToCollect);}
  settlementStep(session:RunningSession):number{return this.isSnooker(session)&&Number.isInteger(Number(session.totalAmount))&&Number.isInteger(Number(session.paidAmount))?1:0.01;}
  quoteDuration():string {const n=this.stopQuote?.durationSeconds||0;return [Math.floor(n/3600),Math.floor(n%3600/60),n%60].map(v=>String(v).padStart(2,'0')).join(':');}
  loadInbox():void {this.service.inbox().subscribe({next:inbox=>{this.inbox=inbox;this.focusApprovalPanel();},error:()=>{this.inbox={canApprove:false,requests:[]};}});}
  decide(request:DiscountRequest,approve:boolean):void {this.decisionTarget=request;this.decisionApprove=approve;this.decisionReason='';}
  saveDecision():void {if(!this.decisionTarget||!this.decisionReason.trim()||this.busy)return;this.busy=true;this.service.decision(this.decisionTarget.id,this.decisionApprove,this.decisionReason.trim()).subscribe({next:()=>{this.busy=false;this.decisionTarget=null;this.message='Discount decision recorded.';this.refresh();},error:e=>{this.busy=false;this.error=apiError(e).description;}});}

  settleTarget: RunningSession | null = null;
  settlementAmount: string | number = ''; settlementError = '';
  private settlementReturnFocus: HTMLElement | null = null;
  @ViewChild('settlementDialog') set settlementDialog(ref: ElementRef<HTMLFormElement> | undefined) {
    if(ref)queueMicrotask(()=>{const input=ref.nativeElement.querySelector<HTMLInputElement>('input');input?.focus();input?.select();});
  }
  closeSettlement(): void {
    if(this.busy)return;
    this.settleTarget=null;this.settlementError='';
    if(this.settlementReturnFocus?.isConnected)this.settlementReturnFocus.focus();
  }
  trapSettlementFocus(event: Event): void {
    const keyboard=event as KeyboardEvent;
    const form=event.currentTarget as HTMLFormElement;
    const controls=Array.from(form.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled])'));
    const first=controls[0],last=controls[controls.length-1];
    if(keyboard.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
    else if(!keyboard.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  }
  quickStop = false;
  markUnsettled = false;
  activeTab: 'ALL' | 'RUNNING' | 'AVAILABLE' | 'RESERVED' | 'UNSETTLED' | 'HISTORY' | 'CHECKINS' = 'ALL';

  facilitySearch='';gameType='';selectedSport='';private focusDiscounts=false;
  get facilitySportLocked():boolean {return this.features.snookerFacilitiesOnly&&!!this.sportOptions.length&&(this.selectedSport?this.sportOptions.some(s=>String(s.sportId)===this.selectedSport&&s.sport!=='SNOOKER'):this.sportOptions.every(s=>s.sport!=='SNOOKER'));}
  get sportOptions(){return this.data?.facilitySummary||[];}
  sportChanged():void {if(this.gameType&&!this.gameTypes.includes(this.gameType))this.gameType='';}
  focusAttention(id:string):void {if(id!=='discount-approvals')return;this.focusDiscounts=true;this.focusApprovalPanel();}
  private focusApprovalPanel():void {if(!this.focusDiscounts||typeof requestAnimationFrame==='undefined')return;requestAnimationFrame(()=>{const panel=document.getElementById('discount-approvals');if(panel){panel.focus({preventScroll:true});panel.scrollIntoView({block:'center',behavior:'auto'});this.focusDiscounts=false;}});}
  matches(value:SessionFacility|RunningSession|CustomerCheckin):boolean {
    const item='facilityId' in value ? this.data?.facilities.find(f=>f.id===value.facilityId) : value as SessionFacility;
    const session=value as RunningSession;
    const name=[item?.code,item?.name,session.facilityCode,session.facilityName,(value as CustomerCheckin).facility].filter(Boolean).join(' ').toLowerCase();
    return (!this.activeState||('startedAt' in value&&(this.activeState==='Paused'?!!(value as RunningSession).pausedAt:this.remaining(value as RunningSession).includes('overtime'))))&&(!this.features.snookerFacilitiesOnly||(item?.sport||session.sport)==='SNOOKER')&&(!this.selectedSport||String(item?.sportId||session.sportId)===this.selectedSport)&&(!this.facilitySearch.trim()||name.includes(this.facilitySearch.trim().toLowerCase()))&&(!this.gameType||(item?.facilityType||session.facilityType)===this.gameType);
  }
  filtered<T extends SessionFacility|RunningSession|CustomerCheckin>(rows:T[]):T[]{return rows.filter(v=>this.matches(v));}
  get gameTypes():string[]{return [...new Set((this.data?.facilities||[]).filter(f=>!this.selectedSport||String(f.sportId)===this.selectedSport).map(f=>f.facilityType))].sort();}
  get noFilterMatches():boolean {const rows=this.activeTab==='ALL'?[...this.available,...this.running]:this.activeTab==='AVAILABLE'?this.available:this.activeTab==='RUNNING'?this.running:this.activeTab==='RESERVED'?this.reserved:this.activeTab==='UNSETTLED'?this.unsettled:this.activeTab==='HISTORY'?this.history:this.pendingCheckins;return rows.length>0&&!rows.some(v=>this.matches(v));}
  ngOnInit(): void {
    try{this.layout=localStorage.getItem('arena.live-floor.layout')==='LIST'?'LIST':'GRID';}catch{}
    this.service.authority().subscribe({next:p=>this.service.permissions.set(p),error:()=>this.service.permissions.set(null)});
    this.viewSubscription=this.route.queryParamMap.subscribe(params=>{if(params.get('attention')==='discount-approvals')this.focusAttention('discount-approvals');const view=params.get('view');if(view && ['ALL','RUNNING','AVAILABLE','RESERVED','UNSETTLED','HISTORY','CHECKINS'].includes(view))this.activeTab=view as typeof this.activeTab;});
    this.refresh();
    this.startCheckinPolling();
    this.poll = interval(30000).subscribe(() => this.refresh(false));
    this.ticker = interval(1000).subscribe(() => this.now = Date.now());
  }
  ngOnDestroy(): void { clearTimeout(this.collectionDeltaTimer);this.checkinPoll?.unsubscribe();this.checkinRequest?.unsubscribe();this.viewSubscription?.unsubscribe(); this.poll?.unsubscribe(); this.ticker?.unsubscribe(); }
  refresh(showLoading = true): void {
    if (showLoading) this.loading = true;
    this.loadCollections();
    this.service.dashboard().subscribe({
      next: value => { const autoCancelled=(this.data?.running||[]).some(session=>session.longRunningApprovalRequired&&!value.running.some(current=>current.id===session.id)&&value.recent.some(closed=>closed.id===session.id&&closed.status==='CANCELLED'&&closed.stopType==='LONG_RUNNING_TIMEOUT'));this.noteCollection(this.data?.collectedToday,value.collectedToday);this.data = value;this.ops.context().subscribe({next:c=>this.operations={...c,policies:c.policies||[],notices:c.notices||[]},error:()=>{}});this.sampledAt=Date.now(); if(autoCancelled){this.activeTab='HISTORY';this.message='An unapproved long-running session was cancelled. It is now in Recent sessions.';} this.information.setFacilitySnapshot(value);this.loadInbox();this.loadCheckins(); this.error = ''; this.errorCorrelationId = undefined; this.loading = false; },
      error: failure => {
        const error = apiError(failure);
        this.error = error.description;
        this.errorCorrelationId = error.correlationId;
        this.loading = false;
      }
    });
  }
  get businessName(): string { return this.auth.businessBrandingValue?.displayName || this.auth.academyContextValue?.name || 'Your sports workspace'; }
  get badmintonFloor():boolean {const rows=(this.data?.facilities||[]).filter(f=>f.active&&(!this.selectedSport||String(f.sportId)===this.selectedSport));return rows.length>0&&rows.every(f=>f.sport==='BADMINTON');}
  get primarySport(): string { return this.data?.facilitySummary.length === 1 ? this.data.facilitySummary[0].sportName : 'Facilities'; }
  get heroImage(): string { return this.data?.facilitySummary[0]?.sport === 'BADMINTON' ? '/images/games/badminton/badminton-2.jpg' : '/snooker_legends_hero.png'; }
  sportIcon(sport: string): string { return sport.toUpperCase() === 'BADMINTON' ? '🏸' : sport.toUpperCase() === 'SNOOKER' ? '🎱' : '◈'; }
  get running(): RunningSession[] { return this.data?.running || []; }
  get longRunningApprovals(): RunningSession[] { return this.running.filter(session => session.longRunningApprovalRequired); }
  get available(): SessionFacility[] { return (this.data?.facilities || []).filter(facility => facility.active&&facility.available); }
  get reserved(): RunningSession[] { return this.data?.reserved || []; }
  reservationsFor(facilityId:number): RunningSession[] { return this.reserved.filter(s=>s.facilityId===facilityId).sort((a,b)=>(a.reservedStart || '').localeCompare(b.reservedStart || '')); }
  get unsettled(): RunningSession[] { return this.data?.unsettled || (this.data?.recent || []).filter(session => session.status === 'UNCONFIRMED' || (session.status === 'STOPPED' && Number(session.outstandingAmount) > 0)).slice(0,20); }
  get history(): RunningSession[] { return (this.data?.recent || []).filter(session => session.status !== 'UNCONFIRMED' && !(session.status === 'STOPPED' && Number(session.outstandingAmount) > 0)).slice(0,20); }
  get canStartSessions(): boolean { return this.available.length > 0; }
  openStart(facility: SessionFacility, reserve = false): void { if(this.features.snookerFacilitiesOnly&&facility.sport!=='SNOOKER')return; this.checkinTarget=null;this.customerSearch='';this.availability=null;this.knownCustomerId=undefined;this.creditInfo=null;this.creditApprovalReason='';if(this.information.canManage)this.play.customers().subscribe({next:p=>this.knownCustomers=p.content,error:()=>{}});this.reservationMode = reserve; this.startTarget = facility;if(facility.sport==='BADMINTON')this.play.eligible(facility.sportId).subscribe({next:m=>this.eligibleMemberships=m,error:()=>this.eligibleMemberships=[]});this.membershipId=undefined;this.sessionMode=facility.sport==='BADMINTON'?'FIXED':'OPEN';this.durationMinutes=60;this.estimate=null; this.playerName = '';this.playerMobile=''; this.error = '';this.reservedStart=this.academyTime(Date.now()+15*60000);this.reservedEnd=this.academyTime(Date.now()+75*60000);this.reservationMinutes=60;this.reservationEstimate=null;this.calendarNotice='';this.plannedEndAt=this.academyTime(Date.now()+60*60000);if(reserve){this.reservationDate=this.academyTime(Date.now()).slice(0,10);this.loadReservationDay();}else this.previewPrice(); }
  start(): void {
    if (!this.startTarget || this.busy) return;
    if(this.reservationMode && (!this.reservedStart || !this.reservedEnd || this.reservedEnd<=this.reservedStart)){this.error='Choose an end time after the reservation start.';return;}
    if(!this.reservationMode&&this.playerMobile.trim()){const n=this.playerMobile.replace(/[\s()-]/g,'');if(!this.playerName.trim()){this.error='Enter the customer name when recording a phone number.';return;}const valid=/^[6-9][0-9]{9}$/.test(n)||(/^\+[1-9][0-9]{7,14}$/.test(n)&&(!n.startsWith('+91')||/^\+91[6-9][0-9]{9}$/.test(n)));if(!valid){this.error='Enter a valid 10-digit mobile number starting with 6–9.';return;}}
    if(!this.reservationMode&&this.membershipId&&this.durationMinutes>(this.eligibleMemberships.find(m=>m.id===this.membershipId)?.availableMinutes||0)){this.error='Not enough available playing credits for this duration.';return;}
    if(this.reservationMode) {
      if(this.calendarLoading || this.calendarError){this.error='Load the bookings before reserving.';return;}
      if(this.reservedStart<=this.academyTime(Date.now())){this.error='Choose a future reservation start time.';return;}
      const p=this.reservationCalendar?.policy;
      if(p&&this.startTarget.sport==='BADMINTON'){const minute=(v:string)=>Number(v.slice(11,13))*60+Number(v.slice(14,16));const opening=Number(p.opensAt.slice(0,2))*60+Number(p.opensAt.slice(3,5));const closing=Number(p.closesAt.slice(0,2))*60+Number(p.closesAt.slice(3,5));if(this.reservedStart.slice(0,10)!==this.reservedEnd.slice(0,10)||minute(this.reservedStart)<opening||minute(this.reservedEnd)>closing||(minute(this.reservedStart)-opening)%p.slotMinutes||(minute(this.reservedEnd)-minute(this.reservedStart))%p.slotMinutes){this.error=`Choose times within ${p.opensAt.slice(0,5)}–${p.closesAt.slice(0,5)}, aligned to ${p.slotMinutes}-minute slots.`;return;}}
    }
    this.busy = true; this.error = '';
    if(!this.reservationMode)this.plannedEndAt=this.sessionMode==='OPEN'?'':this.academyTime(this.now+this.durationMinutes*60000);
    if(this.checkinTarget){this.busy=false;this.confirmCheckin();return;}
    const request = this.reservationMode ? this.service.reserve(this.startTarget.id, this.playerName.trim(),this.reservedStart,this.reservedEnd) : this.service.start(this.startTarget.id, this.playerName.trim(),this.plannedEndAt || undefined,this.playerMobile.trim()||undefined,this.membershipId,this.startTarget.sport==='BADMINTON'&&this.sessionMode==='FIXED'?this.durationMinutes:undefined,this.knownCustomerId,this.creditApprovalReason||undefined);
    request.subscribe({ next: () => { this.busy = false; this.startTarget = null; this.message = this.reservationMode ? 'Facility reserved.' : 'Session started.'; this.activeTab = this.reservationMode ? 'RESERVED' : 'RUNNING'; this.refresh(); }, error: failure => { this.busy = false; this.error = failure?.status===409 ? 'That facility is already booked or running during the selected time. Review the available alternatives.' : apiError(failure).description;if(failure?.status===409&&this.startTarget&&!this.reservationMode)this.ops.availability(this.startTarget.id,this.sessionMode==='FIXED'?this.durationMinutes:undefined,this.membershipId).subscribe({next:v=>this.availability=v,error:()=>this.error+=' Alternatives could not be loaded; retry or choose another facility.'}); } });
  }
  openStop(session:RunningSession):void {if(this.busy)return;this.stopTarget=session;this.cancelConfirmation=false;this.stopQuote=null;this.discountAmount=0;this.discountReason='';this.quickStop=false;this.markUnsettled=!this.can('COLLECT_PAYMENTS');this.paidAmount='';this.paymentMethod='CASH';this.paymentReference='';this.error='';this.refreshStopQuote();}
  refreshStopQuote():void {if(!this.stopTarget||this.quoteLoading||this.busy)return;const target=this.stopTarget;const generation=++this.quoteGeneration;this.quoteLoading=true;this.stopQuote=null;this.error='';this.service.quote(target.id).subscribe({next:quote=>{if(generation!==this.quoteGeneration){this.service.cancelQuote(target.id,quote.token).subscribe({error:()=>{}});return;}this.stopQuote=quote;this.quoteLoading=false;this.paidAmount=String(Math.max(0,this.payable-Number(this.stopTarget?.paidAmount||0)));},error:e=>{if(generation===this.quoteGeneration){this.quoteLoading=false;this.error=apiError(e).description;}}});}
  closeStop():void {if(this.busy)return;const target=this.stopTarget,quote=this.stopQuote;this.quoteGeneration++;this.quoteLoading=false;this.stopTarget=null;this.stopQuote=null;this.cancelConfirmation=false;if(target&&quote)this.service.cancelQuote(target.id,quote.token).subscribe({error:()=>{}});}

  cancelRunningSession():void {
    if(!this.stopTarget||this.busy)return;
    const target=this.stopTarget;this.busy=true;this.error='';
    this.service.cancelActive(target.id).subscribe({next:()=>{this.busy=false;this.closeStop();this.activeTab='HISTORY';this.message='Session cancelled without charge.';this.refresh();},error:failure=>{this.busy=false;this.error=apiError(failure).description;}});
  }

  decideLongRunning(session:RunningSession,approve:boolean):void {
    if(this.busy)return;
    this.busy=true;this.error='';
    this.service.decideLongRunning(session.id,approve).subscribe({next:result=>{this.busy=false;if(result.status==='CANCELLED')this.activeTab='HISTORY';this.message=result.status==='CANCELLED'?'Session cancelled because the 10-hour approval deadline passed.':approve?'Session approved to continue.':'Session rejected and cancelled without charge.';this.refresh();},error:failure=>{this.busy=false;this.error=apiError(failure).description;}});
  }

  get quoteRemaining(){return this.stopQuote?Math.max(0,Math.ceil(((/[zZ]|[+-]\d\d:\d\d$/.test(this.stopQuote.expiresAt)?Date.parse(this.stopQuote.expiresAt)-this.now:Date.parse(this.stopQuote.expiresAt+'Z')-Date.parse(academyTimestamp(this.now,this.timezone)+'Z')))/1000)):0;}
  get quoteExpired(){return !!this.stopQuote&&this.quoteRemaining===0;}
  stop(): void {
    if(this.quoteExpired){this.error='This quote expired. Refresh quote before stopping.';return;}
    if (!this.stopTarget || !this.stopQuote || this.quoteLoading || this.busy) return;
    this.busy = true; this.error = '';
    this.service.stop(this.stopTarget.id, Number(this.paidAmount || 0), this.markUnsettled, this.quickStop,this.stopQuote.token,Number(this.discountAmount||0),this.discountReason.trim(),this.paymentMethod,this.paymentReference.trim()).subscribe({ next: () => { this.busy = false; this.stopTarget = null; this.stopQuote=null; this.message = 'Session stopped.'; this.refresh(); }, error: failure => { this.busy = false; const error=apiError(failure);this.error=error.description;if(error.errorCode==='SESSION_QUOTE_STALE')this.stopQuote=null; } });
  }
  startReserved(session: RunningSession): void { this.action(this.service.startReserved(session.id), 'Reserved session started.'); }
  cancelReservation(session: RunningSession): void { this.action(this.service.cancelReservation(session.id), 'Reservation cancelled.'); }
  pause(session: RunningSession): void { this.action(this.service.pause(session.id), 'Session paused.'); }
  resume(session: RunningSession): void { this.action(this.service.resume(session.id), 'Session resumed.'); }
  settle(session: RunningSession): void {
    if(this.busy)return;
    this.settlementReturnFocus=document.activeElement as HTMLElement;
    this.settleTarget=session;this.settlementDiscount=0;this.settlementDiscountReason='';this.settlementAmount=Number(session.totalAmount || 0).toFixed(2);
    this.settlementError='';this.error='';
  }
  saveSettlement(): void {
    if(!this.settleTarget || this.busy)return;
    const raw=String(this.settlementAmount ?? '').trim();
    const amount=Number(raw);
    if(!raw || !Number.isFinite(amount) || amount<Number(this.settleTarget.paidAmount || 0) || amount>9999999999.99 || !/^\d+(\.\d{1,2})?$/.test(raw)) {
      this.settlementError='Enter a valid total with at most two decimals, at least the amount already paid.';return;
    }
    this.busy=true;this.settlementError='';
    this.service.settle(this.settleTarget.id,amount,this.settlementMethod,this.settlementReference.trim()).subscribe({next:()=>{this.busy=false;this.closeSettlement();this.message='Session payment updated.';this.refresh();},error:failure=>{this.busy=false;this.settlementError=apiError(failure).description;}});
  }
  requestSettlementDiscount():void {if(!this.settleTarget||this.busy||!this.settlementDiscountReason.trim()||this.settlementDiscount<=0)return;this.busy=true;const id=this.settleTarget.id;this.service.requestDiscount(id,this.settlementDiscount,this.settlementDiscountReason.trim()).subscribe({next:()=>{this.busy=false;this.closeSettlement();this.message='Discount submitted; only approved discounts reduce the bill.';this.refresh();},error:e=>{this.busy=false;this.settlementError=apiError(e).description;}});}
  isSnooker(session:RunningSession):boolean{return (session.catalogueCode||session.sport).toUpperCase()==='SNOOKER';}
  amount(session: RunningSession): number {
    if(session.catalogueCode==='BADMINTON')return Number(session.currentAmount||0);
    if (session.status !== 'STARTED') return Number(session.totalAmount || 0);
    const elapsed = Math.max(0, Math.floor((this.now - new Date(session.startedAt).getTime()) / 1000));
    const currentPause = session.pausedAt ? Math.max(0, Math.floor((this.now - new Date(session.pausedAt).getTime()) / 1000)) : 0;
    const seconds = Math.max(0, elapsed - session.totalPausedSeconds - currentPause);
    const numerator=BigInt(Math.round(Number(session.ratePerHour||0)*100))*BigInt(seconds)*1000000n;
    const scale8=(numerator+1800n)/3600n;const cents=(scale8+500000n)/1000000n;
    return this.isSnooker(session)?Number(cents/100n):Number(cents)/100;
  }
  duration(session: RunningSession): string {
    if(session.catalogueCode==='BADMINTON'){const seconds=Math.max(0,session.durationSeconds+(session.status==='STARTED'&&!session.pausedAt?Math.floor((this.now-this.sampledAt)/1000):0));return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(v=>String(v).padStart(2,'0')).join(':');}
    const elapsed = session.status === 'STARTED' ? Math.floor((this.now - new Date(session.startedAt).getTime()) / 1000) : session.durationSeconds;
    const currentPause = session.status === 'STARTED' && session.pausedAt ? Math.floor((this.now - new Date(session.pausedAt).getTime()) / 1000) : 0;
    let remaining = Math.max(0, session.status === 'STARTED' ? elapsed - session.totalPausedSeconds - currentPause : elapsed);
    const hours = Math.floor(remaining / 3600); remaining %= 3600;
    const minutes = Math.floor(remaining / 60); const seconds = remaining % 60;
    return [hours, minutes, seconds].map(value => String(value).padStart(2, '0')).join(':');
  }
  private action(request: import('rxjs').Observable<unknown>, success: string): void {
    if (this.busy) return;
    this.busy = true; this.error = '';
    request.subscribe({ next: () => { this.busy = false; this.message = success; this.refresh(); }, error: failure => { this.busy = false; this.error = apiError(failure).description; } });
  }
}