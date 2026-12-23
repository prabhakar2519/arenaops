import {KpiInfoDirective} from './kpi-info.directive';
import {ArenaFormsModule} from '../ui/standard/form-standard.module';
import {RevenueTrendComponent} from './revenue-trend.component';
import {NavigationIconComponent} from '../ui/navigation-icon.component';
import {Component,DestroyRef,HostListener,OnInit,inject} from '@angular/core';
import {CommonModule} from '@angular/common';import {FormsModule} from '@angular/forms';import {RouterLink} from '@angular/router';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';import {interval} from 'rxjs';
import {CommandCentreApi,CommandContext,DashboardDisplay} from './command-centre.service';import {AnalyticsChartComponent} from './analytics-chart.component';
import {PresenceBadgeComponent} from '../presence/presence-badge.component';import {TeamPresenceApi,TeamPresenceState,PresenceMember} from '../presence/presence.service';
import {DEFAULT_VISIBLE_INSIGHTS,OverviewInsight,activeSources,codeLabel,hasRecreation,heatmapWindow,overviewInsights,performanceMode,relative,repeatRate,shares,sourceMode} from './overview.model';
import {Subscription} from 'rxjs';
@Component({selector:'ao-command-centre',standalone:true,imports:[KpiInfoDirective,ArenaFormsModule,CommonModule,FormsModule,RouterLink,AnalyticsChartComponent,RevenueTrendComponent,NavigationIconComponent,PresenceBadgeComponent],templateUrl:'./command-centre.component.html',styleUrl:'./command-centre.component.scss'})
export class CommandCentreComponent implements OnInit {
 readonly Math=Math;readonly Number=Number;readonly api=inject(CommandCentreApi);private destroy=inject(DestroyRef);context:CommandContext|null=null;
 widgets:Record<string,any>={};errors:Record<string,string>={};error='';loading=true;liveBusy=false;analyticsBusy=false;nativeActive=true;
 granularity='AUTO';preset='TODAY';sportId='';from='';to='';day='';batchFilter='ALL';coachFilter='';staffFilter='';
 lastLive=0;lastAnalytics=0;nextLive=0;nextAnalytics=0;liveFailures=0;analyticsFailures=0;now=Date.now();period:any;trendPeriod:any;
 editing=false;accessEditing=false;policies:any[]=[];settings:any;selectedRole='MANAGER';accessWidgets:string[]=[];accessLanding='FLOOR';accessVersion=0;
 quick:any=null;quickTitle='';quickRows:any[]=[];detailBusy=false;showRecords=false;heatmapRows:any[]=[];readonly hours=Array.from({length:24},(_,i)=>i);private generation=0;private quickTrigger:HTMLElement|null=null;
 // Compact presentation state. Tabs render only their own content, so collapsed/inactive views are never built.
 readonly codeLabel=codeLabel;readonly repeatRate=repeatRate;private presence=inject(TeamPresenceApi);private presenceSub?:Subscription;team:TeamPresenceState|null=null;
 trendMode:'period'|'cumulative'='period';showCollections=false;showPrevious=true;liveSport='';liveExpanded=false;readonly livePreview=12;
 utilTab:'utilization'|'heatmap'|'details'='utilization';staffTab:'activity'|'collections'|'exceptions'|'team'='activity';customerTab:'overview'|'trends'|'memberships'='overview';academyTab:'summary'|'enrollment'|'attendance'='summary';
 financeTab:'billing'|'payments'|'outstanding'|'adjustments'='billing';sourceMetric:'earnedRevenue'|'netCollections'='earnedRevenue';showAllInsights=false;detailsOpen=false;display:DashboardDisplay={mode:'COMPACT',defaultPeriod:'TODAY',detailsExpanded:false};
 readonly titles:Record<string,string>={financial:'Business performance',trend:'Revenue Trend',sports:'Performance by sport',sources:'Revenue sources',live:'Live arena',utilization:'Facility occupancy',training:'Training today',batches:'Training batch activity',academy:'Academy & memberships',staff:'Staff activity',coaches:'Coach activity',customers:'Customer activity',insights:'Business insights'};
 readonly presets=[['TODAY','Today'],['YESTERDAY','Yesterday'],['WEEK','This week'],['LAST_WEEK','Last week'],['MONTH','This month'],['LAST_MONTH','Last month'],['YEAR','This year'],['CUSTOM','Custom range']];
 ngOnInit(){this.api.context().pipe(takeUntilDestroyed(this.destroy)).subscribe({next:c=>{this.context=c;this.applyDisplay(c);const parts=new Intl.DateTimeFormat('en-CA',{timeZone:c.timezone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());this.day=['year','month','day'].map(k=>parts.find(p=>p.type===k)?.value).join('-');this.reload();},error:()=>{this.loading=false;this.error='Business overview is unavailable. Retry or open Live Floor.';}});interval(1000).pipe(takeUntilDestroyed(this.destroy)).subscribe(()=>{this.now=Date.now();if(this.visible){if(this.now>=this.nextLive)this.refreshLive();if(this.now>=this.nextAnalytics)this.refreshAnalytics();}});}
 applyDisplay(c:CommandContext){this.display={mode:c.display?.mode==='COMFORTABLE'?'COMFORTABLE':'COMPACT',defaultPeriod:c.display?.defaultPeriod||'TODAY',detailsExpanded:!!c.display?.detailsExpanded};if(this.presets.some(p=>p[0]===this.display.defaultPeriod&&p[0]!=='CUSTOM'))this.preset=this.display.defaultPeriod;this.detailsOpen=this.display.detailsExpanded;if(!this.recreation&&this.staffTab==='activity')this.staffTab='team';this.watchPresence();}
 /** Team presence is current state, independent of reporting filters; one shared roster request feeds every row. */
 watchPresence(){const wanted=this.visibleWidgets.some(w=>w==='staff'||w==='coaches');if(wanted&&!this.presenceSub)this.presenceSub=this.presence.team$.pipe(takeUntilDestroyed(this.destroy)).subscribe(v=>this.team=v);else if(!wanted&&this.presenceSub){this.presenceSub.unsubscribe();this.presenceSub=undefined;this.team=null;}}
 get recreation(){return hasRecreation(this.context?.sports);}
 /** Revenue Trend and Live Arena share one Business Pulse panel placed where the first of them sits in the user's order. */
 get layout(){const out:string[]=[];let pulse=false;for(const id of this.visibleWidgets){if(id==='trend'||id==='live'){if(!pulse){out.push('pulse');pulse=true;}continue;}if(id==='financial'){out.push(id);continue;}if(!this.recreation&&id==='utilization')continue;out.push(id);}return out;}
 shows(id:string){return this.visibleWidgets.includes(id);}
 sectionTitle(id:string){return id==='sports'&&this.sportsMode==='facility-types'?'Performance by facility type':this.titles[id];}
 get liveFacilities(){return (this.widgets['live']?.facilities||[]).filter((f:any)=>!this.liveSport||f.sport===this.liveSport);}
 get liveShown(){return this.liveExpanded?this.liveFacilities:this.liveFacilities.slice(0,this.livePreview);}
 get liveSports():string[]{return (this.widgets['live']?.sports||[]).map((s:any)=>s.sport);}
 get liveCounts(){const rows=this.liveFacilities;const busy=['running','ending','overtime','conflict'];const occupied=rows.filter((f:any)=>busy.includes(f.state)).length;return {total:rows.length,occupied,available:rows.filter((f:any)=>f.state==='available').length,reserved:rows.filter((f:any)=>f.state==='reserved').length,attention:rows.filter((f:any)=>['ending','overtime','conflict'].includes(f.state)).length,percent:rows.length?Math.round(occupied/rows.length*1000)/10:0};}
 stateLabel(state:string){return state==='running'?'Running':state==='ending'?'Ending soon':this.label(state);}
 get sportsRows(){return (this.widgets['sports']||[]) as any[];}
 get sportsMode(){return performanceMode(this.sportsRows,this.context?.sports?.length||0);}
 get sportsTable(){return this.sportsRows.map(({facilityTypes,...row})=>row);}
 get sportShares(){return shares(this.sportsRows.filter(r=>Number(r.revenue)>0||Number(r.completedSessions)>0),'revenue',r=>r.sport,r=>String(r.sportId??r.sport));}
 typeShares(row:any){return shares((row?.facilityTypes||[]).filter((t:any)=>Number(t.revenue)>0),'revenue',t=>codeLabel(t.facilityType));}
 get primarySport(){return this.sportsRows.find(r=>r.sportId!=null&&(Number(r.revenue)>0||Number(r.completedSessions)>0||Number(r.reservations)>0))||this.sportsRows.find(r=>Number(r.revenue)>0)||null;}
 get sourceMode(){return sourceMode(this.widgets['sources']);}
 get sourceRows(){return activeSources(this.widgets['sources']);}
 get sourceShares(){return shares(this.sourceRows,this.sourceMetric,r=>r.source);}
 get utilizationRows(){return relative(this.widgets['utilization']?.facilities||[],'occupiedHours',r=>r.code||r.name);}
 get occupiedHours(){return (this.widgets['utilization']?.facilities||[]).reduce((s:number,f:any)=>s+(Number(f.occupiedHours)||0),0);}
 get heatHours(){return heatmapWindow(this.heatmapRows.map(r=>r.cells));}
 heatValue(row:any,hour:number){return row.cells[hour]?.value||0;}
 get heatMax(){return Math.max(0,...this.heatmapRows.flatMap(r=>r.cells.map((c:any)=>c.value)));}
 heatColour(value:number){return value?'rgba(4,120,87,'+(0.12+0.68*value/(this.heatMax||1)).toFixed(2)+')':'transparent';}
 get insights():OverviewInsight[]{return overviewInsights({server:this.widgets['insights'],financial:this.widgets['financial']?.current,live:this.widgets['live'],heatmap:this.widgets['utilization']?.heatmap,customers:this.widgets['customers'],academy:this.widgets['academy'],finance:this.context?.allowedWidgets.includes('financial')});}
 get shownInsights(){return this.showAllInsights?this.insights:this.insights.slice(0,DEFAULT_VISIBLE_INSIGHTS);}
 get customersEmpty(){const c=this.widgets['customers'];return !c||!(Number(c.visits)>0||Number(c.newCustomers)>0||Number(c.membershipCustomers)>0);}
 presenceFor(actor:string):PresenceMember|undefined{return this.team?.data?.members.find(m=>m.username&&m.username.toLowerCase()===String(actor||'').toLowerCase());}
 get staffRows(){return (this.widgets['staff']||[]) as any[];}
 staffTotal(key:string){return this.staffRows.reduce((s,r)=>s+(Number(r[key])||0),0);}
 get methodTotals(){const rows=this.staffRows;if(!rows.length)return null;return [['Cash','cash'],['UPI','upi'],['Card','card']].map(([label,key])=>({label,value:this.staffTotal(key)}));}
 get visible(){return !document.hidden&&this.nativeActive;}
 @HostListener('document:visibilitychange') visibility(){if(this.visible)this.reload();}
 @HostListener('window:arenaops-app-state',['$event']) appState(e:any){this.nativeActive=e.detail?.isActive!==false;if(this.visible)this.reload();}
 @HostListener('document:keydown.escape') close(){this.quick=null;this.quickTrigger?.focus();}
 @HostListener('document:keydown',['$event']) trap(e:KeyboardEvent){if(this.quick===null||e.key!=='Tab')return;const controls=Array.from(document.querySelectorAll<HTMLElement>('.quick-view button,.quick-view a,.quick-view [tabindex]')).filter(v=>v.getClientRects().length);const first=controls[0],last=controls[controls.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
 @HostListener('window:arenaops-back',['$event']) back(e:Event){if(this.quick){e.preventDefault();this.close();}}
 params(){const p:Record<string,string>={preset:this.preset};if(this.granularity!=='AUTO')p['granularity']=this.granularity;else if(this.preset==='YEAR')p['granularity']='month';if(this.sportId)p['sportId']=this.sportId;if(this.preset==='CUSTOM'){p['from']=this.from;p['to']=this.to;}return p;}
 reload(){if(this.preset==='CUSTOM'&&(!this.from||!this.to)){this.error='Choose both dates to apply the custom range.';return;}this.error='';this.generation++;this.nextLive=0;this.nextAnalytics=0;if(this.visible){this.refreshLive();this.refreshAnalytics();}}
 refreshLive(){if(!this.context||this.liveBusy)return;if(!this.visibleWidgets.some(w=>['live','financial','training','batches'].includes(w))){this.nextLive=Date.now()+20000;return;}this.liveBusy=true;const generation=this.generation;const liveIds=this.visibleWidgets.filter(w=>['live','financial','training','batches'].includes(w));if(liveIds.includes('financial')&&this.context.allowedWidgets.includes('live')&&!liveIds.includes('live'))liveIds.push('live');const params:Record<string,string>={widgets:liveIds.join(',')};if(this.sportId)params['sportId']=this.sportId;if(this.day)params['day']=this.day;this.api.live(params).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:r=>{this.liveBusy=false;if(generation!==this.generation){this.nextLive=0;return;}Object.assign(this.widgets,r.widgets);for(const id of ['live','training','batches'])delete this.errors[id];Object.assign(this.errors,r.errors);this.lastLive=Date.now();this.liveFailures=0;this.nextLive=Date.now()+20000;},error:e=>{this.liveBusy=false;if(e.status===401||e.status===403)this.widgets={};this.errors['live']='Live data could not refresh. Last successful values are retained.';this.nextLive=Date.now()+Math.min(120000,20000*2**this.liveFailures++);}});}
 refreshAnalytics(){if(!this.context||this.analyticsBusy)return;const ids=this.context.order.filter(w=>!this.context!.hidden.includes(w)&&!['live','training','batches'].includes(w));if(ids.includes('financial')&&this.context.allowedWidgets.includes('trend')&&!ids.includes('trend'))ids.push('trend');if(!ids.length){this.loading=false;this.nextAnalytics=Date.now()+300000;return;}this.analyticsBusy=true;const generation=this.generation;this.api.analytics({...this.params(),widgets:ids.join(',')}).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:r=>{this.analyticsBusy=false;if(generation!==this.generation){this.nextAnalytics=0;return;}for(const id of ids)delete this.errors[id];Object.assign(this.widgets,r.widgets);if(r.widgets.utilization)this.setHeatmap(r.widgets.utilization.heatmap||[]);Object.assign(this.errors,r.errors);this.period=r.period;if(r.widgets.trend!==undefined&&!r.errors?.trend)this.trendPeriod=r.period;this.loading=false;this.lastAnalytics=Date.now();this.analyticsFailures=0;this.nextAnalytics=Date.now()+300000;},error:e=>{this.analyticsBusy=false;this.loading=false;if(e.status===401||e.status===403)this.widgets={};this.error=e.status===400?'Choose valid dates. Hourly charts support up to 14 days; use Automatic for longer periods.':'Analytics could not refresh. Last successful values are retained; retry when connected.';this.nextAnalytics=Date.now()+Math.min(600000,30000*2**this.analyticsFailures++);}});}
 setHeatmap(rows:any[]){const values=new Map(rows.map(r=>[`${r.weekday}:${r.hour}`,Number(r.occupiedHours)]));this.heatmapRows=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((day,i)=>({day,cells:this.hours.map(hour=>({hour,value:values.get(`${i+1}:${hour}`)||0}))}));}
 get visibleWidgets(){return this.context?.order.filter(w=>!this.context!.hidden.includes(w))||[];}
 get stale(){return this.lastAnalytics>0&&this.now-this.lastAnalytics>360000;}
 money(v:unknown){if(v!=null&&this.widgets['financial']?.current?.currency==='UNVERIFIED')return new Intl.NumberFormat('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(v))+' · currency unverified';return v==null?'Unavailable':new Intl.NumberFormat('en-IN',{style:'currency',currency:this.widgets['financial']?.current?.currency&& !['UNVERIFIED','MIXED'].includes(this.widgets['financial'].current.currency)?this.widgets['financial'].current.currency:'INR',maximumFractionDigits:2}).format(Number(v));}
 label(key:string){if(/^[A-Z_]+$/.test(key))return key.toLowerCase().replace(/_/g,' ').replace(/^./,s=>s.toUpperCase());return key.replace(/([A-Z])/g,' $1').replace(/^./,s=>s.toUpperCase());}
 scalarEntries(v:any){return Object.entries(v||{}).filter(([k,value])=>!Array.isArray(value)&&(value===null||typeof value!=='object')&&!/Note|Definition|Explanation|AsOf/.test(k));}
 number(v:any){return v==null?'Unavailable':typeof v==='number'?new Intl.NumberFormat('en-IN',{maximumFractionDigits:2}).format(v):v;}
 delta(key:string){const current=this.widgets['financial']?.current?.[key],previous=this.widgets['financial']?.previous?.[key];const c=Number(current),p=Number(previous);return current!=null&&previous!=null&&Number.isFinite(c)&&Number.isFinite(p)&&p>0?`${((c-p)/p*100).toFixed(1)}% vs previous period`:'No reliable comparison';}
 get chartInterval(){return this.granularity!=='AUTO'?this.granularity:['TODAY','YESTERDAY'].includes(this.preset)?'hour':this.preset==='YEAR'?'month':'day';}
 facilitiesFor(sport:string){return (this.widgets['live']?.facilities||[]).filter((f:any)=>f.sport===sport);}
 batchCount(status:string){return (this.widgets['batches']?.batches||[]).filter((b:any)=>b.status===status).length;}
 get batches(){return (this.widgets['batches']?.batches||[]).filter((b:any)=>this.batchFilter==='ALL'||b.status===this.batchFilter);}
 get staff(){return (this.widgets['staff']||[]).filter((s:any)=>!this.staffFilter||s.actor===this.staffFilter);}
 get coaches(){return (this.widgets['coaches']||[]).filter((s:any)=>!this.coachFilter||String(s.coachId)===this.coachFilter);}
 columns(rows:any[]){return rows.length?Object.keys(rows[0]):[];}
 showQuick(title:string,row:any){this.showRecords=false;this.quickTrigger=document.activeElement as HTMLElement;this.quickTitle=title;this.quick=row;this.quickRows=[];setTimeout(()=>document.querySelector<HTMLElement>('.quick-view button')?.focus());}
 details(widget:string,row?:any){this.showQuick(this.titles[widget]+' · records',{});this.showRecords=true;this.detailBusy=true;const params=this.params();if(row?.actor)params['actor']=row.actor;if(row?.facilityId)params['id']=String(row.facilityId);if(row?.coachId)params['id']=String(row.coachId);if(row?.outstanding){params['kind']='OUTSTANDING';this.quickTitle='Current unpaid customer bills';}this.api.details(widget,params).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:r=>{this.quickRows=r.rows;this.detailBusy=false;},error:()=>{this.quick={message:'Records could not be loaded. Please retry.'};this.detailBusy=false;}});}
 toggleHidden(id:string){if(!this.context)return;const hidden=this.context.hidden;this.context={...this.context,hidden:hidden.includes(id)?hidden.filter(v=>v!==id):[...hidden,id]};}
 move(id:string,step:number){if(!this.context)return;const order=[...this.context.order],i=order.indexOf(id),j=i+step;if(j<0||j>=order.length)return;[order[i],order[j]]=[order[j],order[i]];this.context={...this.context,order};}
 save(){if(this.context)this.api.preferences({...this.context,display:this.display}).subscribe({next:c=>{this.context=c;this.applyDisplay(c);this.editing=false;this.reload();},error:()=>this.error='Preferences could not be saved. Reload to resolve concurrent changes.'});}
 reset(){this.api.reset().subscribe({next:c=>{this.context=c;this.applyDisplay(c);this.reload();},error:()=>this.error='Could not restore defaults.'});}
 openAccess(){this.accessEditing=!this.accessEditing;if(this.accessEditing){this.api.access().subscribe({next:r=>{this.policies=r;this.selectRole();},error:()=>this.error='Access policies could not load.'});this.api.settings().subscribe({next:r=>this.settings=r,error:()=>this.error='Notification settings could not load.'});}}
 selectRole(){const p=this.policies.find(p=>p.role===this.selectedRole);this.accessVersion=p?.version||0;this.accessWidgets=p?.allowedWidgets?.split(',').filter(Boolean)|| (this.selectedRole==='FULL_MANAGER'?this.context?.allowedWidgets||[]:[]);this.accessLanding=p?.landingPage||(this.selectedRole==='FULL_MANAGER'?'BUSINESS':'FLOOR');}
 toggleAccess(id:string){this.accessWidgets=this.accessWidgets.includes(id)?this.accessWidgets.filter(w=>w!==id):[...this.accessWidgets,id];}
 saveAccess(){this.api.saveAccess(this.selectedRole,{version:this.accessVersion,widgets:this.accessWidgets,landingPage:this.accessLanding}).subscribe({next:r=>{this.policies=this.policies.filter(p=>p.role!==r.role).concat(r);this.selectRole();},error:()=>this.error='Access policy was not saved. Check permissions or reload after a concurrent change.'});}
 saveSettings(){this.api.saveSettings(this.settings).subscribe({next:r=>this.settings=r,error:()=>this.error='Notification settings were not saved.'});}
}
