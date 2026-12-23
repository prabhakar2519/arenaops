package com.arena.core.dashboard;
import jakarta.persistence.*;
@Entity @Table(name="dashboard_preference",uniqueConstraints=@UniqueConstraint(columnNames={"academyId","userId"})) @lombok.Getter @lombok.Setter
public class DashboardPreference {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 private Long academyId;private Long userId;
 @Column(length=2000) private String widgetOrder="";
 @Column(length=2000) private String hiddenWidgets="";
 @Column(length=2000) private String trainingHidden="";
 private String landingPage;
 /** Personal display options: mode=COMPACT|COMFORTABLE;period=<preset>;details=true|false. Null means defaults. */
 @Column(length=500) private String displayOptions;
 @Version private Long version;
}
