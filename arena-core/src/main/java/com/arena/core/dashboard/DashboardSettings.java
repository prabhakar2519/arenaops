package com.arena.core.dashboard;
import jakarta.persistence.*;import jakarta.validation.constraints.*;
@Entity @Table(name="dashboard_settings") @lombok.Getter @lombok.Setter
public class DashboardSettings {
 @Id private Long academyId;
 @Min(0) @Max(1440) private int attendanceReminderMinutes=30;
 @Min(1) @Max(90) private int membershipReminderDays=14;
 @Version private Long version;
}
