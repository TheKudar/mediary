package studio.mediary.controller;

import jakarta.servlet.http.HttpSession;
import java.util.List;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import static studio.mediary.security.SessionAccess.user;

@RestController
@Profile({"default", "recommendations"})
public class RecommendationController {
    private final JdbcTemplate db;
    RecommendationController(JdbcTemplate db) { this.db = db; }

    @GetMapping("/api/recommendations")
    List<Long> recommend(HttpSession session) {
        return db.queryForList("""
                with profile as (select id,doc from member where id=?),
                history as (
                    select distinct c.id,c.metadata from profile p
                    cross join lateral jsonb_array_elements(p.doc->'visits') v
                    join published_clip c on c.id::text=v->>'id'
                    where c.metadata->>'privacy'='Публичное' or c.owner=p.id
                      or (c.metadata->>'privacy'='По приглашению' and jsonb_exists(c.metadata->'invites',p.id::text))
                ), topics(term,weight) as (
                    select jsonb_array_elements_text(doc->'interests'),5 from profile
                    union all select metadata->>'category',1 from history
                    union all select jsonb_array_elements_text(metadata->'tags'),1 from history
                )
                select c.id from published_clip c where c.metadata->>'privacy'='Публичное'
                and not exists(select 1 from profile where jsonb_exists(doc->'dislikes',id::text||':'||c.id))
                order by (select coalesce(sum(weight),0) from topics
                          where c.content @@ plainto_tsquery('russian',term)) desc,
                         (select count(*) from play_event where asset=c.id) desc, c.id desc limit 100
                """, Long.class, user(session));
    }
}
