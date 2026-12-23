// Central, dependency-free navigation model shared by the desktop sidebar, the mobile
// "More" drawer and the mobile bottom bar. Visibility mirrors the existing route guards;
// it is presentation only. Route guards and backend authorization remain authoritative.

export interface NavigationContext {
 /** Exact Keycloak/application roles held by the signed-in user. */
 owner:boolean; manager:boolean; staff:boolean; coach:boolean;
 /** Command-centre context could not be read because customer access is blocked. */
 restricted:boolean;
 /** At least one active sport runs recreational sessions (unknown sport flags count as enabled). */
 recreation:boolean;
 /** Backend reports an active training sport. */
 training:boolean;
 /** Academy (training operations) entitlement from /api/academy/context. */
 academyEligible:boolean;
 /** Business Overview widgets granted by owner/role policy. */
 businessOverview:boolean;
 /** Session financial authority (canViewFinancials). */
 financials:boolean;
 /** Business profile read permission. */
 viewProfile:boolean;
 /** Granular coaching permissions (FACILITY_OPERATIONS, MANAGE_BOOKINGS, SCAN_ATTENDANCE...). */
 coachPermissions:readonly string[];
 /** Effective server floor permissions (SESSION_START, MANAGE_BOOKINGS, CUSTOMER_CHECKIN, CUSTOMER_SEARCH...). */
 floorPermissions?:readonly string[];
}

/** Floor permissions that make Live Floor useful; any one of them shows the workspace. */
export const COACH_FLOOR_PERMISSIONS:readonly string[]=['SESSION_START','SESSION_STOP','SESSION_PAUSE','CUSTOMER_CHECKIN','VIEW_BILLS','COLLECT_PAYMENTS','VIEW_UNSETTLED'];
export const LIVE_FLOOR_PERMISSIONS:readonly string[]=['SESSION_START','SESSION_STOP','SESSION_PAUSE','FACILITY_TRANSFER','CUSTOMER_CHECKIN','VIEW_BILLS','COLLECT_PAYMENTS','VIEW_UNSETTLED'];

export interface NavigationItem {id:string;label:string;icon:string;path:string;queryParams?:Record<string,string>;mobileLabel?:string;}
export interface NavigationGroup {id:string;label:string;icon:string;items:NavigationItem[];single:boolean;}

/** Destinations whose navigation ownership is fixed but whose screens are not implemented yet. */
export const PENDING_DESTINATIONS:readonly {group:string;label:string;reason:string}[]=[
 {group:'setup',label:'Business Settings',reason:'No business-wide settings workspace exists; policies live in Smart Attendance, Bookings and Sports configuration.'},
 {group:'help',label:'Help & Support',reason:'No in-app Customer Success Centre or support workflow exists yet.'}
];

export interface NavigationProfile {
 manageStaff:boolean; manage:boolean; coachWorkspace:boolean; floor:boolean; bookings:boolean; attendance:boolean; trainingOnly:boolean;
 /** Operational staff (not owner/manager, not the coach workspace). */
 operationalStaff:boolean;
 /** Floor permission check: owners/managers always; others by effective server permissions. */
 can:(permission:string)=>boolean;
}

export function navigationProfile(c:NavigationContext):NavigationProfile {
 const manageStaff=c.owner||c.manager;
 const has=(p:string)=>c.coachPermissions.includes(p);
 // Operational staff with reception QR scanning stay in the staff workspace; only coaches use the coaching workspace.
 const coachWorkspace=!manageStaff&&(c.coach||!c.staff&&has('SCAN_ATTENDANCE'));
 const floor=c.floorPermissions||[];
 // Coaches granted facility operations hold the backend coach floor subset (AcademyAuthorization.COACH_FLOOR_PERMISSIONS).
 const can=(p:string)=>manageStaff||floor.includes(p)||has('FACILITY_OPERATIONS')&&COACH_FLOOR_PERMISSIONS.includes(p);
 return {
  manageStaff,
  manage:c.academyEligible&&manageStaff,
  coachWorkspace,
  floor:manageStaff||has('FACILITY_OPERATIONS')||LIVE_FLOOR_PERMISSIONS.some(can),
  bookings:manageStaff||can('MANAGE_BOOKINGS')||has('MANAGE_BOOKINGS'),
  attendance:c.academyEligible&&(manageStaff||c.coach||has('SCAN_ATTENDANCE')),
  trainingOnly:c.training&&!c.recreation,
  operationalStaff:!manageStaff&&!coachWorkspace&&c.staff,
  can
 };
}

const item=(id:string,label:string,icon:string,path:string,queryParams?:Record<string,string>,mobileLabel?:string):NavigationItem=>({id,label,icon,path,...(queryParams?{queryParams}:{}),...(mobileLabel?{mobileLabel}:{})});

/** Complete authorized navigation tree for the current business and user. Empty groups are removed. */
export function buildNavigation(c:NavigationContext):NavigationGroup[] {
 const p=navigationProfile(c);
 const groups:NavigationGroup[]=[];
 const add=(id:string,label:string,icon:string,items:(NavigationItem|false|null|undefined)[],single=false)=>{const visible=items.filter((i):i is NavigationItem=>!!i);if(visible.length)groups.push({id,label,icon,items:visible,single});};
 if(c.restricted){
  // Blocked accounts keep the owner's renewal path and nothing that depends on operational access.
  add('billing','Subscription & Billing','wallet',[c.owner&&item('billing','Subscription & Billing','wallet','/billing',undefined,'Billing')],true);
  return groups;
 }
 const recreation=c.recreation, training=c.training;
 add('dashboard','Dashboard','reports',[
  p.coachWorkspace?item('overview','Coaching Overview','home','/academy/coaching',undefined,'Home'):c.businessOverview&&item('overview','Business Overview','home','/academy/overview',undefined,'Home'),
  recreation&&p.floor&&item('live-floor','Live Floor','floor','/academy/dashboard'),
  training&&(p.manage||p.coachWorkspace)&&item('training-dashboard','Training Dashboard','reports','/academy/training',undefined,'Training'),
  ((recreation&&p.floor)||(training&&(p.manage||p.coachWorkspace)))&&item('action-centre','Action Centre','activity','/academy/actions',undefined,'Actions'),
  c.financials&&item('reports','Reports & Analytics','reports','/academy/reports',undefined,'Reports')
 ]);
 add('operations','Operations','bookings',[
  recreation&&p.floor&&item('session-history','Session History','history','/academy/history',undefined,'History'),
  recreation&&p.bookings&&item('bookings','Bookings & Reservations','bookings','/academy/bookings',undefined,'Bookings'),
  recreation&&p.floor&&p.can('CUSTOMER_CHECKIN')&&item('check-ins','Check-ins','attendance','/academy/dashboard',{view:'CHECKINS'},'Check-in'),
  p.coachWorkspace&&item('coach-schedule','My Schedule','bookings','/academy/coaching',{view:'schedule'},'Schedule'),
  p.coachWorkspace&&item('coach-batches','My Batches','activity','/academy/coaching',{view:'batches'},'Batches'),
  training&&p.manage&&item('batches','Training & Batches','activity','/academy/batches',undefined,'Batches'),
  p.attendance&&(training||p.coachWorkspace)&&item('attendance','Attendance','attendance','/academy/attendance'),
  p.coachWorkspace&&item('coach-history','Training History','history','/academy/coaching',{view:'history'},'History')
 ]);
 const studentsItem=p.coachWorkspace?item('coach-students','My Students','people','/academy/coaching',{view:'students'},'Students'):training&&p.manage&&item('students','Students','people','/academy/students');
 const membershipsItem=training&&p.manage?item('memberships','Memberships','wallet','/academy/memberships'):recreation&&(p.manageStaff&&p.bookings&&(c.owner||c.financials)||p.operationalStaff&&p.can('MEMBERSHIP_VERIFY'))&&item('memberships','Memberships','wallet','/academy/bookings',{tab:'MEMBERSHIPS'});
 add('people',p.trainingOnly?'Students & Memberships':'Customers & Memberships','people',[
  recreation&&(p.manageStaff||p.operationalStaff&&p.can('CUSTOMER_SEARCH'))&&item('customers','Customers','people','/academy/customers'),
  studentsItem,
  membershipsItem
 ]);
 add('setup','Setup & Management','settings',[
  p.manageStaff&&c.viewProfile&&item('business-profile','Business Profile','home','/business-profile'),
  p.manageStaff&&item('sports','Sports & Activities','activity','/academy/sports'),
  p.manageStaff&&item('facilities','Facilities & Resources','floor','/academy/facilities'),
  p.manageStaff&&item('staff','Staff & Coaches','people','/academy/staff')
  // Business Settings: see PENDING_DESTINATIONS.
 ]);
 add('finance','Finance Centre','revenue',[c.financials&&item('finance','Finance Centre','revenue','/finance',undefined,'Finance')],true);
 add('billing','Subscription & Billing','wallet',[c.owner&&item('billing','Subscription & Billing','wallet','/billing',undefined,'Billing')],true);
 // Help & Support: see PENDING_DESTINATIONS.
 return groups;
}

export const MAX_MOBILE_PRIMARY=4; // plus "More" = five bottom destinations.
/** Operational staff use the agreed Live Floor · Bookings · Action Centre · More bar. */
export const STAFF_MOBILE_PRIMARY=3;

/** Ordered bottom-bar preference per default experience; unavailable entries are skipped and backfilled. */
export function mobilePreference(c:NavigationContext):string[] {
 const p=navigationProfile(c);
 if(p.coachWorkspace)return ['overview','coach-batches','attendance','coach-students','live-floor','bookings'];
 if(p.operationalStaff)return ['live-floor','bookings','action-centre','check-ins','session-history','customers','memberships'];
 if(!p.manageStaff)return ['overview','live-floor','bookings','check-ins','attendance','session-history'];
 if(p.trainingOnly)return ['overview','training-dashboard','students','finance','attendance','batches','memberships'];
 return ['overview','live-floor','bookings','finance','training-dashboard','students','attendance','check-ins','reports','session-history'];
}

export function mobilePrimary(c:NavigationContext,groups=buildNavigation(c)):NavigationItem[] {
 const all=new Map(groups.flatMap(g=>g.items).map(i=>[i.id,i] as const));
 const out:NavigationItem[]=[];
 const limit=navigationProfile(c).operationalStaff?STAFF_MOBILE_PRIMARY:MAX_MOBILE_PRIMARY;
 for(const id of mobilePreference(c)){const i=all.get(id);if(i&&!out.includes(i))out.push(i);if(out.length===limit)break;}
 return out;
}

/** Selects the single best-matching item for a URL: path must match, every item query parameter must be present. */
export function activeItemId(groups:NavigationGroup[],url:string):string|null {
 const [rawPath,rawQuery='']=url.split('#')[0].split('?');
 const path=rawPath.replace(/\/+$/,'')||'/';
 const query=new URLSearchParams(rawQuery);
 let best:{id:string;score:number}|null=null;
 for(const i of groups.flatMap(g=>g.items)){
  if(path!==i.path&&!path.startsWith(i.path+'/'))continue;
  const params=Object.entries(i.queryParams||{});
  if(!params.every(([k,v])=>query.get(k)===v))continue;
  // Coaching overview owns the bare coaching URL only.
  if(i.id==='overview'&&i.path==='/academy/coaching'&&query.get('view')&&query.get('view')!=='overview')continue;
  const score=params.length*10+(path===i.path?1:0);
  if(!best||score>best.score)best={id:i.id,score};
 }
 return best?.id??null;
}

/** Preferred home for the signed-in user, falling back to the first authorized destination. */
export function homePath(c:NavigationContext,preferred:string|null|undefined,groups=buildNavigation(c)):string|null {
 const items=groups.flatMap(g=>g.items);
 if(preferred&&items.some(i=>!i.queryParams&&(preferred===i.path||preferred.startsWith(i.path+'/'))))return preferred;
 const overview=items.find(i=>i.id==='overview');if(overview)return overview.path;
 for(const id of ['live-floor','training-dashboard','attendance','bookings','action-centre','session-history','customers','students','finance','billing']){const i=items.find(x=>x.id===id);if(i)return i.path;}
 return items[0]?.path??null;
}
