package com.arena.core.presence;
import com.arena.core.exception.*;import com.arena.core.training.*;import com.arena.core.repository.AppUserRepository;
import java.time.*;import java.util.*;import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Value;import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.oauth2.jwt.Jwt;import org.springframework.stereotype.Service;
/**
 * Centralized team presence shared by every sport and business type. Identity and tenant come only from the
 * authenticated actor; the client supplies an opaque per-tab/per-device id so one device closing never hides another.
 * Live device sessions are held in memory (one core instance today); APP_USER.LAST_SEEN_AT is written at most once per
 * persist interval and keeps a user online across instances/restarts until it expires. Presence is a connectivity signal,
 * never attendance, productivity or payroll evidence.
 */
@Service
public class PresenceService {
 record Client(Long academyId,Instant seenAt,boolean visible){}
 static final int MAX_DEVICES=10;
 private final AcademyAuthorization auth;private final AcademyStaffRepository staff;private final AppUserRepository users;private final PresenceStore store;
 private final Duration heartbeat,expiry,persistEvery;private Clock clock=Clock.systemDefaultZone();
 private final Map<Long,Map<String,Client>> devices=new ConcurrentHashMap<>();private final Map<Long,Instant> persisted=new ConcurrentHashMap<>();
 public PresenceService(AcademyAuthorization auth,AcademyStaffRepository staff,AppUserRepository users,PresenceStore store,
   @Value("${arena.presence.heartbeat-seconds:45}") long heartbeatSeconds,@Value("${arena.presence.expiry-seconds:150}") long expirySeconds,@Value("${arena.presence.persist-seconds:60}") long persistSeconds){
  if(expirySeconds<=heartbeatSeconds)throw new IllegalStateException("arena.presence.expiry-seconds must exceed the heartbeat interval");
  this.auth=auth;this.staff=staff;this.users=users;this.store=store;this.heartbeat=Duration.ofSeconds(heartbeatSeconds);this.expiry=Duration.ofSeconds(expirySeconds);this.persistEvery=Duration.ofSeconds(persistSeconds);
 }
 void clock(Clock clock){this.clock=clock;}
 private static String client(String id){if(id==null||!id.matches("[A-Za-z0-9-]{8,64}"))throw new ArenaOpsException(ErrorCode.INVALID_REQUEST);return id;}
 private void prune(Map<String,Client> clients,Instant now){clients.values().removeIf(c->!c.seenAt().plus(expiry).isAfter(now));}
 private LocalDateTime local(Instant i){return LocalDateTime.ofInstant(i,clock.getZone());}
 public Map<String,Object> heartbeat(Jwt jwt,String clientId,boolean visible){
  var a=auth.actor(jwt);String id=client(clientId);var now=clock.instant();Long user=a.user().getId();
  while(true){var clients=devices.computeIfAbsent(user,k->new ConcurrentHashMap<>());
   synchronized(clients){if(devices.get(user)!=clients)continue; // removed concurrently by offline/sweep: retry on the live map
    prune(clients,now);if(!clients.containsKey(id)&&clients.size()>=MAX_DEVICES)clients.entrySet().stream().min(Comparator.comparing(e->e.getValue().seenAt())).ifPresent(e->clients.remove(e.getKey()));clients.put(id,new Client(a.academyId(),now,visible));break;}}
  var last=persisted.get(user);if(last==null||!last.plus(persistEvery).isAfter(now)){persisted.put(user,now);store.touch(user,local(now));}
  return Map.of("heartbeatSeconds",heartbeat.toSeconds(),"expirySeconds",expiry.toSeconds());
 }
 /** Explicit sign-out or page close for one device. The user stays online while another device remains valid. */
 public Map<String,Object> offline(Jwt jwt,String clientId){
  var a=auth.actor(jwt);String id=client(clientId);var now=clock.instant();Long user=a.user().getId();int remaining=0;
  var clients=devices.get(user);if(clients!=null)synchronized(clients){clients.remove(id);prune(clients,now);remaining=clients.size();if(remaining==0)devices.remove(user,clients);}
  if(remaining==0){persisted.remove(user);store.signedOff(user,local(now));}
  return Map.of("activeDevices",remaining);
 }
 /** Current team presence for owners and managers of the caller's academy only. */
 public Map<String,Object> team(Jwt jwt){
  // Owners/managers see full presence; operational floor users see who is online and their role, but not last-seen or devices.
  var a=auth.actor(jwt);boolean full=a.manager();if(!full&&!(a.can("SESSION_START")||a.can("SESSION_STOP")||a.can("CUSTOMER_CHECKIN")))throw new com.arena.core.exception.ArenaOpsException(com.arena.core.exception.ErrorCode.ACCESS_DENIED);
  var now=clock.instant();var members=staff.findByAcademyIdOrderByName(a.academyId()).stream().filter(AcademyStaff::isActive).filter(m->Objects.equals(m.getAcademyId(),a.academyId())).toList();
  var userIds=members.stream().map(AcademyStaff::getAppUserId).filter(Objects::nonNull).toList();
  var accounts=new HashMap<Long,com.arena.core.entity.AppUserEntity>();for(var u:users.findAllById(userIds))if(Objects.equals(u.getCustomerId(),a.academyId())&&Boolean.TRUE.equals(u.getIsActive()))accounts.put(u.getId(),u);
  var seen=store.load(a.academyId(),accounts.keySet());var rows=new ArrayList<Map<String,Object>>();int online=0,away=0,offline=0,noLogin=0;
  for(var m:members){var row=new LinkedHashMap<String,Object>();row.put("staffId",m.getId());row.put("name",m.getName());row.put("designation",m.getDesignation());row.put("roles",new TreeSet<>(m.getApplicationRoles()));
   var account=m.getAppUserId()==null?null:accounts.get(m.getAppUserId());
   if(account==null||!"ACTIVE".equals(m.getLoginState())){row.put("status","NO_LOGIN");row.put("lastSeenAt",null);row.put("activeDevices",0);noLogin++;rows.add(row);continue;}
   row.put("username",account.getUsername());
   var clients=devices.get(account.getId());var known=(clients==null?List.<Client>of():List.copyOf(clients.values())).stream().filter(c->Objects.equals(c.academyId(),a.academyId())).toList();var live=known.stream().filter(c->c.seenAt().plus(expiry).isAfter(now)).toList();
   var stored=seen.get(account.getId());Instant lastSeen=known.stream().map(Client::seenAt).max(Comparator.naturalOrder()).orElse(null);
   if(stored!=null&&stored.lastSeenAt()!=null){var durable=stored.lastSeenAt().atZone(clock.getZone()).toInstant();if(lastSeen==null||durable.isAfter(lastSeen))lastSeen=durable;}
   String status;
   if(!live.isEmpty())status=live.stream().anyMatch(Client::visible)?"ONLINE":"AWAY";
   else if(stored!=null&&stored.lastSeenAt()!=null&&stored.lastSeenAt().atZone(clock.getZone()).toInstant().plus(expiry).isAfter(now)&&(stored.loggedOutAt()==null||stored.loggedOutAt().isBefore(stored.lastSeenAt())))status="ONLINE"; // another instance or a restart: durable evidence until expiry
   else status="OFFLINE";
   switch(status){case "ONLINE"->online++;case "AWAY"->away++;default->offline++;}
   row.put("status",status);row.put("lastSeenAt",lastSeen==null?null:lastSeen.atZone(clock.getZone()).toOffsetDateTime());row.put("activeDevices",live.size());rows.add(row);}
  if(!full)rows.forEach(r->{r.remove("lastSeenAt");r.remove("activeDevices");r.remove("username");});
  var result=new LinkedHashMap<String,Object>();result.put("asOf",now.atZone(clock.getZone()).toOffsetDateTime());result.put("heartbeatSeconds",heartbeat.toSeconds());result.put("expirySeconds",expiry.toSeconds());
  result.put("total",online+away+offline);result.put("online",online);result.put("away",away);result.put("offline",offline);result.put("withoutAppAccess",noLogin);result.put("members",rows);
  result.put("note","Current app connectivity only. Online presence is not physical attendance, productivity or payroll evidence.");return result;
 }
 /** Bounds memory for devices that vanished without a page-close signal. */
 @Scheduled(fixedDelayString="${arena.presence.sweep-milliseconds:60000}") public void sweep(){var now=clock.instant();devices.forEach((user,clients)->{synchronized(clients){prune(clients,now);if(clients.isEmpty())devices.remove(user,clients);}});persisted.entrySet().removeIf(e->!e.getValue().plus(expiry.plus(persistEvery)).isAfter(now));}
}
