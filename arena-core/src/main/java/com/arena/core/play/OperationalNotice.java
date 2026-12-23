package com.arena.core.play;
import jakarta.persistence.*;import java.time.*;
@Entity @Table(name="operational_notice") @lombok.Getter @lombok.Setter
public class OperationalNotice {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private String noticeKey;private String entityType;private Long entityId;private String severity;private String path;
 private Long academyId;private Long sessionId;private String kind;private String message;
 private LocalDateTime deadlineAt;private Long acknowledgedBy;private LocalDateTime acknowledgedAt;
 private LocalDateTime createdAt;private LocalDateTime resolvedAt;
}
