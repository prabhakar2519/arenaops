import {Component,Input,Output,EventEmitter,ViewChild,ElementRef,HostListener,AfterViewInit,OnChanges} from '@angular/core';
import {CommonModule} from '@angular/common';
export interface AnalyticsPoint {label:string;primary:number|null;secondary?:number|null;id?:number|null;tone?:string|null;}
export interface AnalyticsChart {id:string;title:string;kind:'bar'|'line'|'donut'|'gauge';primaryLabel:string;secondaryLabel?:string;unit:string;definition:string;emptyMessage:string;section:string;rows:AnalyticsPoint[];}
@Component({selector:'ao-analytics-chart',standalone:true,imports:[CommonModule],template:`
<figure *ngIf="chart as c;else legacy" class="graph" [attr.data-chart-id]="c.id">
 <figcaption>{{c.title}} <span tabindex="0" [title]="c.definition" aria-label="Chart calculation definition">ⓘ</span></figcaption>
 <p class="graph-description">{{c.definition}}</p>
 <div *ngIf="!hasGraphValues" class="graph-empty" role="status">{{c.emptyMessage||'No supporting recorded observations in this scope. Missing values are unavailable, not zero.'}}</div>
 <ng-container *ngIf="hasGraphValues">
 <div class="ring-layout" *ngIf="c.kind==='donut'||c.kind==='gauge';else cartesian">
 <svg viewBox="0 0 180 180" class="ring" role="img" [attr.aria-label]="c.title"><title>{{c.title}}</title>
 <circle cx="90" cy="90" r="65" fill="none" stroke="var(--af-border)" stroke-width="22"/>
 <ng-container *ngIf="c.kind==='donut'"><circle *ngFor="let r of c.rows;let i=index" cx="90" cy="90" r="65" pathLength="100" fill="none" stroke-width="22" [attr.stroke]="colour(i,r.tone)" [attr.stroke-dasharray]="slice(r)+' '+(100-slice(r))" [attr.stroke-dashoffset]="offset(i)" transform="rotate(-90 90 90)" tabindex="0" role="button" [attr.aria-label]="description(r)" (mouseenter)="active=i" (focus)="active=i" (click)="drill.emit(r)" (keydown.enter)="drill.emit(r)"><title>{{description(r)}}</title></circle></ng-container>
 <circle *ngIf="c.kind==='gauge'" cx="90" cy="90" r="65" pathLength="100" fill="none" stroke-width="22" [attr.stroke]="colour(1)" [attr.stroke-dasharray]="gaugeValue+' '+(100-gaugeValue)" transform="rotate(-90 90 90)"><title>{{description(c.rows[0])}}</title></circle>
 <text x="90" y="88" text-anchor="middle" fill="currentColor" font-size="24" font-weight="700">{{format(c.kind==='gauge'?c.rows[0].primary:graphTotal)}}{{c.kind==='gauge'?'%':''}}</text><text x="90" y="109" text-anchor="middle" fill="currentColor" font-size="11">{{c.kind==='gauge'?'utilization':c.unit}}</text></svg>
 <ul class="ring-legend"><li *ngFor="let r of c.rows;let i=index"><button type="button" (click)="active=i;drill.emit(r)" [title]="description(r)"><i [style.background]="colour(i,r.tone)"></i>{{r.label}} <strong>{{format(r.primary)}}{{c.unit==='%'?'%':''}}</strong></button></li></ul></div>
 <ng-template #cartesian><div class="plot" #frame><svg [attr.viewBox]="'0 0 '+plotWidth+' 285'" [style.min-width.px]="plotWidth" role="img" [attr.aria-label]="c.title"><title>{{c.title}}</title>
 <g *ngFor="let tick of [0,1,2,3,4]"><line x1="52" [attr.x2]="plotWidth-18" [attr.y1]="222-tick*46" [attr.y2]="222-tick*46" stroke="currentColor" opacity=".15"/><text x="46" [attr.y]="226-tick*46" text-anchor="end" fill="currentColor" font-size="11">{{format(graphMaximum*tick/4)}}</text></g>
 <text x="52" y="18" fill="currentColor" font-size="11">{{c.unit}}</text><text [attr.x]="plotWidth/2" y="281" text-anchor="middle" fill="currentColor" font-size="11">{{c.rows[0].label.match('^[0-9]{4}-')?'Session / period date':'Category / source'}}</text>
 <ng-container *ngIf="c.kind==='line'"><polyline *ngFor="let segment of segments(false)" [attr.points]="segment" fill="none" [attr.stroke]="colour(0)" stroke-width="2.5"/><polyline *ngFor="let segment of segments(true)" [attr.points]="segment" fill="none" [attr.stroke]="colour(1)" stroke-width="2.5"/></ng-container>
 <g *ngFor="let r of c.rows;let i=index" tabindex="0" role="button" [attr.aria-label]="description(r)" (mouseenter)="active=i" (focus)="active=i" (click)="drill.emit(r)" (keydown.enter)="drill.emit(r)">
 <title>{{description(r)}}</title><ng-container *ngFor="let secondary of [false,true]">
 <rect *ngIf="c.kind==='bar'&&valid(secondary?r.secondary:r.primary)" [attr.x]="gx(i)+(secondary?band*.42:0)" [attr.y]="gy(secondary?r.secondary:r.primary)" [attr.width]="barWidth" [attr.height]="barHeight(secondary?r.secondary:r.primary)" rx="2" [attr.fill]="colour(secondary?1:0,secondary?undefined:r.tone)"/>
 <circle *ngIf="c.kind==='line'&&valid(secondary?r.secondary:r.primary)" [attr.cx]="gx(i)+band*.3" [attr.cy]="gy(secondary?r.secondary:r.primary)" r="4" [attr.fill]="colour(secondary?1:0)"/>
 </ng-container><text *ngIf="i%graphTick===0" [attr.x]="gx(i)+band*.3" y="242" text-anchor="middle" fill="currentColor" font-size="11">{{r.label.slice(0,15)}}</text></g></svg></div>
 <div class="series-legend"><span><i [style.background]="colour(0)"></i>{{c.primaryLabel}}</span><span *ngIf="c.secondaryLabel"><i [style.background]="colour(1)"></i>{{c.secondaryLabel}}</span></div></ng-template>
 <p class="graph-tooltip" aria-live="polite">{{active>=0&&c.rows[active]?description(c.rows[active]):'Hover or focus a data point for exact values. Select it to review the source.'}}</p>
 <details class="graph-data"><summary>View exact chart data</summary><div><table><thead><tr><th>Category / date</th><th>{{c.primaryLabel}}</th><th *ngIf="c.secondaryLabel">{{c.secondaryLabel}}</th></tr></thead><tbody><tr *ngFor="let r of c.rows"><th>{{r.label}}</th><td>{{format(r.primary)}}</td><td *ngIf="c.secondaryLabel">{{format(r.secondary)}}</td></tr></tbody></table></div></details>
 </ng-container><button type="button" class="graph-review" (click)="drill.emit(undefined)">Open {{c.section}} analysis</button>
</figure><ng-template #legacy>
<figure><figcaption>{{title}}</figcaption><p *ngIf="!rows.length">No recorded activity in this period.</p><svg *ngIf="rows.length" viewBox="0 0 720 220" role="img" [attr.aria-label]="title" preserveAspectRatio="xMidYMid meet">
<path [attr.d]="'M40 10V'+baseline+'H710'" fill="none" stroke="currentColor" opacity=".18"/>
<g *ngFor="let row of rows;let i=index"><rect [attr.x]="42+i*width" [attr.y]="y(row[key])" [attr.width]="width*.6" [attr.height]="height(row[key])" rx="2" [attr.fill]="negative(row[key])?'var(--danger,#b42318)':'var(--brand,#047857)'"><title>{{row[label]}}: {{row[key]}}</title></rect><rect *ngIf="secondary" [attr.x]="42+i*width+width*.62" [attr.y]="y(row[secondary])" [attr.width]="width*.3" [attr.height]="height(row[secondary])" [attr.fill]="negative(row[secondary])?'var(--danger,#b42318)':'var(--comparison,#34D399)'"><title>{{row[label]}} · {{secondary}}: {{row[secondary]}}</title></rect><text *ngIf="i % tick === 0" [attr.x]="42+i*width" y="207" font-size="10" fill="currentColor">{{short(row[label])}}</text></g></svg>
<small>{{name(key)}} <span *ngIf="secondary"> · {{name(secondary)}}</span> · Hover or focus on the data table for exact values.</small></figure></ng-template>`,styles:[`:host{display:block;min-width:0}figure{margin:0}figcaption{font-weight:600;margin-bottom:12px}svg{width:100%;max-height:260px}small{color:var(--text-muted)}:host-context(body.dark-green){--comparison:#93c5fd}.graph{padding:16px;border:1px solid var(--af-border);border-radius:12px;background:var(--af-surface);color:var(--af-text);height:100%;box-sizing:border-box}.graph-description{font-size:.78rem;color:var(--af-secondary);line-height:1.5;min-height:36px}.graph-empty{min-height:220px;display:grid;place-items:center;text-align:center;color:var(--af-secondary);font-size:.9rem}.plot{width:100%;overflow-x:auto}.plot svg{display:block;width:100%;max-height:none;height:285px}.ring-layout{display:flex;align-items:center;justify-content:center;gap:14px;flex-wrap:wrap;min-height:245px}.ring{width:180px;height:180px;flex-shrink:0}.ring-legend{padding:0;list-style:none;max-width:100%;margin:0}.ring-legend li button{display:flex;align-items:center;gap:7px;padding:6px;min-height:44px;border:0;background:transparent;color:inherit;text-align:left;font-size:.82rem;width:100%}.ring-legend strong{margin-left:auto}.ring-legend i,.series-legend i{display:inline-block;width:10px;height:10px;border-radius:2px;flex-shrink:0}.series-legend{display:flex;gap:14px;flex-wrap:wrap;font-size:.8rem;margin:8px 0}.series-legend span{display:flex;align-items:center;gap:6px}.graph-tooltip{min-height:36px;font-size:.78rem;color:var(--af-secondary);line-height:1.5}.graph-data{font-size:.8rem}.graph-data>div{overflow:auto}.graph-data table{border-collapse:collapse;width:100%}.graph-data td,.graph-data th{text-align:left;padding:8px;border-bottom:1px solid var(--af-border)}.graph-data summary{cursor:pointer}.graph-review{margin-top:12px;min-height:44px}.graph [tabindex]:focus-visible{outline:2px solid var(--fusion-blue);outline-offset:3px}`]})
export class AnalyticsChartComponent implements AfterViewInit,OnChanges {
 @Input() chart:AnalyticsChart|null=null;@Output() drill=new EventEmitter<AnalyticsPoint|undefined>();
 @ViewChild('frame') frame?:ElementRef<HTMLElement>;active=-1;hostWidth=450;
 ngOnChanges(){this.active=-1;this.fit();}ngAfterViewInit(){this.fit();}
 @HostListener('window:resize') fit(){setTimeout(()=>{const w=this.frame?.nativeElement.clientWidth;if(w)this.hostWidth=Math.max(300,w);});}
 valid(value:unknown){return typeof value==='number'&&Number.isFinite(value)&&value>=0;}
 get hasGraphValues(){return !!this.chart?.rows.some(r=>this.valid(r.primary)||this.valid(r.secondary));}
 get graphTotal(){return this.chart?.rows.reduce((n,r)=>n+(this.valid(r.primary)?r.primary!:0),0)||0;}
 get graphMaximum(){return Math.max(this.chart?.unit==='%'?100:1,...(this.chart?.rows||[]).flatMap(r=>[this.valid(r.primary)?r.primary!:0,this.valid(r.secondary)?r.secondary!:0]));}
 get plotWidth(){return Math.max(this.hostWidth,(this.chart?.rows.length||0)*38);}
 get band(){return (this.plotWidth-76)/Math.max(1,this.chart?.rows.length||0);}get barWidth(){return Math.min(36,this.band*(this.chart?.secondaryLabel? .36:.6));}
 get graphTick(){return Math.max(1,Math.ceil((this.chart?.rows.length||0)/8));}
 gx(index:number){return 56+index*this.band;}gy(value:unknown){return 222-(this.valid(value)?Number(value)/this.graphMaximum*184:0);}barHeight(value:unknown){return this.valid(value)?Math.max(1,Number(value)/this.graphMaximum*184):0;}
 get gaugeValue(){return Math.min(100,Math.max(0,Number(this.chart?.rows[0]?.primary)||0));}
 slice(row:AnalyticsPoint){return this.graphTotal>0&&this.valid(row.primary)?row.primary!/this.graphTotal*100:0;}
 offset(index:number){return -(this.chart?.rows.slice(0,index).reduce((n,r)=>n+this.slice(r),0)||0);}
 colour(index:number,tone?:string|null){return tone==='success'?'var(--success)':tone==='danger'?'var(--danger)':tone==='warning'?'var(--warning-accent)':tone==='neutral'?'var(--af-secondary)':['var(--af-text)','var(--fusion-blue)','var(--fusion-action)'][index%3];}
 format(value:unknown){return this.valid(value)?Number(value).toLocaleString(undefined,{maximumFractionDigits:2}):'Unavailable';}
 description(row:AnalyticsPoint){return row.label+': '+this.chart?.primaryLabel+' '+this.format(row.primary)+(this.chart?.secondaryLabel?' · '+this.chart.secondaryLabel+' '+this.format(row.secondary):'')+' '+this.chart?.unit;}
 segments(secondary:boolean){const segments:string[]=[];let current:string[]=[];(this.chart?.rows||[]).forEach((r,i)=>{const v=secondary?r.secondary:r.primary;if(this.valid(v))current.push((this.gx(i)+this.band*.3)+','+this.gy(v));else if(current.length){segments.push(current.join(' '));current=[];}});if(current.length)segments.push(current.join(' '));return segments;}

 @Input() rows:any[]=[];@Input() title='';@Input() key='revenue';@Input() secondary='';@Input() label='bucket';
 get width(){return 660/Math.max(1,this.rows.length);}get tick(){return Math.max(1,Math.ceil(this.rows.length/8));}
 get maximum(){return Math.max(1,...this.rows.flatMap(r=>[Math.abs(Number(r[this.key])||0),Math.abs(Number(r[this.secondary])||0)]));}
 get hasNegative(){return this.rows.some(r=>Number(r[this.key])<0||Number(r[this.secondary])<0);}
 get baseline(){return this.hasNegative?100:185;}
 negative(v:unknown){return Number(v)<0;}
 y(v:unknown){return this.negative(v)?this.baseline:this.baseline-this.height(v);}
 height(value:unknown){return Math.abs(Number(value)||0)/this.maximum*(this.hasNegative?80:165);}
 name(v:string){return v.replace(/([A-Z])/g,' $1').replace(/^./,s=>s.toUpperCase());}
 short(v:unknown){return String(v??'').replace('T',' ').slice(0,16);}
}
