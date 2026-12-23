package com.arena.core.dashboard;
import jakarta.persistence.*;import java.time.*;
@Entity @Table(name="dashboard_notification_read",uniqueConstraints=@UniqueConstraint(columnNames={"academyId","userId","noticeId"})) @lombok.Getter @lombok.Setter
public class DashboardNotificationRead {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long academyId;private Long userId;private Long noticeId;private LocalDateTime readAt;
}
