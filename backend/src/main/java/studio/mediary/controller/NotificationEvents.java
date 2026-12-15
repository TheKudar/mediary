package studio.mediary.controller;

import static studio.mediary.security.SessionAccess.required;

import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

// Send only change signals. Each inbox fetch checks the current session again.
@RestController
@Profile({"default","video"})
public class NotificationEvents {
    private final NamedParameterJdbcTemplate db;
    private final Map<SseEmitter, Client> clients = new ConcurrentHashMap<>();

    private static class Client {
        final UUID user;
        long revision = -1;
        long heartbeat;
        Client(UUID user) { this.user = user; }
    }

    NotificationEvents(NamedParameterJdbcTemplate db) {
        this.db = db;
    }

    @GetMapping(value="/api/notifications/events", produces="text/event-stream")
    SseEmitter events(HttpSession session) {
        var client = new Client(required(session));
        var emitter = new SseEmitter(600_000L);
        emitter.onCompletion(() -> clients.remove(emitter));
        emitter.onTimeout(() -> {
            clients.remove(emitter);
            emitter.complete();
        });
        emitter.onError(error -> clients.remove(emitter));
        clients.put(emitter, client);
        return emitter;
    }

    @Scheduled(fixedDelay=1000)
    void broadcast() {
        var users = clients.values().stream().map(c -> c.user).collect(Collectors.toSet());
        if (users.isEmpty()) return;
        var revisions = db.queryForList(
                "select recipient,revision from notice_settings where recipient in (:users)",Map.of("users",users))
                .stream().collect(Collectors.toMap(row -> (UUID)row.get("recipient"), row -> (Long)row.get("revision")));
        long now = System.currentTimeMillis();
        clients.forEach((emitter,client) -> {
            long revision = revisions.getOrDefault(client.user,0L);
            if (client.revision == revision && now < client.heartbeat) return;
            try {
                if (client.revision == revision) emitter.send(SseEmitter.event().comment("keep-alive"));
                else emitter.send(SseEmitter.event().data(revision));
                client.revision = revision;
                client.heartbeat = now + 20000;
            } catch (IOException | IllegalStateException disconnected) {
                clients.remove(emitter);
            }
        });
    }
}
