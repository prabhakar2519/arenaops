package com.arena.core.presence;
import jakarta.persistence.EntityManager;import jakarta.persistence.PersistenceContext;
import java.time.LocalDateTime;import java.util.*;
import org.springframework.stereotype.Component;import org.springframework.transaction.annotation.Transactional;
/** Durable last-seen evidence on the existing APP_USER columns. Bulk updates leave UPDATED_AT (profile edits) untouched. */
@Component
public class PresenceStore {
 @PersistenceContext private EntityManager em;
 public record Seen(LocalDateTime lastSeenAt,LocalDateTime loggedOutAt){}
 @Transactional public void touch(Long user,LocalDateTime at){em.createQuery("update AppUserEntity u set u.lastSeenAt=:t where u.id=:id and (u.lastSeenAt is null or u.lastSeenAt<:t)").setParameter("t",at).setParameter("id",user).executeUpdate();}
 @Transactional public void signedOff(Long user,LocalDateTime at){em.createQuery("update AppUserEntity u set u.loggedOutAt=:t,u.lastSeenAt=coalesce(u.lastSeenAt,:t) where u.id=:id").setParameter("t",at).setParameter("id",user).executeUpdate();}
 /** Restricted to the caller's tenant: rows of another customer are never returned even if an id is supplied. */
 @Transactional(readOnly=true) public Map<Long,Seen> load(Long academy,Collection<Long> users){if(users.isEmpty())return Map.of();var result=new HashMap<Long,Seen>();
  for(Object[] row:em.createQuery("select u.id,u.lastSeenAt,u.loggedOutAt from AppUserEntity u where u.customerId=:a and u.id in :ids",Object[].class).setParameter("a",academy).setParameter("ids",users).getResultList())result.put((Long)row[0],new Seen((LocalDateTime)row[1],(LocalDateTime)row[2]));return result;}
}
