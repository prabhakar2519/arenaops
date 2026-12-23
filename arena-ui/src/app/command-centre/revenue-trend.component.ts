import {CommonModule} from '@angular/common';
import {Component,Input,OnChanges,AfterViewInit,OnDestroy,ElementRef,NgZone,Optional} from '@angular/core';

export type TrendMode='period'|'cumulative';
export interface TrendBucket {time:number;value:number;}

/** Calendar buckets in the academy's local reporting time between [from,to). Current periods end at "now" on the server,
 * so future intervals are never drawn. Missing buckets in a successful sparse response mean nothing was recorded. */
export function trendBuckets(rows:any[],key:string,from:string,to:string,interval:string):TrendBucket[] {
 const stamp=(value:string)=>{const m=/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(value||'');return m?Date.UTC(+m[1],+m[2]-1,+m[3],+(m[4]||0),+(m[5]||0)):NaN;};
 const floor=(ms:number)=>{const d=new Date(ms);d.setUTCSeconds(0,0);d.setUTCMinutes(0);if(interval!=='hour')d.setUTCHours(0);if(interval==='week')d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));if(['month','year'].includes(interval))d.setUTCDate(1);if(interval==='year')d.setUTCMonth(0);return d.getTime();};
 const next=(ms:number)=>{const d=new Date(ms);if(interval==='year')d.setUTCFullYear(d.getUTCFullYear()+1);else if(interval==='month')d.setUTCMonth(d.getUTCMonth()+1);else if(interval==='week')d.setUTCDate(d.getUTCDate()+7);else if(interval==='day')d.setUTCDate(d.getUTCDate()+1);else d.setUTCHours(d.getUTCHours()+1);return d.getTime();};
 const start=stamp(from),end=stamp(to);if(!Number.isFinite(start)||!Number.isFinite(end))return [];
 const values=new Map<number,number>();for(const r of rows||[]){const v=Number(r?.[key]);if(r?.[key]!=null&&Number.isFinite(v)){const t=floor(stamp(r.bucket));values.set(t,(values.get(t)||0)+v);}}
 const result:TrendBucket[]=[];for(let time=floor(start);time<end;time=next(time)){if(result.length>=2000)return [];result.push({time,value:values.get(time)||0});}return result;
}
/** Running total from the start of the period; each bucket includes everything recorded up to its end. */
export function cumulative(buckets:TrendBucket[]):TrendBucket[] {let sum=0;return buckets.map(b=>({time:b.time,value:sum+=b.value}));}

@Component({selector:'ao-revenue-trend',standalone:true,imports:[CommonModule],host:{'[attr.data-fitted]':'plotHeight>0?true:null'},template:`
 <figure [class.compact]="compact" [attr.aria-label]="compact?'Earned revenue sparkline':'Revenue Trend · '+(mode==='cumulative'?'cumulative':'interval')+' revenue in INR'">
  <ng-container *ngIf="points.length;else empty">
   <div class="legend" *ngIf="!compact"><span><i></i>Earned revenue</span><span *ngIf="hasCollections"><i class="collections"></i>Net collections</span><span *ngIf="hasPrevious"><i class="previous"></i>Previous equivalent period</span><small>{{mode==='cumulative'?'Running total since period start':'Revenue earned per '+interval+' · not cumulative'}}</small></div>
   <svg (pointermove)="inspect($event)" (click)="inspect($event)" (pointerleave)="selected=-1" [attr.viewBox]="compact?'0 0 720 140':'0 0 800 '+layoutHeight" role="img" [attr.aria-label]="compact?'Recorded earned revenue by interval':'Current'+(hasPrevious?' and previous':'')+' '+(mode==='cumulative'?'cumulative':'interval')+' earned revenue. Exact amounts available in the values table.'">
    <g *ngIf="!compact"><g *ngFor="let tick of ticks"><line x1="65" x2="780" [attr.y1]="tick.y" [attr.y2]="tick.y" class="grid"/><text x="54" [attr.y]="tick.y+4" text-anchor="end">{{tick.label}}</text></g><text *ngFor="let p of labels" [attr.x]="p.x" [attr.y]="layoutHeight-8" text-anchor="middle">{{p.label}}</text></g>
    <path [attr.d]="area" class="area"/><path *ngIf="hasPrevious&&!compact" [attr.d]="previousLine" class="previous-line"/><path *ngIf="hasCollections&&!compact" [attr.d]="collectionsLine" class="collections-line"/><path [attr.d]="line" class="current-line"/>
    <g *ngIf="!compact"><circle *ngFor="let p of points;let i=index" [attr.cx]="p.x" [attr.cy]="p.y" r="10" fill="transparent" tabindex="0" role="button" [attr.aria-label]="description(p)" (mouseenter)="selected=i" (mouseleave)="selected=-1" (focus)="selected=i" (blur)="selected=-1" (click)="selected=i"><title>{{description(p)}}</title></circle><g *ngIf="selected>=0"><line [attr.x1]="points[selected].x" [attr.x2]="points[selected].x" [attr.y1]="top" [attr.y2]="bottom" class="crosshair"/><circle [attr.cx]="points[selected].x" [attr.cy]="points[selected].y" r="4" class="selected"/></g></g>
   </svg>
   <output *ngIf="!compact&&selected>=0" class="tooltip">{{description(points[selected])}}</output>
   <p *ngIf="!compact&&!hasPrevious&&showPrevious" class="note">Previous-period comparison unavailable.</p>
  </ng-container><ng-template #empty><p class="note">{{compact?'Revenue trend unavailable':'No recorded revenue trend in this period.'}}</p></ng-template>
 </figure>`,styles:[`
 :host{display:block;min-width:0}figure{margin:0;position:relative}svg{display:block;width:100%;height:auto;overflow:visible}.legend{display:flex;align-items:center;gap:6px 16px;flex-wrap:wrap;font-size:11px;color:var(--text-muted);margin:0 0 4px}.legend span{display:flex;align-items:center;gap:6px}.legend small{margin-left:auto}i{width:18px;border-top:3px solid #047857;border-radius:2px}i.previous{border-top:2px dashed #7b899b}i.collections{border-top:2px solid #7c3aed}.grid{stroke:var(--border-main,#D8E1E8);stroke-width:1;stroke-dasharray:3 5}text{fill:var(--text-muted,#526473);font:11px Inter,sans-serif}.current-line{stroke:#047857;stroke-width:2.5;fill:none;stroke-linejoin:round;stroke-linecap:round}.previous-line{stroke:#7b899b;stroke-width:2;stroke-dasharray:6 6;fill:none;stroke-linejoin:round}.collections-line{stroke:#7c3aed;stroke-width:2;fill:none;stroke-linejoin:round;stroke-linecap:round}.crosshair{stroke:var(--text-muted,#526473);stroke-width:1;stroke-dasharray:2 3}.area{fill:#34D399;fill-opacity:.12}.selected{fill:#047857;stroke:var(--bg-card);stroke-width:2}.tooltip{position:absolute;left:65px;top:28px;max-width:calc(100% - 80px);padding:7px 10px;background:var(--bg-card);color:var(--text-main);border:1px solid var(--border-main);border-radius:8px;box-shadow:var(--shadow-lg);font-size:12px;pointer-events:none}.note{font-size:12px;color:var(--text-muted);padding:8px 0;margin:0}.compact .current-line{stroke:#34D399;stroke-width:3}.compact .area{fill-opacity:.15}.compact .note{color:#A7DCC8;padding:4px 0}.compact svg{height:64px}:host-context(body.dark-green) .current-line{stroke:#34D399}:host-context(body.dark-green) .collections-line{stroke:#c4b5fd}:host-context(body.dark-green) i.collections{border-top-color:#c4b5fd}@media(max-width:600px){text{font-size:20px}.legend{gap:4px 10px}.legend small{width:100%;margin-left:0}svg{min-height:150px}.compact svg{min-height:0}.tooltip{left:8px;max-width:calc(100% - 16px)}}
 :host([data-fitted]) text{font-size:var(--trend-axis-font,12px)}
 `]})
export class RevenueTrendComponent implements OnChanges,AfterViewInit,OnDestroy {
 constructor(@Optional() private element?:ElementRef<HTMLElement>,@Optional() private zone?:NgZone){}
 @Input() plotHeight=0;layoutHeight=230;private observer?:ResizeObserver;private lastWidth=0;
 ngAfterViewInit(){if(this.plotHeight&&this.element&&typeof ResizeObserver!=='undefined'){this.observer=new ResizeObserver(entries=>{const width=entries[0]?.contentRect.width||0;if(Math.abs(width-this.lastWidth)<1)return;this.lastWidth=width;if(this.zone)this.zone.run(()=>this.ngOnChanges());else this.ngOnChanges();});this.observer.observe(this.element.nativeElement);}}
 ngOnDestroy(){this.observer?.disconnect();}
 @Input() current:any[]=[];@Input() previous:any[]=[];@Input() period:any;@Input() compact=false;@Input() fallbackInterval='hour';
 @Input() mode:TrendMode='period';@Input() showCollections=false;@Input() showPrevious=true;@Input() height=230;
 points:any[]=[];labels:any[]=[];ticks:any[]=[];line='';previousLine='';collectionsLine='';area='';hasPrevious=false;hasCollections=false;selected=-1;interval='hour';top=12;bottom=190;
 ngOnChanges(){const width=this.element?.nativeElement.clientWidth||this.lastWidth;this.layoutHeight=this.plotHeight&&width?Math.max(100,800*this.plotHeight/width):this.height;if(this.plotHeight&&width)this.element?.nativeElement.style.setProperty('--trend-axis-font',String(12*800/width)+'px');this.selected=-1;this.interval=this.period?.granularity||this.fallbackInterval;this.points=[];this.hasPrevious=false;this.hasCollections=false;if(!this.current?.length||!this.period)return;
  const series=(rows:any[],key:string,from:string,to:string)=>{const b=trendBuckets(rows,key,from,to,this.interval);return this.mode==='cumulative'?cumulative(b):b;};
  const c=series(this.current,'revenue',this.period.from,this.period.to);if(!c.length)return;
  const p=this.showPrevious&&this.previous?.length?series(this.previous,'revenue',this.period.previousFrom,this.period.previousTo):[];
  const k=this.showCollections&&this.current.some(r=>r?.netCollections!=null)?series(this.current,'netCollections',this.period.from,this.period.to):[];
  this.hasPrevious=p.length>0;this.hasCollections=k.length>0;
  const values=[0,...c.map(v=>v.value),...p.map(v=>v.value),...k.map(v=>v.value)];const max=Math.max(...values)||1,min=Math.min(...values),range=max-min||1;
  const left=this.compact?0:65,right=this.compact?720:780;this.top=this.compact?8:12;this.bottom=this.compact?130:this.layoutHeight-40;const top=this.top,bottom=this.bottom;
  const y=(v:number)=>bottom-(v-min)/range*(bottom-top);const x=(i:number)=>left+(right-left)*(c.length===1?.5:i/(c.length-1));
  this.points=c.map((v,i)=>({...v,x:x(i),y:y(v.value),previous:p[i]?p[i].value:null,previousTime:p[i]?.time,collections:k[i]?k[i].value:null}));
  const path=(points:{x:number;y:number}[])=>points.map((v,i)=>`${i?'L':'M'}${v.x.toFixed(2)},${v.y.toFixed(2)}`).join(' ');
  this.line=path(this.points);this.previousLine=path(p.slice(0,c.length).map((v,i)=>({x:x(i),y:y(v.value)})));this.collectionsLine=path(k.slice(0,c.length).map((v,i)=>({x:x(i),y:y(v.value)})));
  this.area=`${this.line} L${this.points.at(-1).x},${y(Math.max(0,min))} L${this.points[0].x},${y(Math.max(0,min))} Z`;
  this.ticks=Array.from({length:4},(_,i)=>{const value=min+range*i/3;return {y:y(value),label:new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',notation:'compact',maximumFractionDigits:1}).format(value)}});
  this.labels=this.points.filter((_,i)=>i===0||i===c.length-1||i%Math.ceil(c.length/6)===0).filter((v,i,all)=>i===0||v.x-all[i-1].x>65).map(v=>({x:v.x,label:this.date(v.time)}));
 }
 inspect(event:PointerEvent|MouseEvent){if(this.compact||!this.points.length)return;const box=(event.currentTarget as SVGElement).getBoundingClientRect();const x=(event.clientX-box.left)/box.width*800;this.selected=Math.max(0,Math.min(this.points.length-1,Math.round((x-65)/715*(this.points.length-1))));}
 private date(time:number){return new Intl.DateTimeFormat('en-IN',{timeZone:'UTC',...(this.interval==='hour'?{hour:'numeric',hour12:true} :this.interval==='year'?{year:'numeric'}:this.interval==='month'?{month:'short',year:'2-digit'}:{day:'numeric',month:'short'})}).format(time);}
 description(p:any){const money=(v:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(v);const total=this.mode==='cumulative'?' to date':'';
  return `${this.date(p.time)} · ${money(p.value)}${total}${p.collections===null?'':` · net collections ${money(p.collections)}${total}`}${p.previous===null?'':` · previous ${this.date(p.previousTime)}: ${money(p.previous)}`}`;}
}
