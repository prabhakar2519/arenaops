package com.arena.core.dashboard;
import jakarta.persistence.*;import java.util.*;import java.math.*;
import org.springframework.stereotype.Repository;
/** All reporting SQL is bounded, parameterized and explicitly academy scoped. */
@Repository
public class DashboardQueries {
 @PersistenceContext private EntityManager em;
 public List<Map<String,Object>> rows(String sql,Map<String,Object> parameters,int limit,String...columns){
  var query=em.createNativeQuery(sql);for(var p:query.getParameters()){if(!parameters.containsKey(p.getName()))throw new IllegalArgumentException("Missing reporting parameter "+p.getName());query.setParameter(p.getName(),parameters.get(p.getName()));}query.setMaxResults(limit);
  var result=new ArrayList<Map<String,Object>>();for(var value:query.getResultList()){Object[] row=value instanceof Object[] array?array:new Object[]{value};var item=new LinkedHashMap<String,Object>();for(int i=0;i<columns.length;i++){var v=row[i];if(v instanceof java.sql.Timestamp t)v=t.toLocalDateTime();if(v instanceof java.sql.Date d)v=d.toLocalDate();item.put(columns[i],v);}result.add(item);}return result;
 }
 public Map<String,Object> one(String sql,Map<String,Object> p,String...columns){var rows=rows(sql,p,1,columns);return rows.isEmpty()?new LinkedHashMap<>():rows.get(0);}
 public static BigDecimal money(Object v){return v==null?BigDecimal.ZERO:v instanceof BigDecimal b?b:new BigDecimal(v.toString());}
 public static String sport(String alias,Long sport){return sport==null?"":" and "+alias+".sport_id=:sport ";}
}
