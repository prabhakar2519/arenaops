import {ActionEntryComponent} from '../actions/action-entry.component';
import {TeamPresenceComponent} from '../presence/team-presence.component';
import {AuthService as PresenceAuth} from '../services/auth';
import {AnalyticsChartComponent,AnalyticsChart,AnalyticsPoint} from '../command-centre/analytics-chart.component';
import {Component,OnInit,OnDestroy,inject} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute,Router,RouterLink} from '@angular/router';
import {Subscription} from 'rxjs';
import {TrainingCoachProfilesComponent} from './training-coach-profiles.component';
import {ArenaFormsModule} from '../ui/standard/form-standard.module';
import {DrawerComponent} from '../ui/shared';
import {apiError} from '../api-error';
import {TrainingCommandApi,TrainingCommandContext,TrainingSection,CommandResponse,CommandData,CommandRow,CommandSettings,CommandActionInput} from './training-command.service';
interface SectionState {loading:boolean;error:string;response:CommandResponse|null;}
@Component({selector:'ao-academy-management',standalone:true,imports:[ActionEntryComponent,AnalyticsChartComponent,CommonModule,FormsModule,RouterLink,ArenaFormsModule,DrawerComponent,TrainingCoachProfilesComponent,TeamPresenceComponent],templateUrl:'./academy-management.component.html',styleUrl:'./academy-management.component.scss'})
export class AcademyManagementComponent implements OnInit,OnDestroy {
 /** Current coach presence for owners/managers (the presence API is manager-only; coaches do not see colleagues). */
 /** metrics is rebuilt on every check; tracking by label keeps the KPI elements (and focus) stable. */
 trackMetric(_:number,m:{label:string}){return m.label;}
 get presenceVisible():boolean{return this.presenceAuth.hasRole('OWNER')||this.presenceAuth.hasRole('MANAGER');}
 private presenceAuth=inject(PresenceAuth);
 private api=inject(TrainingCommandApi);private route=inject(ActivatedRoute);private router=inject(Router);private subscriptions=new Subscription();private requests=new Map<string,Subscription>();
 context:TrainingCommandContext|null=null;contextError='';loading=true;tab:TrainingSection='overview';date='';from='';to='';sportId=0;batchId=0;coachId=0;facilityId=0;level='';page=0;busy=false;message='';editorError='';preferencesOpen=false;settingsOpen=false;coachProfilesOpen=false;coachRevision=0;action:CommandRow|null=null;settings:CommandSettings|null=null;hidden=new Set<TrainingSection>();hiddenDraft=new Set<TrainingSection>();advancedFilters=false;period='30';
 actionInput:CommandActionInput={version:0,status:'ACKNOWLEDGED',responsibleStaffId:null,outcome:'',nextFollowUp:null,snoozedUntil:null};
 readonly sections:{id:TrainingSection;label:string}[]=[{id:'overview',label:'Overview'},{id:'execution',label:'Training Execution'},{id:'students',label:'Students'},{id:'coaches',label:'Coaches'},{id:'capacity',label:'Capacity & Growth'},{id:'attendance',label:'Attendance Intelligence'},{id:'retention',label:'Membership Retention'},{id:'actions',label:'Action Centre'}];
 states:Partial<Record<TrainingSection|'financial',SectionState>>={};
 ngOnInit(){if(this.route.snapshot.queryParamMap.get('section')==='actions'){void this.router.navigate(['/academy/actions']);return;}const studentId=Number(this.route.snapshot.queryParamMap.get('studentId'));if(Number.isSafeInteger(studentId)&&studentId>0){void this.router.navigate(['/academy/memberships'],{queryParams:{studentId}});return;}this.loadContext();this.subscriptions.add(this.route.queryParamMap.subscribe(q=>{const requested=q.get('section') as TrainingSection|null;const changed=requested!==this.requestedSection;this.requestedSection=requested;if(!changed||!this.context)return;const target=requested&&this.enabled(requested)?requested:'overview';if(target!==this.tab)this.select(target);}));}
 /** Navigation deep link (e.g. sidebar Action Centre: ?section=actions). */
 private requestedSection:TrainingSection|null=null;
 ngOnDestroy(){this.subscriptions.unsubscribe();this.requests.forEach(r=>r.unsubscribe());}
 loadContext(){this.loading=true;this.contextError='';this.subscriptions.add(this.api.context().subscribe({next:c=>{this.accept(c);this.date=c.today;this.to=c.today;this.from=this.shift(c.today,-29);this.loading=false;this.refresh();},error:e=>{this.contextError=apiError(e).description;this.loading=false;}}));}
 private accept(c:TrainingCommandContext){this.context=c;this.hidden=new Set(c.hidden);if(this.requestedSection&&c.sections.includes(this.requestedSection)&&!c.hidden.includes(this.requestedSection))this.tab=this.requestedSection;if(!c.sections.includes(this.tab)||c.hidden.includes(this.tab))this.tab='overview';}
 private shift(day:string,days:number){const d=new Date(day+'T12:00:00');d.setDate(d.getDate()+days);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
 get visibleSections(){return this.sections.filter(s=>this.context?.sections.includes(s.id)&&!this.hidden.has(s.id));}
 get state():SectionState{return this.states[this.tab]||{loading:false,error:'',response:null};}
 get data():CommandData{return this.state.response?.data||{};}
 get rows():CommandRow[]{return this.data.items||[];}
 get summary(){return this.data.summary||{};}
 get overview(){return this.states.overview?.response?.data||{};}
 get financial(){return this.states.financial;}
 get levels(){return [...new Set(this.context?.batches.map(b=>b.level).filter((s):s is string=>!!s)||[])];}
 select(section:TrainingSection){if(section==='actions'){void this.router.navigate(['/academy/actions']);return;}this.tab=section;this.page=this.states[section]?.response?.data.page??0;if(!this.states[section]?.response)this.load(section);}
 private params(){const p:Record<string,string>={date:this.date,from:this.from,to:this.to,page:String(this.page),size:'25'};for(const [key,value] of Object.entries({sportId:this.sportId,batchId:this.batchId,coachId:this.coachId,facilityId:this.facilityId,level:this.level}))if(value)p[key]=String(value);return p;}
 refresh(){if(!this.context||!this.from||!this.to||!this.date)return;this.requests.forEach(request=>request.unsubscribe());this.requests.clear();this.page=0;this.states={};this.load('overview');if(this.tab!=='overview')this.load(this.tab);if(this.context.canSeeFinancial)this.load('financial');}
 load(section:TrainingSection|'financial'=this.tab){this.requests.get(section)?.unsubscribe();this.states[section]={loading:true,error:'',response:null};const request=this.api.section(section,this.params()).subscribe({next:r=>this.states[section]={loading:false,error:'',response:r},error:e=>this.states[section]={loading:false,error:apiError(e).description,response:null}});this.requests.set(section,request);}
 turn(delta:number){this.page+=delta;this.load();}
 value(v:unknown,suffix=''){return v===null||v===undefined?'Unavailable':typeof v==='number'?v.toLocaleString(undefined,{maximumFractionDigits:2})+suffix:String(v)+suffix;}
 words(v:string|undefined){return (v||'Not recorded').replace(/([a-z0-9])([A-Z])/g,'$1 $2').replaceAll('_',' ').toLowerCase();}
 names(v:{name:string}[]|undefined){return v?.map(r=>r.name).join(', ')||'Not assigned';}
 metric(data:Record<string,unknown>|undefined,key:string){return data?.[key];}
 get metrics(){const d=this.overview,a=d.attendance||{};return [
 {label:'Active students',display:this.value(d['activeStudents']),section:'students' as TrainingSection,scope:'Current',definition:'Registered active students in the authorized training scope.'},
 {label:'Active batches',display:this.value(d['activeBatches']),section:'capacity' as TrainingSection,scope:'Current',definition:'Active batches in the selected training scope.'},
 {label:'Active coaches',display:this.value(d['activeCoaches']),section:'coaches' as TrainingSection,scope:'Current',definition:'Active coaching profiles and assigned roles, not a performance score.'},
 {label:'Attendance rate',display:this.value(a['attendanceRate'],'%'),section:'attendance' as TrainingSection,scope:'Historical period',definition:this.definition('attendance')},
 ...(this.context?.sections.includes('capacity')?[{label:'Enrollment utilization',display:this.value(d['enrollmentUtilization'],'%'),section:'capacity' as TrainingSection,scope:'Operational date',definition:this.definition('capacity')}]:[{label:'Pending registers',display:this.value(a['unconfirmedRegisters']),section:'attendance' as TrainingSection,scope:'Historical period',definition:'Unconfirmed registers are incomplete data, never automatic absence.'}]),
 ...(this.context?.canSeeFinancial?[{label:'Outstanding training fees',display:this.balanceText,section:'financial' as const,scope:'Current obligations',definition:this.definition('finance')}]:[{label:'Recorded completions',display:this.value(d['completedToday']),section:'execution' as TrainingSection,scope:'Operational date',definition:this.definition('execution')}])];}
 get balanceText(){const f=this.financial;if(f?.loading)return 'Loading…';if(f?.error||!f?.response)return 'Unavailable';const balances=f.response.data.balances||[];return balances.length?balances.map(b=>this.money(b.outstanding,b.currency)).join(' · '):'No obligations';}
 money(amount:number|null|undefined,currency?:string){if(amount===null||amount===undefined)return 'Unavailable';if(!currency||!(/^[A-Z]{3}$/).test(currency))return this.value(amount)+' · currency not configured';try{return new Intl.NumberFormat('en-IN',{style:'currency',currency,maximumFractionDigits:2}).format(amount);}catch{return this.value(amount)+' · currency not configured';}}
 definition(key:string){return this.state.response?.definitions[key]||this.states.overview?.response?.definitions[key]||'Source data is unavailable.';}
 enabled(section:TrainingSection){return !!this.context?.sections.includes(section)&&!this.hidden.has(section);}
 openMetric(section:TrainingSection|'financial'){if(section==='financial'){void this.router.navigate(['/finance']);return;}if(this.enabled(section))this.select(section);}
 setPeriod(){if(this.period!=='custom'){this.to=this.context?.today||this.date;this.from=this.shift(this.to,1-Number(this.period));}}
 get trend(){return this.tab==='attendance'?this.data.trend||[]:this.overview.attendance?.trend||[];}
 get attendanceData(){return this.tab==='attendance'?this.data:this.overview.attendance||{};}
 get distribution(){const d=this.attendanceData;return [{label:'Present',count:d['present'],className:'present'},{label:'Late',count:d['late'],className:'late'},{label:'Absent',count:d['absent'],className:'absent'}];}
 get schedule(){return this.data.schedule||[];}
 get studentSummary(){return this.overview.studentSummary||{};}
 get sectionMetrics(){const keys:Record<string,{key:string;label:string;suffix?:string}[]>={
 execution:[{key:'scheduled',label:'Scheduled occurrences'},{key:'recordedCompleted',label:'Recorded completions'},{key:'unresolved',label:'Unresolved execution'},{key:'onTimeStartRate',label:'On-time starts',suffix:'%'}],
 students:[{key:'students',label:'Students in scope'},{key:'followUp',label:'Require follow-up'},{key:'insufficientData',label:'Insufficient attendance history'}],
 retention:[{key:'active',label:'Active memberships'},{key:'upcoming',label:'Upcoming expiry'},{key:'expiredUnrenewed',label:'Expired, unrenewed'},{key:'renewalRate',label:'Renewal rate',suffix:'%'}]};return (keys[this.tab]||[]).map(m=>({...m,value:(this.tab==='retention'?this.data:this.summary)[m.key]}));}
 get sectionGuide(){const guides:Partial<Record<TrainingSection,string>>={execution:'Review the selected day’s planned training, then inspect recorded execution in the historical period.',students:'Prioritize follow-up using finalized attendance, comparative trends and confirmed unexplained absences.',coaches:'Review assigned responsibilities, recorded training and overdue attendance confirmations.',capacity:'Review occupied seats, waiting lists and evidence-based growth opportunities.',attendance:'Compare finalized participation with recorded check-in evidence and authorized corrections.',retention:'Review expiry and renewal evidence independently from initial activation and payment collection.',actions:'Prioritized source issues and follow-ups. Acknowledgement and snoozing do not correct source records.'};return guides[this.tab];}
 get operationalDate(){return this.state.response?.date||this.date;}
 get historicalFrom(){return this.state.response?.from||this.from;}
 get historicalTo(){return this.state.response?.to||this.to;}
 sourceParams(row:CommandRow){return {batchId:row.batchId,studentId:row.studentId,sessionId:row.sessionId||(row.sourceType==='TRAINING_SESSION'?row.sourceId:null),date:row.date||null};}
 membershipParams(row:CommandRow){const categories:Record<string,string>={UPCOMING:'UPCOMING',EXPIRED_UNRENEWED:'EXPIRED',AWAITING_RENEWAL_PAYMENT:'AWAITING_PAYMENT',RENEWED:'RENEWED'};return {tab:categories[row.category||'']?'renewals':'memberships',studentId:row.studentId,renewalCategory:categories[row.category||'']||null};}
 get reviewPath(){return this.context?.canManageTraining?'/academy/batches':'/academy/coaching';}
 private fallbackSource:CommandData|undefined;private fallbackTab:TrainingSection|undefined;private fallbackCharts:AnalyticsChart[]=[];
 get charts():AnalyticsChart[]{
  if(this.data.charts)return this.data.charts.filter(c=>this.enabled(c.section as TrainingSection));
  const source=this.state.response?.data;
  if(this.fallbackSource!==source||this.fallbackTab!==this.tab){this.fallbackSource=source;this.fallbackTab=this.tab;this.fallbackCharts=this.legacyCharts();}
  return this.fallbackCharts.filter(c=>this.enabled(c.section as TrainingSection));
 }
 private legacyCharts():AnalyticsChart[]{
  // Older API responses can still render existing aggregate facts; never infer missing history or seats.
  const common={primaryLabel:'Records',unit:'records',definition:'Existing authorized aggregate values from the API. Historical breakdown requires the updated aggregation API.',emptyMessage:'The running backend has not supplied this chart aggregation. Reload the updated backend and refresh.',section:this.tab,rows:[] as AnalyticsPoint[]};
  const make=(id:string,title:string,kind:AnalyticsChart['kind'],rows:AnalyticsPoint[]):AnalyticsChart=>({...common,id,title,kind,rows});
  if(this.tab==='overview'||this.tab==='attendance'){const a=this.tab==='overview'?this.data.attendance||{}:this.data;const rows=['present','late','absent'].map((key,i)=>({label:this.words(key),primary:typeof a[key]==='number'?a[key] as number:null,tone:['success','warning','danger'][i]}));const result:AnalyticsChart[]=[{...make('attendance-distribution','Finalized attendance distribution','donut',rows),section:'attendance'}];if(this.tab==='overview'){result.push({...make('enrollment-utilization','Enrollment utilization','gauge',[{label:'Enrollment utilization',primary:typeof this.data['enrollmentUtilization']==='number'?this.data['enrollmentUtilization']:null}]),unit:'%',section:'capacity'});const exceptions:AnalyticsPoint[]=[];for(const [label,value] of [['Unresolved execution',this.data.execution?.['unresolved']],['Unconfirmed registers',a['unconfirmedRegisters']]] as const)if(typeof value==='number')exceptions.push({label,primary:value});result.push({...make('execution-trend','Training execution trend','line',[]),section:'execution'},{...make('execution-exceptions','Operational responsibilities','bar',exceptions),section:'actions',definition:'Actual aggregate responsibilities; categories can overlap and are not a count of unique incidents or deadline breaches.'},{...make('batch-capacity','Batch capacity comparison','bar',[]),section:'capacity'},{...make('membership-terms','New versus renewed membership terms','bar',[]),section:'retention'},{...make('enrollment-growth','Recorded enrollment starts','line',[]),section:'capacity'});}return result;}
  return [make('aggregation-unavailable','Graphical analytics','bar',[])];
 }
 chartDrill(chart:AnalyticsChart,point:AnalyticsPoint|undefined){const section=chart.section as TrainingSection;if(!this.enabled(section))return;if(point?.id){if(chart.id.includes('coach'))this.coachId=point.id;else if(chart.id.includes('sport'))this.sportId=point.id;else if(chart.id.includes('batch')||['available-seats','participation-utilization','waiting-list'].includes(chart.id))this.batchId=point.id;this.tab=section;this.refresh();}else this.select(section);}
 openPreferences(){this.hiddenDraft=new Set(this.hidden);this.preferencesOpen=true;this.editorError='';}
 toggleWidget(id:TrainingSection){this.hiddenDraft.has(id)?this.hiddenDraft.delete(id):this.hiddenDraft.add(id);}
 restoreWidgets(){this.hiddenDraft.clear();setTimeout(()=>document.getElementById('training-preferences')?.dispatchEvent(new Event('change',{bubbles:true})));}
 savePreferences(){if(this.busy||!this.context)return;this.busy=true;this.editorError='';this.subscriptions.add(this.api.preferences(this.context.preferenceVersion,[...this.hiddenDraft]).subscribe({next:c=>{this.accept(c);this.preferencesOpen=false;this.busy=false;this.message='Widget preferences saved.';},error:e=>{this.busy=false;this.editorError=apiError(e).description;}}));}
 openSettings(){if(!this.context?.settings)return;this.settings={...this.context.settings,version:this.context.settings.version??0};this.settingsOpen=true;this.editorError='';}
 saveSettings(){if(this.busy||!this.settings)return;this.busy=true;this.editorError='';this.subscriptions.add(this.api.settings(this.settings).subscribe({next:c=>{this.accept(c);this.settingsOpen=false;this.busy=false;this.message='Academy policies saved.';this.refresh();},error:e=>{this.busy=false;this.editorError=apiError(e).description;}}));}
 editAction(row:CommandRow){this.action=row;this.editorError='';this.actionInput={version:row.version??0,status:row.status||'OPEN',responsibleStaffId:row.responsibleStaffId??null,outcome:row.outcome||'',nextFollowUp:row.nextFollowUp||null,snoozedUntil:row.snoozedUntil?.slice(0,16)||null};}
 get actionStatuses(){const values=['OPEN','ACKNOWLEDGED','ASSIGNED','IN_PROGRESS'];if(this.action?.investigationRequired||this.action?.category==='STUDENT'||this.action?.severity==='OPPORTUNITY'||this.action?.status==='RESOLVED')values.push('RESOLVED');if(this.action?.status==='RESOLVED'||this.action?.status==='CLOSED')values.push('CLOSED');return values;}
 saveAction(){if(this.busy||!this.action)return;this.busy=true;this.editorError='';this.subscriptions.add(this.api.action(this.action.id,this.actionInput).subscribe({next:()=>{this.action=null;this.busy=false;this.message='Action updated. Source records remain unchanged.';this.load('actions');this.load('overview');},error:e=>{this.busy=false;this.editorError=apiError(e).description;}}));}
 actionPath(row:CommandRow){return row.category==='STUDENT'?this.context?.canManageTraining?'/academy/students/'+row.studentId:'/academy/coaching':row.category==='MEMBERSHIP'?(this.context?.canManageTraining?'/academy/memberships':'/academy/coaching'):row.category==='INTEGRITY'||row.ruleType==='PENDING_ATTENDANCE'?'/academy/attendance':this.context?.canManageTraining?'/academy/batches':'/academy/coaching';}
}
