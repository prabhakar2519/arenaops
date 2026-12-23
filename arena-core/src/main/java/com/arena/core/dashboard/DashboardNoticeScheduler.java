package com.arena.core.dashboard;
@org.springframework.stereotype.Component @lombok.RequiredArgsConstructor
public class DashboardNoticeScheduler {
 private final DashboardNotifications notices;
 private final com.arena.core.intelligence.TrainingCommandService trainingIntelligence;
 private final com.arena.core.training.AttendanceService attendance;
 private static final org.slf4j.Logger log=org.slf4j.LoggerFactory.getLogger(DashboardNoticeScheduler.class);
 @org.springframework.scheduling.annotation.Scheduled(fixedDelayString="${arena.dashboard.notification-scan-ms:60000}")
 public void scan(){for(Long academy:notices.academies())try{attendance.generateHorizon(academy);notices.refresh(academy);trainingIntelligence.refreshAcademy(academy);}catch(RuntimeException e){log.warn("Could not refresh dashboard notices for academy {}",academy,e);}}
}
