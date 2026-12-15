package studio.mediary.messaging;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;
import java.util.concurrent.TimeUnit;

import studio.mediary.storage.LibraryDocuments;

@Service
@org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(
        name = "notifications.worker",
        havingValue = "true")
public class NotificationDelivery {
    private final JdbcTemplate db;
    private final LibraryDocuments documents;
    private final KafkaTemplate<String, String> kafka;
    private final NotificationOutbox outbox;

    NotificationDelivery(
            JdbcTemplate db, LibraryDocuments documents, KafkaTemplate<String, String> kafka,
            NotificationOutbox outbox) {
        this.outbox = outbox;
        this.db = db;
        this.documents = documents;
        this.kafka = kafka;
    }

    @Scheduled(fixedDelay = 1000)
    void publish() throws Exception {
        outbox.completedVideos();
        for (var event : db.queryForList("select id,payload from outbox limit 50")) {
            kafka.send(
                            "mediary.notifications",
                            event.get("id").toString(),
                            event.get("payload").toString())
                    .get(10, TimeUnit.SECONDS);
            db.update("delete from outbox where id=?", event.get("id"));
        }
    }

    @KafkaListener(topics = "mediary.notifications", groupId = "notice-storage")
    @Transactional
    public void consume(String value) {
        var notification = documents.read(value);
        UUID id = UUID.fromString(notification.path("id").asText());
        UUID recipient = UUID.fromString(notification.path("recipient").asText());
        String kind = notification.path("kind").asText("legacy");
        if (db.update("""
                insert into notice(id,recipient,message,kind,actor,video)
                values(?,?,?,?,?::uuid,?::bigint) on conflict do nothing
                """, id, recipient, notification.path("message").asText(), kind,
                notification.path("actor").asText(null), notification.path("video").asText(null)) == 0) return;
        db.update("""
                insert into notice_settings(recipient) values(?)
                on conflict(recipient) do update set revision=notice_settings.revision+1
                """, recipient);
        if (!kind.equals("legacy"))
            db.update("insert into push_job(notice_id,device_id) select ?,id from push_device where recipient=?",
                    id, recipient);
    }
}
