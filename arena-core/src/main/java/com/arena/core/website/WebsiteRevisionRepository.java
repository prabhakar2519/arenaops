package com.arena.core.website;
import java.time.Instant;import java.util.*;
import org.springframework.data.jpa.repository.*;import org.springframework.data.domain.Pageable;
public interface WebsiteRevisionRepository extends JpaRepository<WebsiteRevision,Long> {
 List<WebsiteRevision> findByKindOrderByIdDesc(String kind,Pageable page);
 Optional<WebsiteRevision> findFirstByKindAndStatusAndEffectiveAtLessThanEqualOrderByEffectiveAtDescIdDesc(String kind,String status,Instant now);
 @Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE) @Query("select r from WebsiteRevision r where r.id=:id") Optional<WebsiteRevision> locked(Long id);
}
