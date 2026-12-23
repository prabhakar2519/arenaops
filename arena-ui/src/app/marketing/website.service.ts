import {Injectable,inject,signal} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {DEFAULT_WEBSITE,WebsiteContent,Catalogue,Quote,LeadDetails,Revision,Lead} from './website.models';
import {catchError,of,tap} from 'rxjs';
@Injectable({providedIn:'root'})
export class WebsiteService {
 private http=inject(HttpClient);readonly content=signal<WebsiteContent>(DEFAULT_WEBSITE);readonly unavailable=signal(false);productionOrigin='';
 load(){return this.http.get<{content:Partial<WebsiteContent>;productionOrigin:string}>('/api/public/website').pipe(tap(r=>{this.content.set({...DEFAULT_WEBSITE,...r.content});this.productionOrigin=r.productionOrigin||'';this.unavailable.set(false);}),catchError(()=>{this.unavailable.set(true);return of(null);}));}
 catalogue(){return this.http.get<Catalogue>('/api/public/website/catalogue');}
 quote(body:{plan:string;period:string;businessModel:string;sports:number;facilities:number}){return this.http.post<Quote>('/api/public/website/quote',body);}
 submit(body:LeadDetails){return this.http.post<{received:boolean}>('/api/public/website/leads',body);}
 history(kind:string){return this.http.get<Revision[]>('/api/admin/website/revisions/'+kind);}
 draft(kind:string,content:unknown,reason:string){return this.http.post<Revision>('/api/admin/website/revisions/'+kind,{content,reason});}
 publish(r:Revision,reason:string,effectiveAt:string|null){return this.http.post<Revision>(`/api/admin/website/revisions/${r.id}/publish`,{version:r.version,reason,effectiveAt});}
 restore(r:Revision,reason:string){return this.http.post<Revision>(`/api/admin/website/revisions/${r.id}/restore`,{reason});}
 leads(page:number,search='',status=''){return this.http.get<{content:Lead[];totalPages:number}>('/api/admin/website/leads',{params:{page,search,status}});}
 updateLead(l:Lead,body:unknown){return this.http.patch<Lead>('/api/admin/website/leads/'+l.id,body);}
}
