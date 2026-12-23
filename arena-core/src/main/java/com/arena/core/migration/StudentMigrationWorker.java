package com.arena.core.migration;
import org.springframework.stereotype.Component;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.beans.factory.annotation.Value;
@Component @lombok.RequiredArgsConstructor public class StudentMigrationWorker    {
  private final StudentMigrationService service;
  @Value("${arena.migration.source-retention-days:30}") private int sourceDays;
  @Value("${arena.migration.staging-retention-days:90}") private int stageDays;
  @Scheduled(fixedDelayString="${arena.migration.poll-ms:2000}") public void poll()   {
    for(var task:service.pending())try   {
      service.execute(task);
    }
    catch(Exception e)   {
      service.failed(task,e);
    }
  }
  @Scheduled(fixedDelayString="${arena.migration.cleanup-ms:3600000}") public void clean()   {
    service.retention(sourceDays,stageDays);
  }
}
