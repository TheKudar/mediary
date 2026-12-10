package studio.mediary.controller;

import static studio.mediary.security.SessionAccess.*;
import jakarta.servlet.http.HttpSession;
import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import studio.mediary.repository.VideoCatalog;

@RestController
@Profile({"default", "search"})
public class SearchController {
    private final VideoCatalog catalog;
    private final JdbcTemplate db;
    SearchController(VideoCatalog catalog, JdbcTemplate db) {
        this.catalog = catalog;
        this.db = db;
    }
    @GetMapping("/api/search/captions")
    java.util.List<VideoCatalog.CaptionHit> searchCaptions(@RequestParam String q, HttpSession session) {
        check(q.length() <= 500, HttpStatus.BAD_REQUEST);
        return catalog.searchCaptions(q, Objects.toString(user(session), "guest"));
    }


    @GetMapping("/api/search")
    List<Long> search(@RequestParam(defaultValue="") String q,
                      @RequestParam(defaultValue="") String category,
                      @RequestParam(defaultValue="") String tag, HttpSession session) {
        check(q.length() <= 500, HttpStatus.BAD_REQUEST);
        String viewer = Objects.toString(user(session), "guest");
        return db.queryForList("""
                select id from published_clip
                where (metadata->>'privacy'='Публичное' or owner::text=?
                    or (? <> 'guest' and metadata->>'privacy'='По приглашению' and jsonb_exists(metadata->'invites',?)))
                  and (?='' or metadata->>'category'=?)
                  and (?='' or jsonb_exists(metadata->'tags',?))
                  and (?='' or content @@ plainto_tsquery('russian',?))
                order by ts_rank(content,plainto_tsquery('russian',?)) desc, id desc limit 200
                """, Long.class, viewer, viewer, viewer, category, category, tag, tag, q, q, q);
    }
}
