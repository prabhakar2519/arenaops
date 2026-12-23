package com.arena.core.dashboard;
import jakarta.persistence.*;
@Entity @Table(name="dashboard_role_policy",uniqueConstraints=@UniqueConstraint(columnNames={"academyId","role"})) @lombok.Getter @lombok.Setter
public class DashboardRolePolicy {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long academyId;private String role;
 @Column(length=2000) private String allowedWidgets="";
 private String landingPage;
 @Version private Long version;
}
