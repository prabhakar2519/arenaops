import {PRODUCT_BRAND} from '../branding/product-brand';
import {ProductLogoComponent} from '../branding/product-logo.component';
import {Component,OnInit,OnDestroy,inject} from '@angular/core';
import {WorkspaceAccessService} from '../navigation/workspace-access.service';
import {CommonModule,DOCUMENT} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute,Router,RouterLink,RouterLinkActive} from '@angular/router';
import {Meta,Title} from '@angular/platform-browser';
import {ArenaFormsModule} from '../ui/standard/form-standard.module';
import {NavigationIconComponent} from '../ui/navigation-icon.component';
import {MarketingDemoComponent} from './marketing-demo.component';
import {WebsiteService} from './website.service';
import {DEFAULT_CATALOGUE,LeadDetails,CataloguePlan,Quote} from './website.models';
import {CAPABILITIES,MARKETING_PAGES,MarketingPage,ROADMAP} from './marketing-content';
import {AuthService} from '../services/auth';
import {ThemeService} from '../services/theme';
import {CommandCentreApi} from '../command-centre/command-centre.service';
import {Subscription} from 'rxjs';
import {apiError} from '../api-error';
@Component({selector:'ao-marketing',standalone:true,imports:[CommonModule,FormsModule,RouterLink,RouterLinkActive,ArenaFormsModule,NavigationIconComponent,MarketingDemoComponent,ProductLogoComponent],templateUrl:'./marketing.component.html',styleUrl:'./marketing.component.scss'})
export class MarketingComponent implements OnInit,OnDestroy {
 readonly brand=PRODUCT_BRAND;readonly site=inject(WebsiteService);readonly theme=inject(ThemeService);private auth=inject(AuthService);private command=inject(CommandCentreApi);private workspaceAccess=inject(WorkspaceAccessService);private route=inject(ActivatedRoute);private router=inject(Router);private title=inject(Title);private meta=inject(Meta);private doc=inject(DOCUMENT);
 private subs=new Subscription();private timer?:ReturnType<typeof setInterval>;readonly capabilities=CAPABILITIES;readonly pages=MARKETING_PAGES;readonly roadmap=ROADMAP;
 pageKey='';page:MarketingPage|undefined;menu=false;capability=0;solution=0;scene=0;paused=false;demoTab='Dashboard';demoLoaded=false;readonly sceneNames=['Snooker & billiards','Badminton','Training academy','Business performance'];
 readonly solutions=[{name:'Recreational clubs',title:'From the first booking to the final bill.',description:'Keep facilities, live sessions, walk-ins and collections connected. Your front desk sees what matters, when it matters.',points:['Live facility status','Reservations and walk-ins','Session billing and customer history'],route:'/solutions/recreational-clubs'}, {name:'Training academies',title:'A stronger foundation for every training day.',description:'Bring students, coaches, batches and membership eligibility together in one organized workspace.',points:['Student registration and profiles','Batches, coaches and attendance','Training memberships and fee collections'],route:'/solutions/academies'}, {name:'Multi-sport centres',title:'One business. A connected operating view.',description:'Coordinate recreational and training operations across configured sports, facilities and teams.',points:['Shared facilities and schedules','Unified customer records','Centralized finance and permissions'],route:'/solutions/multi-sport'}];
 cataloguePublished=false;private quoteSequence=0;plans:CataloguePlan[]=[];catalogueNotice=DEFAULT_CATALOGUE.notice;catalogueError=false;quoteError='';quoteBusy=false;quotes:Record<string,Quote>={};period='MONTHLY';businessModel='RECREATIONAL';sports=1;facilities=1;
 lead:LeadDetails={name:'',business:'',email:'',phone:'',location:'',businessModel:'RECREATIONAL',sports:'',facilities:null,enquiry:'GENERAL',message:'',source:'website',campaign:'',consent:false,website:''};leadBusy=false;leadSent=false;leadError='';consentChoice='';analyticsReady=false;
 get c(){return this.site.content();}get home(){return !this.pageKey;}get showShowcase(){return this.home||this.pageKey==='features'||!!this.page?.demo;}get showPricing(){return this.home||this.pageKey==='pricing';}
 get sceneImage(){return [this.c.snookerImage,this.c.badmintonImage,this.c.academyImage,this.c.businessImage][this.scene]||this.c.heroImage;}
 ngOnInit(){
  this.subs.add(this.route.data.subscribe(data=>{this.pageKey=data['marketingPage']||'';this.page=this.pages[this.pageKey];this.menu=false;this.demoTab=this.page?.demo||'Dashboard';this.lead.enquiry=this.route.snapshot.queryParamMap.get('enquiry')||'GENERAL';if(!['GENERAL','DEMO','REGISTRATION','SALES','PRO'].includes(this.lead.enquiry))this.lead.enquiry='GENERAL';this.seo();}));
  if(this.home&&this.auth.isAuthenticated()&&this.route.snapshot.queryParamMap.get('public')!=='true'){if(this.auth.hasRole('ADMIN')){void this.router.navigateByUrl('/admin',{replaceUrl:true});return;}this.subs.add(this.workspaceAccess.landing().subscribe({next:path=>void this.router.navigateByUrl(path,{replaceUrl:true}),error:()=>void this.router.navigateByUrl('/academy/actions',{replaceUrl:true})}));return;}
  this.subs.add(this.site.load().subscribe(()=>this.seo()));this.loadCatalogue();
  if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)this.timer=setInterval(()=>{if(!this.paused&&!this.doc.hidden)this.scene=(this.scene+1)%4;},7000);
  const query=this.route.snapshot.queryParamMap;this.lead.source=(query.get('utm_source')||'website').slice(0,100);this.lead.campaign=['utm_campaign','utm_medium','utm_content'].map(k=>query.get(k)).filter(Boolean).join(' / ').slice(0,300);
  try{this.consentChoice=localStorage.getItem('arena.website.analytics')||'';}catch{}this.track('website_visit');
 }
 loadCatalogue(){this.subs.add(this.site.catalogue().subscribe({next:r=>{this.cataloguePublished=!!r.plans?.length;this.plans=r.plans?.length?r.plans:DEFAULT_CATALOGUE.plans;this.catalogueNotice=r.notice||DEFAULT_CATALOGUE.notice;this.catalogueError=false;if(r.plans?.length)this.refreshQuotes();},error:()=>{this.plans=DEFAULT_CATALOGUE.plans;this.catalogueError=true;}}));}
 refreshQuotes(){this.quotes={};this.quoteError='';if(this.catalogueError||!this.cataloguePublished)return;const p=this.plans.find(p=>p.id==='STANDARD');if(!p)return;this.quoteBusy=true;const sequence=++this.quoteSequence;this.subs.add(this.site.quote({plan:p.id,period:this.period,businessModel:this.businessModel,sports:Number(this.sports)||1,facilities:Number(this.facilities)||0}).subscribe({next:q=>{if(sequence!==this.quoteSequence)return;this.quotes[p.id]=q;this.quoteBusy=false;},error:()=>{if(sequence!==this.quoteSequence)return;this.quoteError='Current pricing could not be calculated. Contact sales to confirm your terms.';this.quoteBusy=false;}}));this.track('pricing_interaction');}
 setScene(i:number){this.scene=i;this.paused=true;}
 submit(){if(this.leadBusy)return;this.leadError='';this.leadBusy=true;this.subs.add(this.site.submit(this.lead).subscribe({next:()=>{this.leadBusy=false;this.leadSent=true;this.track(this.lead.enquiry==='PRO'?'pro_interest':'enquiry_submitted');},error:e=>{this.leadBusy=false;this.leadError=apiError(e).description||'Your request could not be sent. Please try again.';}}));}
 consent(value:string){this.consentChoice=value;try{localStorage.setItem('arena.website.analytics',value);}catch{}if(value==='accepted')this.track('website_visit');}
 track(name:string){const id=this.c.analyticsId;if(this.consentChoice!=='accepted'||!/^G-[A-Z0-9]+$/.test(id))return;const w=window as unknown as {dataLayer:unknown[];gtag?:(...args:unknown[])=>void};if(!this.analyticsReady){this.analyticsReady=true;w.dataLayer=w.dataLayer||[];w.gtag=(...args:unknown[])=>w.dataLayer.push(args);w.gtag('js',new Date());w.gtag('config',id,{send_page_view:false});const script=this.doc.createElement('script');script.src='https://www.googletagmanager.com/gtag/js?id='+id;script.async=true;this.doc.head.appendChild(script);}w.gtag?.('event',name,{page_path:this.pageKey?'/'+this.pageKey:'/',send_to:id});}
 seo(){const t=(this.page?.title||this.c.seoTitle)+' | '+this.c.productName;this.title.setTitle(t);const description=this.page?.description||this.c.seoDescription;this.meta.updateTag({name:'description',content:description});this.meta.updateTag({property:'og:title',content:t});this.meta.updateTag({property:'og:description',content:description});this.meta.updateTag({property:'og:type',content:'website'});
  const origin=this.site.productionOrigin;const published=!!origin&&origin===location.origin&&!/localhost|127\.0\.0\.1|192\.168\./.test(location.hostname);this.meta.updateTag({name:'robots',content:published?'index,follow':'noindex,nofollow'});
  let canonical=this.doc.querySelector<HTMLLinkElement>('link[rel=canonical]');if(!canonical){canonical=this.doc.createElement('link');canonical.rel='canonical';this.doc.head.appendChild(canonical);}canonical.href=(origin||location.origin)+(this.home?'/':'/'+this.pageKey);this.meta.updateTag({property:'og:url',content:canonical.href});this.meta.updateTag({property:'og:image',content:new URL(this.c.heroImage,origin||location.origin).href});
  const favicon=this.doc.querySelector<HTMLLinkElement>('link[rel=icon]');if(favicon)favicon.href=this.brand.favicon;this.meta.updateTag({name:'google-site-verification',content:this.c.searchConsoleVerification||''});
  let schema=this.doc.getElementById('website-schema');if(!schema){schema=this.doc.createElement('script');schema.id='website-schema';schema.setAttribute('type','application/ld+json');this.doc.head.appendChild(schema);}schema.textContent=JSON.stringify({'@context':'https://schema.org','@type':'SoftwareApplication',name:this.c.productName,applicationCategory:'BusinessApplication',operatingSystem:'Web, Android',description:this.c.description,publisher:{'@type':'Organization',name:this.c.company}});
 }
 ngOnDestroy(){this.subs.unsubscribe();clearInterval(this.timer);}
}
