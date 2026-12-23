package com.arena.core.training;
import jakarta.persistence.*;import java.time.*;
@Entity @Table(name="training_compensation",uniqueConstraints=@UniqueConstraint(columnNames={"academy_id","session_id","membership_id"})) @lombok.Getter @lombok.Setter
public class TrainingCompensation {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;private Long academyId;private Long sessionId;private Long membershipId;private int days;@Column(length=500) private String reason;@Column(length=100) private String approvedBy;private LocalDateTime approvedAt;
}
