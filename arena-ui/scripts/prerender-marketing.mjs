/** Static public snapshots only. Angular replaces these after bootstrap; protected routes are never rendered. */
import fs from 'node:fs/promises';
import ts from 'typescript';
const root=new URL('../',import.meta.url),out=new URL('dist/arena-ui/browser/',root);
async function constants(file){const source=await fs.readFile(new URL('src/app/marketing/'+file,root),'utf8');const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText;return import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));}
const {MARKETING_PAGES}=await constants('marketing-content.ts');const {DEFAULT_WEBSITE}=await constants('website.models.ts');
const origin=process.env.ARENA_WEBSITE_ORIGIN||'';if(origin&&!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(origin))throw Error('ARENA_WEBSITE_ORIGIN must be an HTTPS origin.');
const indexable=process.env.ARENA_WEBSITE_INDEXABLE==='true'&&!!origin;
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shell=await fs.readFile(new URL('index.html',out),'utf8');
for(const [route,p] of Object.entries({'':{title:DEFAULT_WEBSITE.heroTitle,description:DEFAULT_WEBSITE.heroDescription,detail:DEFAULT_WEBSITE.description,points:['Facilities and bookings','Training and attendance','Memberships and finance']},...MARKETING_PAGES})){
 const title=escape(p.title.replaceAll('\n',' ')+' | '+DEFAULT_WEBSITE.productName);let html=shell.replace(/<title>[\s\S]*?<\/title>/,'<title>'+title+'</title>');
 html=html.replace(/<meta\s+name="(?:description|robots)"[^>]*>/g,'');
 html=html.replace('</head>',`<meta name="description" content="${escape(p.description)}"><meta name="robots" content="${indexable?'index,follow':'noindex,nofollow'}"><meta property="og:title" content="${title}"><meta property="og:description" content="${escape(p.description)}">${origin?`<link rel="canonical" href="${origin}/${route}"><meta property="og:image" content="${origin}${DEFAULT_WEBSITE.heroImage}">`:''}</head>`);
 const content=`<main aria-label="Public website"><nav aria-label="Website navigation"><a href="/">${escape(DEFAULT_WEBSITE.productName)}</a> <a href="/features">Features</a> <a href="/solutions">Solutions</a> <a href="/pricing">Pricing</a> <a href="/about">About Us</a> <a href="/contact">Contact</a></nav><h1>${escape(p.title)}</h1><p>${escape(p.description)}</p><p>${escape(p.detail)}</p><ul>${p.points.map(s=>`<li>${escape(s)}</li>`).join('')}</ul><p><a href="/contact?enquiry=REGISTRATION">Request access</a></p><noscript>Interactive product tours and enquiry forms need JavaScript. Enable it to use these features.</noscript></main>`;
 html=html.replace(/<app-root>[\s\S]*?<\/app-root>/,`<app-root>${content}</app-root>`);
 const dir=new URL(route?route+'/':'',out);await fs.mkdir(dir,{recursive:true});await fs.writeFile(new URL('index.html',dir),html);
}
const urls=Object.keys({'':true,...MARKETING_PAGES});await fs.writeFile(new URL('sitemap.xml',out),'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+(origin?urls.map(r=>`<url><loc>${origin}/${r}</loc></url>`).join(''):'')+'</urlset>');
await fs.writeFile(new URL('robots.txt',out),indexable?`User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin\nDisallow: /academy/\nDisallow: /finance\nDisallow: /login\nDisallow: /register\nSitemap: ${origin}/sitemap.xml\n`:'User-agent: *\nDisallow: /\n');
console.log(`Prerendered ${urls.length} public routes. Indexing ${indexable?'enabled':'disabled'}. No authenticated routes or commercial rates exported.`);
