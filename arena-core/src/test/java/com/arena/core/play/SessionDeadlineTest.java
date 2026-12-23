package com.arena.core.play;
import org.junit.jupiter.api.Test;import java.time.*;import static org.junit.jupiter.api.Assertions.*;
class SessionDeadlineTest {
 final LocalDateTime end=LocalDateTime.of(2026,12,16,11,30);
 @Test void openEndedUsesActualReservationDeadline(){assertEquals(end,SessionDeadline.earliest(null,end,null));}
 @Test void plannedDeadlineCannotOverrideEarlierReservation(){assertEquals(end,SessionDeadline.earliest(end.plusHours(1),end,null));}
 @Test void unrestrictedOpenEndedDoesNotFabricateDeadline(){assertNull(SessionDeadline.earliest(null,null,null));assertFalse(SessionDeadline.reminderDue("STRICT",end,null));}
 @Test void reminderIsSevenMinutesBeforeDeadlineIncludingLateStartsAndOvertime(){assertFalse(SessionDeadline.reminderDue("STRICT",end.minusMinutes(7).minusNanos(1),end));assertTrue(SessionDeadline.reminderDue("STRICT",end.minusMinutes(7),end));assertTrue(SessionDeadline.reminderDue("STRICT",end.minusMinutes(3),end));assertTrue(SessionDeadline.reminderDue("STRICT",end.plusMinutes(2),end));}
 @Test void flexibleDoesNotGenerateStrictReminder(){assertFalse(SessionDeadline.reminderDue("FLEXIBLE",end.minusMinutes(1),end));}
 @Test void operationalRestrictionCanBeEarlierThanOtherDeadlines(){assertEquals(end.minusMinutes(1),SessionDeadline.earliest(end,end.plusHours(1),end.minusMinutes(1)));}
}
