package com.arena.core.training;
import com.arena.core.play.PlayMembership;import java.time.*;import java.math.*;import org.junit.jupiter.api.Test;import static org.junit.jupiter.api.Assertions.*;
class TrainingMembershipRulesTest {
 private TrainingPlan monthly(){var p=new TrainingPlan();p.setPlanKind("DURATION");p.setDurationMonths(1);p.setPrice(new BigDecimal("3100"));p.setBillingMode("ROLLING");return p;}
 @Test void rollingMonthlyDatesRetainOriginalAnchorAcrossFebruary(){var p=monthly();var first=TrainingMembershipRules.term(p,LocalDate.of(2027,1,31),null);assertEquals(LocalDate.of(2027,2,27),first.endsOn());var m=new PlayMembership();m.setTrainingDurationMonths(1);m.setTrainingBillingMode("ROLLING");m.setTrainingBillingAnchor(first.anchor());m.setTrainingCycleIndex(0);m.setEndsOn(first.endsOn());var second=TrainingMembershipRules.term(p,first.endsOn().plusDays(1),m);assertEquals(LocalDate.of(2027,3,30),second.endsOn());}
 @Test void calendarFirstPeriodProratesByActualDaysAndRoundsOnce(){var p=monthly();p.setBillingMode("CALENDAR");var term=TrainingMembershipRules.term(p,LocalDate.of(2027,1,16),null);assertEquals(LocalDate.of(2027,1,31),term.endsOn());assertEquals(new BigDecimal("1600.00"),term.tuition());}
 @Test void sessionPacksUseTheirExplicitValidityWithoutCalendarProration(){var p=monthly();p.setPlanKind("SESSION");p.setDurationMonths(null);p.setValidityDays(90);var term=TrainingMembershipRules.term(p,LocalDate.of(2027,1,1),null);assertEquals(LocalDate.of(2027,3,31),term.endsOn());assertEquals(new BigDecimal("3100"),term.tuition());}
}
