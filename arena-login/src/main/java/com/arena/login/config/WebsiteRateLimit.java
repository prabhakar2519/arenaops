package com.arena.login.config;
import jakarta.servlet.*;import jakarta.servlet.http.*;import org.springframework.stereotype.Component;import org.springframework.web.filter.OncePerRequestFilter;import java.io.IOException;import java.util.*;
/** Direct peer only: untrusted forwarded headers cannot evade this bounded abuse guard. */
@Component
public class WebsiteRateLimit extends OncePerRequestFilter {
 private final com.arena.login.exception.ApiErrors errors;
 public WebsiteRateLimit(com.arena.login.exception.ApiErrors errors){this.errors=errors;}
 private final Map<String,long[]> windows=new LinkedHashMap<>();
 @Override protected void doFilterInternal(HttpServletRequest r,HttpServletResponse s,FilterChain c)throws ServletException,IOException{
  if(!r.getMethod().equals("POST")||!r.getRequestURI().startsWith("/api/public/website/")){c.doFilter(r,s);return;}
  boolean lead=r.getRequestURI().endsWith("/leads"),allowed;long now=System.currentTimeMillis();String key=r.getRemoteAddr()+":"+lead;
  synchronized(windows){windows.entrySet().removeIf(e->now-e.getValue()[0]>=3600000);if(!windows.containsKey(key)&&windows.size()>=10000)allowed=false;else{long[] w=windows.computeIfAbsent(key,k->new long[]{now,0});allowed=++w[1]<=(lead?10:240);}}
  if(!allowed){s.setHeader("Retry-After","3600");errors.write(r,s,com.arena.login.exception.ErrorCode.WEBSITE_RATE_LIMIT);return;}
  if(r.getContentLengthLong()>65536){errors.write(r,s,com.arena.login.exception.ErrorCode.WEBSITE_PAYLOAD_TOO_LARGE);return;}c.doFilter(r,s);
 }
}
