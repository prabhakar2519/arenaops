interface TimedFacilitySession {id:number;status:string;catalogueCode?:string|null;sport?:string;plannedEndAt?:string|null;pausedAt?:string|null;}
/** Compare academy-local timestamps, preserving second precision at the five-minute boundary. */
export function overdueBadminton<T extends TimedFacilitySession>(sessions:readonly T[],cutoff:string):T[]{
 return sessions.filter(s=>s.status==='STARTED'&&!s.pausedAt&&(s.catalogueCode==='BADMINTON'||s.sport?.toUpperCase()==='BADMINTON')&&!!s.plannedEndAt&&(s.plannedEndAt.length>=19?s.plannedEndAt.slice(0,19):s.plannedEndAt.slice(0,16)+':00')<=cutoff.slice(0,19));
}
export function academyTimestamp(time:number,timezone:string):string{return new Intl.DateTimeFormat('sv-SE',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(time).replace(' ','T');}
