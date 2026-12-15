package studio.mediary.messaging;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class NotificationOutbox {
    private final JdbcTemplate db;

    NotificationOutbox(JdbcTemplate db) {
        this.db = db;
    }

    // Only announcements use a null recipient to reach current subscribers.
    public void enqueue(UUID recipient, UUID actor, String kind, Long video, String action) {
        db.update("""
                with event as (
                    select ?::uuid recipient, ?::uuid actor, ?::text kind, ?::bigint video, ?::text action
                ), targets as (
                    select gen_random_uuid() id, m.id recipient, e.actor, e.kind, e.video, a.name, e.action
                    from event e join member a on a.id=e.actor
                    join member m on m.id=e.recipient or (
                        e.recipient is null and m.doc->'follows' @> jsonb_build_array(m.id::text||':'||e.actor::text)
                    )
                    left join notice_settings s on s.recipient=m.id
                    where (m.id<>e.actor or e.kind='ready') and
                          coalesce((s.preferences->>e.kind)::boolean,true)
                )
                insert into outbox(id,payload)
                select id,jsonb_build_object('id',id,'recipient',recipient,'actor',actor,
                    'kind',kind,'video',video,'message',replace(action,'{name}',name))::text
                from targets
                """, recipient, actor, kind, video, action);
    }

    @Transactional
    public void live(UUID channel, String startedAt) {
        if (db.update("update member set last_notified_stream=? where id=? and last_notified_stream is distinct from ?",
                startedAt, channel, startedAt) == 1)
            enqueue(null, channel, "live", null, "Канал «{name}» в прямом эфире");
    }

    // Processing and metadata publication can finish in either order.
    @Transactional
    public void completedVideos() {
        var ready = db.queryForList("""
                update asset set ready_notified=true where id in (
                    select a.id from asset a join published_clip p on p.id=a.id
                    where a.status='ready' and not a.ready_notified
                    order by a.id limit 50 for update of a skip locked
                ) returning owner,id
                """);
        for (var row : ready) {
            var owner = (UUID) row.get("owner");
            enqueue(owner, owner, "ready", (Long) row.get("id"), "Видео обработано и готово к просмотру");
        }
    }
}
