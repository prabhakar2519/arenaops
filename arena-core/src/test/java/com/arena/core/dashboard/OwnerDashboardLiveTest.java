package com.arena.core.dashboard;

import com.arena.core.entity.AppUserEntity;
import com.arena.core.repository.CustomerRepository;
import com.arena.core.service.AuditService;
import com.arena.core.sessions.*;
import com.arena.core.training.*;
import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class OwnerDashboardLiveTest {
 @Test void upcomingCountsReservationsRatherThanFacilitiesAndExcludesPastAndInactiveFacilities(){
  var auth=mock(AcademyAuthorization.class);var sports=mock(AcademySportRepository.class);var customers=mock(CustomerRepository.class);var running=mock(RunningSessionService.class);
  var user=new AppUserEntity();user.setCustomerId(1L);when(auth.actor(null)).thenReturn(new AcademyAuthorization.Actor(user,null,Set.of("OWNER")));when(sports.findByAcademyIdOrderByName(1L)).thenReturn(List.of());when(customers.findById(1L)).thenReturn(Optional.empty());
  var now=LocalDateTime.now(ZoneId.of("Asia/Kolkata"));
  var first=reservation(1L,now.plusDays(1));var second=reservation(1L,now.plusDays(2));var past=reservation(1L,now.minusDays(1));var inactive=reservation(2L,now.plusDays(1));
  var facility=new RunningSessionContracts.FacilityOption(1L,11L,"SNOOKER","Snooker","E1","Table","ENGLISH",true,BigDecimal.TEN,null,true,true,null);
  when(running.liveSnapshot(null)).thenReturn(new RunningSessionService.LiveSnapshot(List.of(),List.of(first,second,past,inactive),List.of(facility)));
  var service=new OwnerDashboardService(auth,sports,customers,mock(BusinessAnalytics.class),running,mock(AuditService.class));
  var response=service.live(null,null,null,"live");var widgets=(Map<?,?>)response.get("widgets");var live=(Map<?,?>)widgets.get("live");
  assertEquals(2L,live.get("upcomingReservations"));assertEquals(1,live.get("activeFacilities"));assertFalse(widgets.containsKey("liveFinancial"));
 }
 private RunningSessionContracts.SessionView reservation(Long facility,LocalDateTime start){return new RunningSessionContracts.SessionView(null,facility,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,start,start.plusHours(1),null,null,null,null,null,null,null,null,false,null,null,false,null,null,null,null,null,null,null);}
}
