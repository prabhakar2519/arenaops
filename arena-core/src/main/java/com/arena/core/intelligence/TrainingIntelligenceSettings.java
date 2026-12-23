package com.arena.core.intelligence;
import jakarta.persistence.*;import jakarta.validation.constraints.*;
@Entity @Table(name="training_intelligence_settings") @lombok.Getter @lombok.Setter
public class TrainingIntelligenceSettings {
 @Id private Long academyId;@Version private Long version;
 @Min(0) @Max(180) private int earlyCompletionMinutes=10;
 @Min(1) @Max(100) private int minimumSessions=5;
 @Min(1) @Max(100) private int consistentPercent=85;
 @Min(0) @Max(99) private int lowPercent=50;
 @Min(1) @Max(100) private int changePoints=15;
 @Min(1) @Max(30) private int absenceThreshold=3;
 @Min(1) @Max(99) private int underPercent=40;
 @Min(1) @Max(99) private int nearPercent=85;
 @Min(0) @Max(60) private int observationDays=7;
 @Min(1) @Max(90) private int renewalWindowDays=30;
 @Min(0) @Max(720) private int escalationHours=24;
 @Column(length=5) @Pattern(regexp="([01][0-9]|2[0-3]):[0-5][0-9]") private String briefTime="07:00";
 private boolean briefEnabled=true;
 public TrainingIntelligenceRules.Policy policy(com.arena.core.training.AttendanceSettings a,com.arena.core.dashboard.DashboardSettings d){return new TrainingIntelligenceRules.Policy(a==null?10:a.getLateStartMinutes(),earlyCompletionMinutes,d==null?30:d.getAttendanceReminderMinutes(),a==null?15:a.getCompletionReminderMinutes(),minimumSessions,consistentPercent,lowPercent,changePoints,absenceThreshold,underPercent,nearPercent,renewalWindowDays,observationDays);}
}
