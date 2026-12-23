package com.arena.core.training;
import com.arena.core.students.AcademyEnrollment;import java.time.LocalDate;import java.util.List;import org.junit.jupiter.api.Test;import static org.junit.jupiter.api.Assertions.*;
class EnrollmentRulesTest {
 private final LocalDate day=LocalDate.of(2026,1,1);
 private AcademyEnrollment row(int from,int to){var e=new AcademyEnrollment();e.setStartDate(day.plusDays(from));e.setEndDate(day.plusDays(to));return e;}
 @Test void consecutiveStudentsDoNotConsumeSimultaneousCapacity(){assertEquals(1,EnrollmentRules.maximum(List.of(row(0,3),row(4,9)),day,day.plusDays(9)));}
 @Test void capacityIncludesSharedLastDayAndIgnoresNonoverlappingHistory(){assertEquals(2,EnrollmentRules.maximum(List.of(row(0,4),row(4,9)),day,day.plusDays(9)));assertEquals(0,EnrollmentRules.maximum(List.of(row(0,4)),day.plusDays(5),null));}
}
