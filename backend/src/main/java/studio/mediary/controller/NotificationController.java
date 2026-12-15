package studio.mediary.controller;

import static studio.mediary.security.SessionAccess.check;
import static studio.mediary.security.SessionAccess.required;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.servlet.http.HttpSession;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.Cookie;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import studio.mediary.storage.LibraryDocuments;

@RestController
@Profile({"default","video"})
@RequestMapping("/api/notifications")
public class NotificationController {
    private final JdbcTemplate db;
    private final LibraryDocuments documents;
    private static final Set<String> OPTIONS = Set.of(
            "video", "live", "ready", "follow", "comment", "like", "sound", "popup");

    NotificationController(JdbcTemplate db, LibraryDocuments documents) {
        this.db = db;
        this.documents = documents;
    }

    @GetMapping
    Map<String,Object> list(HttpSession session) {
        UUID user = required(session);
        var items = db.queryForList("""
                select id,kind,actor,video,message,created,read_at is not null as seen
                from notice where recipient=? order by created desc,id desc limit 100
                """, user);
        var unread = db.queryForObject(
                "select count(*) from notice where recipient=? and read_at is null", Long.class, user);
        String settings = db.queryForObject("""
                select coalesce((select preferences::text from notice_settings where recipient=?),'{}')
                """, String.class, user);
        return Map.of("user",user,"items",items,"unread",unread,"preferences",documents.read(settings));
    }

    @PostMapping({"/read","/{id}/read"})
    @Transactional
    void read(@PathVariable(required=false) UUID id, HttpSession session) {
        UUID user = required(session);
        if (db.update("""
                update notice set read_at=now() where recipient=? and read_at is null
                    and (?::uuid is null or id=?)
                """, user, id, id) > 0) {
            db.update("""
                    insert into notice_settings(recipient) values(?)
                    on conflict(recipient) do update set revision=notice_settings.revision+1
                    """, user);
        }
    }

    @PatchMapping("/settings")
    void update(@RequestBody JsonNode patch, HttpSession session) {
        UUID user = required(session);
        check(patch.isObject() && !patch.isEmpty(), HttpStatus.BAD_REQUEST);
        patch.fields().forEachRemaining(entry -> check(OPTIONS.contains(entry.getKey())
                && entry.getValue().isBoolean(), HttpStatus.BAD_REQUEST));
        db.update("""
                insert into notice_settings(recipient,preferences) values(?,?::jsonb)
                on conflict(recipient) do update set
                preferences=notice_settings.preferences||excluded.preferences, revision=notice_settings.revision+1
                """, user, patch.toString());
    }

    @GetMapping("/push")
    Map<String,Object> pushStatus(HttpSession session) {
        UUID user = required(session);
        String key = db.queryForObject("select coalesce((select public_key from push_identity),'')",String.class);
        var enabled = db.queryForObject("""
                select exists(select 1 from push_device where recipient=? and session_hash=md5(?))
                """, Boolean.class, user, session.getId());
        return Map.of("publicKey", key, "enabled", enabled);
    }

    @PutMapping("/push")
    @Transactional
    void subscribe(@RequestBody JsonNode subscription, HttpSession session, HttpServletResponse response) {
        UUID user = required(session);
        String endpoint = subscription.path("endpoint").asText("");
        String p256dh = subscription.path("keys").path("p256dh").asText("");
        String auth = subscription.path("keys").path("auth").asText("");
        check(validEndpoint(endpoint) && p256dh.matches("B[A-Za-z0-9_-]{86}=?")
                && auth.matches("[A-Za-z0-9_-]{22}={0,2}"), HttpStatus.BAD_REQUEST);
        unsubscribe(session);
        UUID device = db.queryForObject("""
                insert into push_device(id, recipient, session_hash, endpoint, p256dh, auth)
                values(?,?,md5(?),?,?,?)
                on conflict(endpoint) do update set recipient=excluded.recipient,session_hash=excluded.session_hash,
                    p256dh=excluded.p256dh,auth=excluded.auth returning id
                """, UUID.class, UUID.randomUUID(), user, session.getId(), endpoint, p256dh, auth);
        Cookie cookie = new Cookie("MEDIARY_PUSH", device.toString());
        cookie.setHttpOnly(true);
        cookie.setPath("/api");
        cookie.setAttribute("SameSite","Strict");
        cookie.setMaxAge(365 * 24 * 60 * 60);
        response.addCookie(cookie);
    }

    static boolean validEndpoint(String endpoint) {
        return endpoint.length() <= 2048 && endpoint.matches(
                "https://(fcm[.]googleapis[.]com|updates[.]push[.]services[.]mozilla[.]com|web[.]push[.]apple[.]com"
                + "|([a-z0-9-]+[.])*notify[.]windows[.]com)/[A-Za-z0-9_~.:/?&%=+-]+");
    }

    @DeleteMapping("/push")
    void unsubscribe(HttpSession session) {
        db.update("delete from push_device where recipient=? and session_hash=md5(?)",
                required(session), session.getId());
    }
}
