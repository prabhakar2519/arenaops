package com.arena.core.repository;

import com.arena.core.entity.AuditEventEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface AuditEventRepository extends JpaRepository<AuditEventEntity, Long> {

  List<AuditEventEntity> findByCustomerIdOrderByOccurredAtDesc(Long customerId);
  List<AuditEventEntity> findTop200ByCustomerIdAndMetadataAndEventTypeStartingWithOrderByOccurredAtDescIdDesc(Long customerId,String metadata,String prefix);
  @org.springframework.data.jpa.repository.Query("select e from AuditEventEntity e where e.customerId=:academy and e.eventType like 'SESSION_%' and (e.metadata like :prefix or e.metadata=:exact) order by e.occurredAt,e.id")
  java.util.List<com.arena.core.entity.AuditEventEntity> sessionHistory(@org.springframework.data.repository.query.Param("academy") Long academy,@org.springframework.data.repository.query.Param("prefix") String prefix,@org.springframework.data.repository.query.Param("exact") String exact,org.springframework.data.domain.Pageable page);
}
