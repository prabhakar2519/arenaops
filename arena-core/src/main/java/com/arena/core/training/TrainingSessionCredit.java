package com.arena.core.training;
import jakarta.persistence.*;import java.time.*;
@Entity @Table(name="training_session_credit") @lombok.Getter @lombok.Setter
public class TrainingSessionCredit {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long academyId;private Long membershipId;private Long studentId;private Long sessionId;private Long attendanceId;
 private int revision;private int delta;private int balanceAfter;
 @Column(length=500) private String reason;
 @Column(length=100) private String recordedBy;
 private LocalDateTime recordedAt;
}
