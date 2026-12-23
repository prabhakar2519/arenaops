/** Render our SVG at Android launcher densities; no downloaded assets or service. */
import { chromium } from '@playwright/test';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const res=path.join(root,'android/app/src/main/res');
const svg=await readFile(path.join(root,'mobile/icons/arena-launcher.svg'),'utf8');
const paths=svg.match(/<path\b[^>]*\/>/g);
if(!paths?.length)throw new Error('Missing arena vector paths');
const map={d:'pathData',fill:'fillColor',stroke:'strokeColor','stroke-width':'strokeWidth','stroke-linecap':'strokeLineCap'};
const vectors=paths.map(p=>{
 const attrs=[...p.matchAll(/([\w-]+)="([^"]*)"/g)].map(([,key,value])=>{
  if(!map[key])throw new Error('Unsupported SVG attribute: '+key);
  return `android:${map[key]}="${value==='none'?'#00000000':value}"`;
 });
 return '    <path '+attrs.join(' ')+'/>';
});
await writeFile(path.join(res,'drawable/arena_launcher_foreground.xml'),
 '<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">\n'+vectors.join('\n')+'\n</vector>\n');
await writeFile(path.join(res,'drawable/arena_launcher_monochrome.xml'),
 '<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">\n'+vectors.join('\n').replace(/android:(fillColor|strokeColor)="(?!#00000000)[^"]+"/g, 'android:$1="#000000"')+'\n</vector>\n');
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 for(const [density,size] of [['mdpi',48],['hdpi',72],['xhdpi',96],['xxhdpi',144],['xxxhdpi',192]]){
  const folder=path.join(res,'mipmap-'+density);await mkdir(folder,{recursive:true});
  for(const round of [false,true]){
   const page=await browser.newPage({viewport:{width:size,height:size},deviceScaleFactor:1});
   await page.setContent(`<style>html,body{margin:0;width:100%;height:100%;background:transparent}.icon{width:100%;height:100%;background:#FFFFFF;border-radius:${round?'50%':'20%'};overflow:hidden}svg{width:100%;height:100%}</style><div class="icon">${svg}</div>`);
   await page.screenshot({path:path.join(folder,round?'ic_launcher_round.png':'ic_launcher.png'),omitBackground:true});await page.close();
  }
 }
 const page=await browser.newPage({viewport:{width:512,height:512},deviceScaleFactor:1});
 await page.setContent(`<style>body{margin:0;background:transparent}svg{width:512px;height:512px;background:#FFFFFF;border-radius:20%}</style>${svg}`);
 await page.screenshot({path:path.join(root,'mobile/icons/arena-launcher-preview.png'),omitBackground:true});
}finally{await browser.close();}
console.log('Generated Android adaptive vector, legacy launcher icons at five densities, and preview.');
