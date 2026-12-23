package com.arena.core.presence;
import com.arena.core.entity.AppUserEntity;import com.arena.core.exception.ArenaOpsException;import com.arena.core.repository.AppUserRepository;import com.arena.core.training.*;
import java.time.*;import java.util.*;
import org.junit.jupiter.api.*;import static org.junit.jupiter.api.Assertions.*;import static org.mockito.ArgumentMatchers.*;import static org.mockito.Mockito.*;
import org.springframework.security.oauth2.jwt.Jwt;
class PresenceServiceTest {
 final Jwt ravi=mock(Jwt.class),owner=mock(Jwt.class),other=mock(Jwt.class);
 AcademyAuthorization auth=mock(AcademyAuthorization.class);AcademyStaffRepository staff=mock(AcademyStaffRepository.class);AppUserRepository users=mock(AppUserRepository.class);PresenceStore store=mock(PresenceStore.class);
 PresenceService service;Instant now=Instant.parse("2026-12-16T05:00:00Z");
 static AppUserEntity user(long id,long academy,String name){var u=new AppUserEntity();u.setId(id);u.setCustomerId(academy);u.setUsername(name);u.setIsActive(true);return u;}
 static AcademyStaff member(long id,long academy,Long user,String name,String login){var m=new AcademyStaff();m.setId(id);m.setAcademyId(academy);m.setAppUserId(user);m.setName(name);m.setLoginState(login);m.setActive(true);m.setApplicationRoles(new HashSet<>(Set.of("STAFF")));return m;}
 void at(Instant i){now=i;service.clock(Clock.fixed(i,ZoneOffset.UTC));}
 @BeforeEach void setUp(){
  service=new PresenceService(auth,staff,users,store,45,150,60);at(now);
  var raviUser=user(7,1,"ravi");var ownerUser=user(1,1,"owner");var outsider=user(9,2,"outsider");
  when(auth.actor(ravi)).thenReturn(new AcademyAuthorization.Actor(raviUser,null,Set.of("STAFF")));
  when(auth.actor(other)).thenReturn(new AcademyAuthorization.Actor(outsider,null,Set.of("STAFF")));
  when(auth.actor(owner)).thenReturn(new AcademyAuthorization.Actor(ownerUser,null,Set.of("OWNER")));
  when(staff.findByAcademyIdOrderByName(1L)).thenReturn(List.of(member(70,1,7L,"Ravi","ACTIVE"),member(71,1,null,"Groundskeeper","NOT_ENABLED")));
  when(users.findAllById(any())).thenAnswer(i->{var ids=new ArrayList<Long>();((Iterable<Long>)i.getArgument(0)).forEach(ids::add);return List.of(raviUser,outsider).stream().filter(u->ids.contains(u.getId())).toList();});
  when(store.load(eq(1L),any())).thenReturn(Map.of());
 }
 Map<String,Object> ravisRow(){var team=service.team(owner);return ((List<Map<String,Object>>)team.get("members")).stream().filter(m->"Ravi".equals(m.get("name"))).findFirst().orElseThrow();}
 @Test void oneDeviceClosingKeepsTheUserOnlineUntilTheLastDeviceSignsOff(){
  service.heartbeat(ravi,"phone-0001",true);service.heartbeat(ravi,"desk-00001",true);
  assertEquals(2,ravisRow().get("activeDevices"));
  service.offline(ravi,"phone-0001");assertEquals("ONLINE",ravisRow().get("status"));verify(store,never()).signedOff(anyLong(),any());
  service.offline(ravi,"desk-00001");assertEquals("OFFLINE",ravisRow().get("status"));verify(store).signedOff(eq(7L),any());
 }
 @Test void missedHeartbeatsExpireAndHiddenTabsReportAway(){
  service.heartbeat(ravi,"tab-000001",false);assertEquals("AWAY",ravisRow().get("status"));
  at(now.plusSeconds(149));assertEquals("AWAY",ravisRow().get("status"));
  at(now.plusSeconds(2));var row=ravisRow();assertEquals("OFFLINE",row.get("status"));assertNotNull(row.get("lastSeenAt"),"last seen survives expiry");
 }
 @Test void durableWritesAreThrottledPerUser(){
  service.heartbeat(ravi,"tab-000001",true);at(now.plusSeconds(45));service.heartbeat(ravi,"tab-000001",true);verify(store,times(1)).touch(eq(7L),any());
  at(now.plusSeconds(20));service.heartbeat(ravi,"tab-000001",true);verify(store,times(2)).touch(eq(7L),any());
 }
 @Test void countsExcludeMembersWithoutAppAccessAndUnavailableHeartbeatsDoNotInventOnline(){
  var team=service.team(owner);assertEquals(1,team.get("total"));assertEquals(0,team.get("online"));assertEquals(1,team.get("offline"));assertEquals(1,team.get("withoutAppAccess"));
  var ground=((List<Map<String,Object>>)team.get("members")).stream().filter(m->"Groundskeeper".equals(m.get("name"))).findFirst().orElseThrow();assertEquals("NO_LOGIN",ground.get("status"));
 }
 @Test void durableEvidenceKeepsUsersOnlineAcrossRestartsUntilExpiryButHonoursSignOff(){
  var seen=LocalDateTime.ofInstant(now.minusSeconds(30),ZoneOffset.UTC);
  when(store.load(eq(1L),any())).thenReturn(Map.of(7L,new PresenceStore.Seen(seen,null)));assertEquals("ONLINE",ravisRow().get("status"));
  when(store.load(eq(1L),any())).thenReturn(Map.of(7L,new PresenceStore.Seen(seen,seen.plusSeconds(5))));assertEquals("OFFLINE",ravisRow().get("status"));
  when(store.load(eq(1L),any())).thenReturn(Map.of(7L,new PresenceStore.Seen(seen.minusSeconds(200),null)));assertEquals("OFFLINE",ravisRow().get("status"));
 }
 @Test void anotherBusinessCannotAppearInTheRosterEvenWhenItsUserIsLinkedByMistake(){
  service.heartbeat(other,"tab-000009",true);
  when(staff.findByAcademyIdOrderByName(1L)).thenReturn(List.of(member(70,1,7L,"Ravi","ACTIVE"),member(90,1,9L,"Outsider","ACTIVE"),member(91,2,9L,"Foreign row","ACTIVE")));
  var members=(List<Map<String,Object>>)service.team(owner).get("members");
  assertTrue(members.stream().noneMatch(m->"Foreign row".equals(m.get("name"))));
  var linked=members.stream().filter(m->"Outsider".equals(m.get("name"))).findFirst().orElseThrow();assertEquals("NO_LOGIN",linked.get("status"),"a user of business 2 never reports as online for business 1");
 }
 @Test void operationalStaffSeeWhoIsOnlineAndTheirRoleButNotLastSeenOrDevices(){
  service.heartbeat(ravi,"desk-00001",true);
  var row=((List<Map<String,Object>>)service.team(ravi).get("members")).stream().filter(m->"Ravi".equals(m.get("name"))).findFirst().orElseThrow();
  assertEquals("ONLINE",row.get("status"));assertNotNull(row.get("roles"));
  assertFalse(row.containsKey("lastSeenAt"));assertFalse(row.containsKey("activeDevices"));assertFalse(row.containsKey("username"));
  assertTrue(ravisRow().containsKey("lastSeenAt"),"Owners keep the full view");
 }
 @Test void clientIdentifiersAreValidatedAndDeviceCountIsBounded(){
  assertThrows(ArenaOpsException.class,()->service.heartbeat(ravi,"bad id",true));
  for(int i=0;i<PresenceService.MAX_DEVICES+3;i++){at(now.plusSeconds(1));service.heartbeat(ravi,"device-"+String.format("%04d",i),true);}
  assertEquals(PresenceService.MAX_DEVICES,ravisRow().get("activeDevices"));
 }
}
