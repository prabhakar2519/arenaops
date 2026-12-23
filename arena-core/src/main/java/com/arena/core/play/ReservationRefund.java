package com.arena.core.play;
import jakarta.persistence.*;import java.time.*;import java.math.BigDecimal;
@Entity @Table(name="reservation_refund") @lombok.Getter @lombok.Setter
public class ReservationRefund {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long academyId;private Long sessionId;
 @Column(precision=12,scale=2) private BigDecimal amount;
 @Column(precision=12,scale=2) private BigDecimal completedAmount=BigDecimal.ZERO;
 private String reason;private String recordedBy;private LocalDateTime createdAt;
 private LocalDateTime completedAt;
}
