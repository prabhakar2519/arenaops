import {Injectable,NgZone,inject} from '@angular/core';
import {Observable,ReplaySubject,share,timer,switchMap,from,of,catchError,map,filter} from 'rxjs';
import {AuthService} from '../services/auth';
import {apiUrl} from '../services/mobile';

export type PresenceStatus='ONLINE'|'AWAY'|'OFFLINE'|'NO_LOGIN';
export interface PresenceMember {staffId:number;name:string;designation?:string;roles?:string[];username?:string;status:PresenceStatus;lastSeenAt:string|null;activeDevices:number;}
export interface TeamPresence {asOf:string;heartbeatSeconds:number;expirySeconds:number;total:number;online:number;away:number;offline:number;withoutAppAccess:number;members:PresenceMember[];note?:string;}
/** `available:false` means the presence service could not answer; consumers must show "unavailable", never "offline". */
export interface TeamPresenceState {available:boolean;data:TeamPresence|null;stale:boolean;}

const CLIENT_KEY='arenaops.presence.client';
function clientId():string {
 try{const existing=sessionStorage.getItem(CLIENT_KEY);if(existing&&/^[A-Za-z0-9-]{8,64}$/.test(existing))return existing;}catch{}
 const id=(globalThis.crypto?.randomUUID?.()||`c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,12)}`).replace(/[^A-Za-z0-9-]/g,'');
 try{sessionStorage.setItem(CLIENT_KEY,id);}catch{}return id;
}
const post=(path:string,body:unknown,keepalive=false)=>fetch(apiUrl(path),{method:'POST',credentials:'include',keepalive,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});

/** One heartbeat per browser tab / app instance (sessionStorage id), so another tab or device closing never hides this one.
 * Uses fetch rather than HttpClient: background presence must never raise the global API error banner or scroll the page. */
@Injectable({providedIn:'root'})
export class PresenceClient {
 private auth=inject(AuthService);private zone=inject(NgZone);
 readonly clientId=clientId();
 private timer:ReturnType<typeof setTimeout>|undefined;private intervalMs=45000;private failures=0;private running=false;private started=false;private user:string|null=null;private visible=true;

 start():void {
  if(this.started)return;this.started=true;
  this.auth.currentUser$.subscribe(u=>{
   const key=u?String((u as any).username||(u as any).name||'user'):null;
   if(!u||this.auth.hasRole('ADMIN')){this.user=null;this.halt();return;}
   if(key!==this.user||!this.running){this.user=key;this.running=true;this.failures=0;this.beat();}
  });
  document.addEventListener('visibilitychange',()=>{this.visible=!document.hidden;if(this.running)this.beat();});
  window.addEventListener('arenaops-app-state',(e:Event)=>{this.visible=(e as CustomEvent).detail?.isActive!==false;if(this.running)this.beat();});
  window.addEventListener('online',()=>{if(this.running)this.beat();});
  // Page close, reload or app kill: end this device only. If the signal is lost, server-side expiry takes over.
  window.addEventListener('pagehide',()=>{if(this.running){this.offline();clearTimeout(this.timer);}});
  window.addEventListener('pageshow',e=>{if((e as PageTransitionEvent).persisted&&this.running)this.beat();});
  window.addEventListener('arenaops-signing-out',()=>{this.offline();this.halt();});
 }
 private halt(){this.running=false;clearTimeout(this.timer);}
 private schedule(ms:number){clearTimeout(this.timer);this.zone.runOutsideAngular(()=>{this.timer=setTimeout(()=>this.beat(),ms);});}
 private beat(){
  if(!this.running)return;clearTimeout(this.timer);
  post('/api/academy/presence/heartbeat',{clientId:this.clientId,visible:this.visible}).then(async r=>{
   if(r.status===401||r.status===403){this.halt();return;} // not a workspace member, signed out or access restricted
   if(!r.ok)throw new Error(String(r.status));
   const body=await r.json().catch(()=>({}));const seconds=Number(body?.heartbeatSeconds);
   if(Number.isFinite(seconds)&&seconds>=15&&seconds<=600)this.intervalMs=seconds*1000;this.failures=0;this.schedule(this.intervalMs);
  }).catch(()=>{if(this.running)this.schedule(Math.min(300000,this.intervalMs*2**this.failures++));});
 }
 offline():void {post('/api/academy/presence/offline',{clientId:this.clientId},true).catch(()=>undefined);}
}

/** Shared team presence for owners/managers: one request per refresh for the whole roster, shared by every visible
 * consumer (no per-row polling) and stopped when no component is subscribed. */
@Injectable({providedIn:'root'})
export class TeamPresenceApi {
 private last:TeamPresence|null=null;
 readonly refreshMs=30000;
 readonly team$:Observable<TeamPresenceState>=timer(0,this.refreshMs).pipe(
  filter(()=>typeof document==='undefined'||!document.hidden||this.last===null),
  switchMap(()=>from(fetch(apiUrl('/api/academy/presence'),{credentials:'include',cache:'no-store'}).then(async r=>{if(!r.ok)throw new Error(String(r.status));return await r.json() as TeamPresence;})).pipe(
   map(data=>{this.last=data;return {available:true,data,stale:false} as TeamPresenceState;}),
   catchError(()=>of({available:false,data:this.last,stale:this.last!==null} as TeamPresenceState)))),
  share({connector:()=>new ReplaySubject<TeamPresenceState>(1),resetOnRefCountZero:true}));
}

export function presenceLabel(status:PresenceStatus|null|undefined):string {return status==='ONLINE'?'Online':status==='AWAY'?'Away':status==='OFFLINE'?'Offline':status==='NO_LOGIN'?'No app access':'Unknown';}
export function lastSeenText(value:string|null|undefined,now=Date.now()):string {
 if(!value)return 'Not seen yet';const t=Date.parse(value);if(!Number.isFinite(t))return 'Not seen yet';const minutes=Math.max(0,Math.round((now-t)/60000));
 if(minutes<1)return 'Seen just now';if(minutes<60)return `Last seen ${minutes} min ago`;const hours=Math.round(minutes/60);if(hours<24)return `Last seen ${hours} h ago`;
 return 'Last seen '+new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}).format(t);
}
