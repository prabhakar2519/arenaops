package com.arena.core.training;
import jakarta.persistence.*;
import java.time.LocalDateTime;
@Entity @Table(name="membership_eligibility_exception",uniqueConstraints=@UniqueConstraint(columnNames={"academy_id","session_id","student_id"}))
@lombok.Getter @lombok.Setter
public class MembershipEligibilityException {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long academyId;private Long sessionId;private Long studentId;
 private String membershipStatus;private String policy;private String actualAttendanceStatus;
 private String participationAuthorization;private String reviewStatus;
 @Column(length=1000) private String exceptionReason;
 @Column(length=500) private String reviewReason;
 private String approvedBy;private LocalDateTime approvedAt;
 private String reviewedBy;private LocalDateTime reviewedAt;private LocalDateTime createdAt;
 @Version private Long version;
}
