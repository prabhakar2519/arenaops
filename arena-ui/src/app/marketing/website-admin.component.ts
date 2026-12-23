import {Component,OnInit,inject} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {RouterLink,ActivatedRoute} from '@angular/router';
import {ArenaFormsModule} from '../ui/standard/form-standard.module';
import {PageHeaderComponent,DrawerComponent,StatusComponent} from '../ui/shared';
import {UiFeedbackService} from '../ui/ui-feedback.service';
import {WebsiteService} from './website.service';
import {DEFAULT_WEBSITE,DEFAULT_CATALOGUE,WebsiteContent,Catalogue,Revision,Lead,LeadDetails,PricingRule} from './website.models';
import {firstValueFrom,of} from 'rxjs';
import {apiError} from '../api-error';
@Component({selector:'ao-website-admin',standalone:true,imports:[CommonModule,FormsModule,RouterLink,ArenaFormsModule,PageHeaderComponent,DrawerComponent,StatusComponent],templateUrl:'./website-admin.component.html',styleUrl:'./website-admin.component.scss'})
export class WebsiteAdminComponent implements OnInit {
 private api=inject(WebsiteService);private feedback=inject(UiFeedbackService);private route=inject(ActivatedRoute);
 private baseline='';tab='WEBSITE';content:WebsiteContent=structuredClone(DEFAULT_WEBSITE);catalogue:Catalogue=structuredClone(DEFAULT_CATALOGUE);history:Revision[]=[];selected:Revision|null=null;preview=false;busy=false;error='';message='';reason='';effectiveAt='';
 leads:Lead[]=[];page=0;totalPages=0;search='';status='';selectedLead:Lead|null=null;leadDetails:LeadDetails|null=null;leadStatus='';note='';followUp='';customerId:number|null=null;leadDraftRevision=0;
 readonly leadStates=['NEW','CONTACTED','DEMO_SCHEDULED','DEMO_COMPLETED','INTERESTED','INVITED','CONVERTED','CLOSED','LOST'];readonly fields:{key:keyof WebsiteContent;label:string;large?:boolean}[]=[{key:'productName',label:'Product name'},{key:'tagline',label:'Tagline'},{key:'company',label:'Company legal name'},{key:'description',label:'Brand description',large:true},{key:'logo',label:'Logo asset URL'},{key:'favicon',label:'Favicon asset URL'},{key:'heroTitle',label:'Hero headline',large:true},{key:'heroDescription',label:'Hero description',large:true},{key:'snookerImage',label:'Snooker image URL'},{key:'badmintonImage',label:'Badminton image URL'},{key:'academyImage',label:'Academy image URL'},{key:'businessImage',label:'Business image URL'},{key:'about',label:'Company story',large:true},{key:'mission',label:'Mission',large:true},{key:'vision',label:'Vision',large:true},{key:'email',label:'Public contact email'},{key:'phone',label:'Public contact phone'},{key:'whatsapp',label:'WhatsApp digits with country code'},{key:'banner',label:'Promotional banner'},{key:'seoTitle',label:'Default SEO title'},{key:'seoDescription',label:'Default SEO description',large:true},{key:'analyticsId',label:'Optional Google Analytics ID (G-…)'},{key:'searchConsoleVerification',label:'Search Console verification'},{key:'privacy',label:'Approved privacy policy text',large:true},{key:'terms',label:'Approved terms text',large:true}];
 ngOnInit(){this.tab=this.route.snapshot.queryParamMap.get('tab')==='LEADS'?'LEADS':this.route.snapshot.queryParamMap.get('tab')==='CATALOGUE'?'CATALOGUE':'WEBSITE';this.load();}
 async switchTab(tab:string){if(!(await firstValueFrom(this.canLeave())))return;this.tab=tab;this.selected=null;this.preview=false;this.error='';this.message='';this.load();}
 load(){this.busy=true;if(this.tab==='LEADS'){this.api.leads(this.page,this.search,this.status).subscribe({next:r=>{this.leads=r.content;this.totalPages=r.totalPages;this.busy=false;},error:e=>this.fail(e)});return;}
 this.api.history(this.tab).subscribe({next:r=>{this.history=r;this.busy=false;if(r[0])this.select(r[0]);else{this.selected=null;this.content=structuredClone(DEFAULT_WEBSITE);this.catalogue=structuredClone(DEFAULT_CATALOGUE);this.baseline=this.serialized();}},error:e=>this.fail(e)});}
 select(r:Revision){this.selected=r;this.preview=false;if(this.tab==='WEBSITE')this.content={...structuredClone(DEFAULT_WEBSITE),...JSON.parse(r.content)};else this.catalogue=JSON.parse(r.content);this.baseline=this.serialized();}
 field(key:keyof WebsiteContent){return String(this.content[key]);}setField(key:keyof WebsiteContent,value:string){(this.content as unknown as Record<string,unknown>)[key]=value;this.preview=false;}
 save(){if(this.busy)return;this.busy=true;this.error='';this.api.draft(this.tab,this.tab==='WEBSITE'?this.content:this.catalogue,this.reason).subscribe({next:r=>{this.selected=r;this.baseline=this.serialized();this.history.unshift(r);this.preview=true;this.busy=false;this.message='Validated draft saved. Review the preview before publication.';},error:e=>this.fail(e)});}
 get unchanged(){return !!this.selected&&this.selected.content===JSON.stringify(this.tab==='WEBSITE'?this.content:this.catalogue);}
 async publish(){if(!this.selected||this.busy||!this.preview||!this.unchanged||!this.reason.trim())return;const ok=await firstValueFrom(this.feedback.confirm({title:'Publish configuration?',message:'This makes the reviewed version public at the selected time. Existing customer subscription terms remain unchanged.',confirmText:'Publish'}));if(!ok)return;this.busy=true;this.api.publish(this.selected,this.reason,this.effectiveAt?new Date(this.effectiveAt).toISOString():null).subscribe({next:()=>{this.message='Publication saved.';this.load();},error:e=>this.fail(e)});}
 async restore(r:Revision){if(!this.reason.trim()||this.busy)return;const ok=await firstValueFrom(this.feedback.confirm({title:'Restore published version?',message:'A new publication will copy this revision. Existing history and customer contracts remain unchanged.',confirmText:'Restore version'}));if(!ok)return;this.busy=true;this.api.restore(r,this.reason).subscribe({next:()=>this.load(),error:e=>this.fail(e)});}
 lines(value:string){return value.split('\n').map(s=>s.trim()).filter(Boolean);}
 addRule(p:{rules:PricingRule[]}){p.rules.push({dimension:'FACILITY',included:0,value:'',amount:0});}
 get filteredLeads(){const q=this.search.toLowerCase();return this.leads.filter(l=>(!this.status||l.status===this.status)&&(!q||l.details.toLowerCase().includes(q)));}
 details(l:Lead):LeadDetails{return JSON.parse(l.details);}
 openLead(l:Lead){this.selectedLead=l;this.leadDetails=this.details(l);this.leadStatus=l.status;this.note='';this.followUp=l.followUpAt?this.toLocal(l.followUpAt):'';this.customerId=l.customerId;this.leadDraftRevision++;}
 toLocal(s:string){const d=new Date(s);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
 notes(l:Lead):{at:string;actor:string;text:string}[]{return JSON.parse(l.notes);}
 due(l:Lead){return !!l.followUpAt&&new Date(l.followUpAt)<new Date()&&!['CLOSED','LOST','CONVERTED'].includes(l.status);}
 saveLead(){if(!this.selectedLead||this.busy)return;this.busy=true;this.api.updateLead(this.selectedLead,{version:this.selectedLead.version,status:this.leadStatus,note:this.note,followUpAt:this.followUp?new Date(this.followUp).toISOString():null,customerId:this.customerId}).subscribe({next:l=>{const index=this.leads.findIndex(x=>x.id===l.id);this.leads[index]=l;this.openLead(l);this.busy=false;this.message='Lead updated.';},error:e=>this.fail(e)});}
 serialized(){return JSON.stringify(this.tab==='WEBSITE'?this.content:this.catalogue);}
 canLeave(){if(this.busy)return of(false);if(this.tab==='LEADS'||!this.baseline||this.baseline===this.serialized())return of(true);return this.feedback.confirm({title:'Discard unsaved website changes?',message:'Your saved revisions are retained. Unsaved edits will be discarded.',confirmText:'Discard changes',variant:'warning'});}
 fail(e:unknown){this.busy=false;this.error=apiError(e).description;}
}
