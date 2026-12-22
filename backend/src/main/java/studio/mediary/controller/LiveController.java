package studio.mediary.controller;

import static studio.mediary.security.SessionAccess.check;
import static studio.mediary.security.SessionAccess.required;
import static studio.mediary.security.SessionAccess.viewer;

import com.fasterxml.jackson.databind.JsonNode;

import jakarta.servlet.http.HttpSession;

import org.springframework.http.HttpStatus;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import studio.mediary.processing.LiveCovers;
import studio.mediary.messaging.NotificationOutbox;

import java.time.Duration;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Set;
import java.util.UUID;

@org.springframework.context.annotation.Profile({"default", "video"})
@RestController
public class LiveController {
    private final JdbcTemplate db;
    private final RestClient media;
    private final LiveCovers covers;
    private final NotificationOutbox notifications;

    LiveController(JdbcTemplate db, LiveCovers covers, NotificationOutbox notifications,
                   @Value("${live.control-url:http://live:9997}") String controlUrl) {
        this.db = db;
        this.covers = covers;
        this.notifications = notifications;
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(2000);
        factory.setReadTimeout(3000);
        this.media = RestClient.builder().baseUrl(controlUrl).requestFactory(factory).build();
    }

    @GetMapping("/api/live/key")
    ResponseEntity<String> streamKey(HttpSession session) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(db.queryForObject(
                "select stream_key::text from member where id=?", String.class, required(session)));
    }

    @PostMapping("/api/live/key")
    @Transactional
    ResponseEntity<String> rotateKey(HttpSession session) {
        UUID author = required(session);
        UUID connection = db.queryForObject("select stream_connection from member where id=? for update",
                UUID.class, author);
        disconnect(connection);
        UUID key = UUID.randomUUID();
        db.update("update member set stream_key=?, stream_connection=null where id=?", key, author);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(key.toString());
    }

    private void disconnect(UUID connection) {
        if (connection == null) return;
        try {
            media.post().uri("/v3/rtmpconns/kick/{id}", connection).retrieve().toBodilessEntity();
        } catch (HttpClientErrorException.NotFound ignored) {
            // OBS already disconnected.
        }
    }

    record StreamStatus(String startedAt) {}
    record RankedStream(String channel, long viewers, String startedAt, Long elapsedMs) {}
    private record Broadcast(String channel, String startedAt) {}

    @org.springframework.scheduling.annotation.Scheduled(fixedDelay = 3000, initialDelay = 5000)
    void announceBroadcasts() {
        Map<String, String> active;
        try {
            active = activeBroadcasts();
        } catch (ResponseStatusException offline) {
            return;
        }
        active.forEach((channel, start) -> {
            if (start != null) notifications.live(UUID.fromString(channel), start);
        });
    }

    @GetMapping("/api/live/active")
    ResponseEntity<Set<String>> activeChannels() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(activeBroadcasts().keySet());
    }

    private Map<String, String> activeBroadcasts() {
        Map<String, String> channels = new LinkedHashMap<>();
        try {
            int page = 0;
            JsonNode result;
            do {
                result = media.get().uri("/v3/paths/list?page={page}&itemsPerPage=100", page)
                        .retrieve().body(JsonNode.class);
                if (result == null || !result.path("items").isArray()) {
                    throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
                }
                for (JsonNode path : result.path("items")) {
                    if (path.path("ready").asBoolean()) {
                        channels.put(path.path("name").asText(), path.path("readyTime").textValue());
                    }
                }
                page++;
            } while (page < result.path("pageCount").asInt());
        } catch (RestClientException unavailable) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        }
        return channels;
    }

    @GetMapping("/api/live/ranked")
    ResponseEntity<List<RankedStream>> rankedChannels() {
        var active = activeBroadcasts();
        Map<Broadcast, Long> counts = new HashMap<>();
        if (!active.isEmpty()) {
            db.query("select channel, broadcast_start, count(*) from live_viewer"
                            + " where last_seen > now() - interval '15 seconds' group by channel, broadcast_start",
                    (org.springframework.jdbc.core.RowCallbackHandler) row -> counts.put(
                            new Broadcast(row.getString(1), row.getString(2)), row.getLong(3)));
        }
        Instant sampledAt = Instant.now();
        var ranked = active.entrySet().stream()
                .map(entry -> new RankedStream(entry.getKey(),
                        counts.getOrDefault(new Broadcast(entry.getKey(), entry.getValue()), 0L),
                        entry.getValue(), elapsedSince(entry.getValue(), sampledAt)))
                .sorted(Comparator.comparingLong(RankedStream::viewers).reversed().thenComparing(RankedStream::channel))
                .toList();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(ranked);
    }

    private static Long elapsedSince(String startedAt, Instant sampledAt) {
        if (startedAt == null) return null;
        try {
            return Math.max(0, Duration.between(Instant.parse(startedAt), sampledAt).toMillis());
        } catch (DateTimeParseException invalidTime) {
            return null;
        }
    }

    @GetMapping(value = "/api/live/{channel}/cover.jpg", produces = MediaType.IMAGE_JPEG_VALUE)
    ResponseEntity<byte[]> cover(@PathVariable UUID channel, @RequestParam String startedAt) {
        check(startedAt.equals(currentStream(channel).startedAt()), HttpStatus.NOT_FOUND);
        byte[] image = covers.frame(channel, startedAt);
        check(image != null, HttpStatus.SERVICE_UNAVAILABLE);
        return ResponseEntity.ok().cacheControl(CacheControl.maxAge(java.time.Duration.ofSeconds(15))).body(image);
    }

    @org.springframework.scheduling.annotation.Scheduled(fixedDelay = 60000)
    void expireViewers() {
        db.update("delete from live_viewer where last_seen < now() - interval '1 minute'");
    }

    @GetMapping("/api/live/{channel}/status")
    ResponseEntity<StreamStatus> status(@PathVariable UUID channel) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(currentStream(channel));
    }

    @PostMapping(value = "/api/live/{channel}/status", consumes = "application/json")
    ResponseEntity<StreamStatus> watching(@PathVariable UUID channel, @RequestBody StreamStatus playback,
                                          HttpSession session) {
        StreamStatus current = currentStream(channel);
        if (current.startedAt() != null && current.startedAt().equals(playback.startedAt())) {
            db.update("insert into live_viewer(channel, broadcast_start, viewer) values (?, ?, ?)"
                            + " on conflict (channel, broadcast_start, viewer) do update set last_seen=now()",
                    channel, current.startedAt(), viewer(session));
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(current);
    }

    private StreamStatus currentStream(UUID channel) {
        String startedAt = null;
        try {
            JsonNode path = media.get().uri("/v3/paths/get/{channel}", channel)
                    .retrieve().body(JsonNode.class);
            if (path != null && path.path("ready").asBoolean()) {
                startedAt = path.path("readyTime").textValue();
            }
        } catch (HttpClientErrorException.NotFound ignored) {
            // MediaMTX removes the path when the publisher stops.
        } catch (RestClientException unavailable) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        }
        return new StreamStatus(startedAt);
    }

    @PostMapping("/internal/live-auth")
    @Transactional
    void liveAuth(@RequestBody JsonNode request) {
        String action = request.path("action").asText();
        if (action.equals("read") || action.equals("playback")) return;
        check(action.equals("publish") && request.path("protocol").asText().equals("rtmp"), HttpStatus.FORBIDDEN);
        String path = request.path("path").asText();
        var connections = db.query("select stream_connection from member where id::text=?"
                        + " and 'key='||stream_key::text=? for update",
                (rs, i) -> rs.getObject(1, UUID.class), path, request.path("query").asText());
        check(connections.size() == 1, HttpStatus.FORBIDDEN);
        UUID current = UUID.fromString(request.path("id").asText());
        if (!current.equals(connections.get(0))) disconnect(connections.get(0));
        db.update("update member set stream_connection=? where id::text=?", current, path);
    }

    @GetMapping("/api/live/{channel}/chat")
    List<Map<String, Object>> chat(@PathVariable UUID channel) {
        return db.queryForList(
                "select * from (select c.id,m.name,c.message from chat c join member m on"
                    + " c.author=m.id where channel=? order by c.id desc limit 100) t order by id",
                channel);
    }

    @PostMapping("/api/live/{channel}/chat")
    void sendChat(@PathVariable UUID channel, @RequestBody JsonNode body, HttpSession session) {
        String msg = body.path("message").asText("").strip();
        check(!msg.isEmpty() && msg.length() <= 2000, HttpStatus.BAD_REQUEST);
        db.update(
                "insert into chat(channel,author,message) values(?,?,?)",
                channel,
                required(session),
                msg);
    }
}
