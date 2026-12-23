import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/_design-tokens.scss',import.meta.url),'utf8');
function tokens(theme){
 const values={};
 for(const match of source.replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/([^{}]+)\{([^{}]*)\}/g)){
  const selector=match[1].trim();
  if(selector===':root'||selector==='body.light,body.dark-green'||(theme==='dark-green'&&selector==='body.dark-green'))
   for(const [,name,value] of match[2].matchAll(/(--[\w-]+):([^;]+);/g))values[name]=value.trim();
 }
 function resolve(name){return values[name]?.replace(/var\((--[\w-]+)\)/g,(_,key)=>resolve(key));}return resolve;
}
function luminance(hex){let c=hex.slice(1);if(c.length===3)c=[...c].map(x=>x+x).join('');return [0,2,4].map(i=>parseInt(c.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}

for(const theme of ['light','dark-green'])test(`${theme}: Emerald Frost text and actions meet AA`,()=>{
 const get=tokens(theme);
 for(const ink of ['--text-main','--text-muted','--brand','--danger','--warning'])for(const surface of ['--bg-primary','--bg-card'])assert(contrast(get(ink),get(surface))>=4.5,`${ink} on ${surface}`);
 for(const background of ['--brand','--brand-hover','--brand-pressed'])assert(contrast(get('--on-primary'),get(background))>=4.5,background);
 for(const [ink,surface] of [['--brand','--brand-soft'],['--warning','--warning-soft'],['--danger','--danger-soft'],['--on-danger','--danger'],['--facility-heading','--facility-header'],['--text-muted','--facility-header'],['--text-main','--facility-body'],['--running-ink','--facility-body'],['--text-muted','--facility-body'],['--facility-secondary-text','--facility-secondary-bg'],['--facility-action-text','--facility-action'],['--facility-action-text','--facility-action-hover'],['--facility-action-text','--facility-action-pressed'],['--dark-text','--sidebar-active'],['--shell-text','--shell-background'],['--shell-secondary','--shell-background']])assert(contrast(get(ink),get(surface))>=4.5,`${ink} on ${surface}`);
 assert(contrast(get('--border-control'),get('--bg-card'))>=3);
});
test('approved palette and semantic colours remain separate',()=>{
 const get=tokens('light');
 for(const [key,value] of Object.entries({'--steel':'#202D38','--sidebar-bg':'#064E3B','--sidebar-active':'#065F46','--color-primary':'#047857','--primary-hover':'#065F46','--primary-pressed':'#064E3B','--mint':'#34D399','--soft-emerald':'#E2F5EC','--bg-primary':'#F3F6F7','--bg-card':'#FFFFFF','--facility-header':'#CBEADB','--facility-body':'#E2F5EC','--facility-border':'#B8DECE','--shell-secondary':'#A7DCC8','--shell-icon':'#C6E8D9','--shell-divider':'#26745B','--border-main':'#D8E1E8','--success':'#16A34A','--error':'#DC2626','--information':'#2563EB','--warning-accent':'#D97706'}))assert.equal(get(key),value,key);
 assert(!/accent-amber|#FFB020|#F97316/i.test(source));
 assert.equal(tokens('dark-green')('--bg-primary'),'#10251F');
 assert.equal(tokens('dark-green')('--bg-card'),'#18352C');
});
test('Self-hosted font is Inter and covers the agreed variable weights',()=>{const data=readFileSync(new URL('../public/fonts/Inter-variable.ttf',import.meta.url));const tables={};for(let i=0;i<data.readUInt16BE(4);i++){const off=12+i*16;tables[data.toString('ascii',off,off+4)]={offset:data.readUInt32BE(off+8)};}assert(tables.name&&tables.fvar,'valid variable OpenType font');const name=tables.name.offset,count=data.readUInt16BE(name+2),strings=name+data.readUInt16BE(name+4);const names=[];for(let i=0;i<count;i++){const rec=name+6+i*12;if(data.readUInt16BE(rec)===3){const len=data.readUInt16BE(rec+8),off=data.readUInt16BE(rec+10);const bytes=Buffer.from(data.subarray(strings+off,strings+off+len));bytes.swap16();names.push(bytes.toString('utf16le'));}}assert(names.includes('Inter'));const f=tables.fvar.offset,axes=data.readUInt16BE(f+8),size=data.readUInt16BE(f+10),start=data.readUInt16BE(f+4);let weight;for(let i=0;i<axes;i++){const off=f+start+i*size;if(data.toString('ascii',off,off+4)==='wght')weight={min:data.readInt32BE(off+4)/65536,max:data.readInt32BE(off+12)/65536};}assert(weight.min<=400&&weight.max>=700);assert.match(source,/font-display:swap/);assert.match(source,/--font-main:Inter,system-ui/);});
