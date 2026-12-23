/** Pure presentation decisions for Business Overview. No financial aggregation happens here: every value comes from the
 * existing command-centre analytics/live responses; this file only decides how much space a section needs. */

export type InsightTone='attention'|'positive'|'opportunity';
export interface OverviewInsight {tone:InsightTone;text:string;link?:string;linkLabel?:string;queryParams?:Record<string,string>;}
export interface ShareRow {key:string;label:string;value:number|null;percent:number;}
export type PerformanceMode='none'|'summary'|'facility-types'|'sports';
export type SourceMode='none'|'single'|'multiple';

export const DEFAULT_VISIBLE_INSIGHTS=3;
const num=(v:unknown):number|null=>v==null||v===''||!Number.isFinite(Number(v))?null:Number(v);
const positive=(v:unknown)=>(num(v)??0)>0;

/** Business has recreational (session) sports. An unconfigured sport list keeps recreational widgets visible. */
export function hasRecreation(sports:{sessions?:boolean}[]|null|undefined):boolean {return !sports?.length||sports.some(s=>s.sessions!==false);}

/** Human label for configured codes such as ENGLISH or SEMI_ENGLISH; free-text names stay as configured. */
export function codeLabel(value:unknown):string {const text=String(value??'').trim();if(!text||text==='UNSPECIFIED')return 'Unspecified type';return /^[A-Z0-9_]+$/.test(text)?text.toLowerCase().replace(/_/g,' ').replace(/^./,c=>c.toUpperCase()):text;}

/** Contribution bars: width is the share of the listed total (never of an unrelated maximum). Null values stay null. */
export function shares(rows:any[],key:string,label:(row:any)=>string,id:(row:any)=>string=label):ShareRow[] {
 const total=rows.reduce((sum,r)=>sum+Math.max(0,num(r?.[key])??0),0);
 return rows.map(r=>{const value=num(r?.[key]);return {key:id(r),label:label(r),value,percent:total>0&&value!=null&&value>0?value/total*100:0};}).sort((a,b)=>(b.value??-1)-(a.value??-1));
}

/** Bars relative to the largest row, used where a total share would be misleading (occupied hours per facility). */
export function relative(rows:any[],key:string,label:(row:any)=>string):ShareRow[] {
 const max=rows.reduce((m,r)=>Math.max(m,num(r?.[key])??0),0);
 return rows.map(r=>{const value=num(r?.[key]);return {key:String(r?.facilityId??label(r)),label:label(r),value,percent:max>0&&value!=null?value/max*100:0};}).sort((a,b)=>(b.value??-1)-(a.value??-1));
}

const active=(r:any)=>positive(r?.revenue)||(num(r?.netCollections)??0)!==0||positive(r?.completedSessions)||positive(r?.reservations);

/** Single-sport businesses get facility-type attribution only when at least two configured types earned revenue;
 * otherwise a one-line summary replaces a "100% of revenue" chart. */
export function performanceMode(rows:any[]|null|undefined,configuredSports:number):PerformanceMode {
 const live=(rows||[]).filter(active);if(!live.length)return 'none';
 const attributed=live.filter(r=>r.sportId!=null);
 if(configuredSports<=1||attributed.length<=1){const types=(attributed[0]||live[0])?.facilityTypes||[];return types.filter((t:any)=>positive(t.revenue)).length>=2?'facility-types':'summary';}
 return 'sports';
}

export function sourceMode(rows:any[]|null|undefined):SourceMode {
 const live=(rows||[]).filter(r=>positive(r?.earnedRevenue)||(num(r?.netCollections)??0)!==0);
 return !live.length?'none':live.length===1?'single':'multiple';
}
export function activeSources(rows:any[]|null|undefined):any[] {return (rows||[]).filter(r=>positive(r?.earnedRevenue)||(num(r?.netCollections)??0)!==0);}

/** Hours that contain recorded occupancy, widened to at least six columns, so the heatmap does not render 24 empty hours. */
export function heatmapWindow(cells:{hour:number;value:number}[][]):number[] {
 const used=cells.flat().filter(c=>c.value>0).map(c=>c.hour);if(!used.length)return [];
 let from=Math.min(...used),to=Math.max(...used);while(to-from<5){if(from>0)from--;if(to-from<5&&to<23)to++;if(from===0&&to===23)break;}
 return Array.from({length:to-from+1},(_,i)=>from+i);
}

/** Repeat rate among identified customers only; null when no identified customer visited (never 0% by assumption). */
export function repeatRate(customers:any):number|null {const unique=num(customers?.uniqueCustomers),returning=num(customers?.returningCustomers);return unique&&unique>0&&returning!=null?Math.round(returning/unique*1000)/10:null;}

const DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const money=(v:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(v);

/** Deterministic Standard insights: the server's comparison insights plus observations already present in loaded
 * widgets. Attention first, then positive, then opportunities. No percentage is produced without a comparison base. */
export function overviewInsights(input:{server?:string[]|null;financial?:any;live?:any;heatmap?:{weekday:number;hour:number;occupiedHours:number}[]|null;customers?:any;academy?:any;finance?:boolean}):OverviewInsight[] {
 const out:OverviewInsight[]=[];const finance=input.finance!==false;
 for(const text of input.server||[]){
  const attention=/decreas|unpaid|overdue|outstanding/i.test(text);
  out.push({tone:attention?'attention':'positive',text,...(finance?{link:'/finance',linkLabel:'Finance Centre'}:{})});
 }
 const outstanding=num(input.financial?.customerOutstanding);
 if(outstanding!=null&&outstanding>0)out.push({tone:'attention',text:`${money(outstanding)} in completed customer bills is unpaid right now.`,...(finance?{link:'/finance',linkLabel:'Review in Finance Centre'}:{})});
 const expiring=num(input.academy?.expiringMemberships);
 if(expiring!=null&&expiring>0)out.push({tone:'attention',text:`${expiring} training membership${expiring===1?'':'s'} expire soon.`,link:'/academy/memberships',linkLabel:'Open Memberships'});
 const occupied=num(input.live?.occupied),capacity=num(input.live?.activeFacilities);
 if(occupied!=null&&capacity&&capacity>1&&occupied===capacity)out.push({tone:'positive',text:`All ${capacity} facilities are in use right now.`,link:'/academy/dashboard',linkLabel:'Open Live Floor'});
 const fresh=num(input.customers?.newCustomers);
 if(fresh!=null&&fresh>0)out.push({tone:'positive',text:`${fresh} new customer${fresh===1?'':'s'} registered in this period.`});
 const cells=(input.heatmap||[]).filter(c=>positive(c.occupiedHours));
 if(cells.length>=3){const peak=cells.reduce((a,b)=>Number(b.occupiedHours)>Number(a.occupiedHours)?b:a);
  out.push({tone:'opportunity',text:`Busiest recorded time: ${DAYS[peak.weekday-1]||'Day '+peak.weekday} ${String(peak.hour).padStart(2,'0')}:00–${String((peak.hour+1)%24).padStart(2,'0')}:00 (${Number(peak.occupiedHours).toFixed(1)} occupied hours). Quieter hours may suit offers or training slots.`});}
 const rank:Record<InsightTone,number>={attention:0,positive:1,opportunity:2};
 return out.map((v,i)=>({v,i})).sort((a,b)=>rank[a.v.tone]-rank[b.v.tone]||a.i-b.i).map(x=>x.v);
}
