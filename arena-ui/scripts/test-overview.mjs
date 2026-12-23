// Business Overview compact/adaptive decisions and cumulative revenue. Values come from the backend; these tests pin
// how the dashboard chooses compact presentations without changing any financial definition.
import '@angular/compiler';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import ts from 'typescript';import {createRequire} from 'node:module';import {pathToFileURL} from 'node:url';
const require=createRequire(import.meta.url);
const load=async path=>{let code=ts.transpileModule(fs.readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022,experimentalDecorators:true}}).outputText;code=code.replace(/from ['"]([^'"]+)['"]/g,(_,name)=>`from '${pathToFileURL(require.resolve(name)).href}'`);return import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));};
const m=await load('../src/app/command-centre/overview.model.ts');
const {RevenueTrendComponent,trendBuckets,cumulative}=await load('../src/app/command-centre/revenue-trend.component.ts');
const period={from:'2026-11-12T00:00',to:'2026-11-12T04:00',previousFrom:'2026-11-11T00:00',previousTo:'2026-11-11T04:00',granularity:'hour'};
const chart=(o)=>{const c=new RevenueTrendComponent();Object.assign(c,{period,current:[],previous:[]},o);c.ngOnChanges();return c;};

test('cumulative revenue is a running total that ends at the period total',()=>{
 const rows=[{bucket:'2026-11-12T01:00',revenue:50,netCollections:20},{bucket:'2026-11-12T03:00',revenue:30,netCollections:-5}];
 assert.deepEqual(cumulative(trendBuckets(rows,'revenue',period.from,period.to,'hour')).map(b=>b.value),[0,50,50,80]);
 const c=chart({current:rows,mode:'cumulative',showCollections:true});
 assert.deepEqual(c.points.map(p=>p.value),[0,50,50,80]);assert.deepEqual(c.points.map(p=>p.collections),[0,20,20,15],'refunds reduce cumulative net collections');
 assert.match(c.description(c.points[3]),/₹80\.00 to date · net collections ₹15\.00 to date/);
});
test('interval view stays per-bucket and collections/previous lines are optional',()=>{
 const c=chart({current:[{bucket:'2026-11-12T02:00',revenue:40,netCollections:60}],previous:[{bucket:'2026-11-11T02:00',revenue:10}],showCollections:false,showPrevious:false});
 assert.deepEqual(c.points.map(p=>p.value),[0,0,40,0]);assert.equal(c.hasCollections,false);assert.equal(c.hasPrevious,false);
 const d=chart({current:[{bucket:'2026-11-12T02:00',revenue:40,netCollections:60}],previous:[{bucket:'2026-11-11T02:00',revenue:10}],showCollections:true});
 assert.equal(d.hasCollections,true);assert.equal(d.hasPrevious,true);assert.deepEqual(d.points.map(p=>p.previous),[0,0,10,0]);
});
test('the trend never draws intervals after the period end (no future zero revenue)',()=>{
 assert.equal(trendBuckets([{bucket:'2026-11-12T09:00',revenue:5}],'revenue','2026-11-12T00:00','2026-11-12T04:20','hour').length,5);
});
test('single-sport businesses avoid a 100% sport comparison and use facility types only when two types earned',()=>{
 const one=[{sportId:1,sport:'Snooker',revenue:500,completedSessions:3,facilityTypes:[{facilityType:'ENGLISH',revenue:300},{facilityType:'POOL',revenue:200}]}];
 assert.equal(m.performanceMode(one,1),'facility-types');
 assert.equal(m.performanceMode([{...one[0],facilityTypes:[{facilityType:'ENGLISH',revenue:500}]}],1),'summary');
 assert.equal(m.performanceMode([{sportId:1,sport:'Snooker',revenue:0,completedSessions:0}],1),'none');
 assert.equal(m.performanceMode([...one,{sportId:2,sport:'Badminton',revenue:100,completedSessions:1}],2),'sports');
 assert.equal(m.performanceMode([...one,{sportId:2,sport:'Badminton',revenue:0,completedSessions:0}],2),'facility-types','a configured but idle second sport is not a comparison');
 assert.equal(m.codeLabel('SEMI_ENGLISH'),'Semi english');assert.equal(m.codeLabel('Wooden court'),'Wooden court');
});
test('revenue sources adapt to zero, one and many sources without dropping collection-only sources',()=>{
 assert.equal(m.sourceMode([]),'none');assert.equal(m.sourceMode([{source:'Walk-in sessions',earnedRevenue:0,netCollections:0}]),'none');
 assert.equal(m.sourceMode([{source:'Walk-in sessions',earnedRevenue:200,netCollections:150}]),'single');
 assert.equal(m.sourceMode([{source:'Walk-in sessions',earnedRevenue:200,netCollections:150},{source:'Training fees',earnedRevenue:null,netCollections:900}]),'multiple');
 const s=m.shares([{source:'A',earnedRevenue:300},{source:'B',earnedRevenue:100},{source:'C',earnedRevenue:null}],'earnedRevenue',r=>r.source);
 assert.deepEqual(s.map(r=>[r.label,r.percent]),[['A',75],['B',25],['C',0]]);assert.equal(s[2].value,null,'unavailable stays unavailable');
});
test('heatmap shows only the active hour window and repeat rate needs identified customers',()=>{
 const cells=d=>Array.from({length:24},(_,hour)=>({hour,value:d[hour]||0}));
 assert.deepEqual(m.heatmapWindow([cells({18:1,20:2})]),[16,17,18,19,20,21]);assert.deepEqual(m.heatmapWindow([cells({})]),[]);
 assert.equal(m.repeatRate({uniqueCustomers:0,returningCustomers:0}),null);assert.equal(m.repeatRate({uniqueCustomers:3,returningCustomers:1}),33.3);
 assert.equal(m.hasRecreation([{sessions:false}]),false);assert.equal(m.hasRecreation([]),true);
});
test('insights put attention first, cap nothing themselves and never invent comparisons',()=>{
 const all=m.overviewInsights({server:['Completed service revenue increased 25% versus the comparison period.'],financial:{customerOutstanding:100},live:{occupied:2,activeFacilities:2},customers:{newCustomers:1},heatmap:[{weekday:4,hour:10,occupiedHours:2.5},{weekday:4,hour:11,occupiedHours:1},{weekday:5,hour:9,occupiedHours:.5}]});
 assert.equal(all[0].tone,'attention');assert.ok(all.length>m.DEFAULT_VISIBLE_INSIGHTS);assert.equal(m.DEFAULT_VISIBLE_INSIGHTS,3);
 assert.ok(all.some(i=>/Thu 10:00–11:00/.test(i.text)));assert.ok(all.every(i=>!/NaN|undefined/.test(i.text)));
 assert.deepEqual(m.overviewInsights({server:[],financial:{customerOutstanding:0},heatmap:[{weekday:1,hour:1,occupiedHours:1}]}),[],'one observation is not a peak');
 assert.equal(m.overviewInsights({financial:{customerOutstanding:50},finance:false})[0].link,undefined,'no finance link without financial access');
});
