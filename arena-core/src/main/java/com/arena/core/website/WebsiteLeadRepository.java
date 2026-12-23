package com.arena.core.website;
import java.util.*;import java.time.Instant;import org.springframework.data.jpa.repository.*;import org.springframework.data.domain.*;
public interface WebsiteLeadRepository extends JpaRepository<WebsiteLead,Long> {
 Optional<WebsiteLead> findByFingerprint(String fingerprint);
 @Query("select l from WebsiteLead l where (:status='' or l.status=:status) and (:search='' or lower(l.details) like lower(concat('%',:search,'%'))) order by l.id desc")
 Page<WebsiteLead> search(@org.springframework.data.repository.query.Param("search") String search,@org.springframework.data.repository.query.Param("status") String status,Pageable page);
 @Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE) @Query("select l from WebsiteLead l where l.id=:id") Optional<WebsiteLead> locked(Long id);
 List<WebsiteLead> findByCreatedAtBeforeAndStatusIn(Instant cutoff,Collection<String> states);
}
