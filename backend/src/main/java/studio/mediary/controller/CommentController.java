package studio.mediary.controller;

import static studio.mediary.security.SessionAccess.*;
import jakarta.servlet.http.HttpSession;
import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import studio.mediary.repository.VideoCatalog;
import studio.mediary.messaging.NotificationOutbox;

@RestController
@Profile({"default", "comments"})
@RequestMapping("/api/comments/{video}")
public class CommentController {
    private final JdbcTemplate db;
    private final VideoCatalog catalog;
    private final NotificationOutbox notices;
    CommentController(JdbcTemplate db, VideoCatalog catalog, NotificationOutbox notices) {
        this.db=db;
        this.catalog=catalog;
        this.notices=notices;
    }
    public record Message(String text) {}
    @PostMapping
    @Transactional
    Map<String,Object> post(@PathVariable long video, @RequestBody Message message, HttpSession session) {
        UUID author = required(session);
        String body = Objects.toString(message.text(), "").strip();
        check(!body.isEmpty() && body.length()<=4000, HttpStatus.BAD_REQUEST);
        UUID recipient = VideoCatalog.isSample(video) ? null : catalog.requireVisible(video,author.toString()).owner();
        String key = UUID.randomUUID().toString();
        db.update("insert into video_comment(author,key,video_id,body) values(?,?,?,?)",author,key,video,body);
        String name = db.queryForObject("select name from member where id=?",String.class,author);
        if (recipient != null) notices.enqueue(recipient,author,"comment",video,"Комментарий от пользователя «{name}»");
        return Map.of("id",video,"key",key,"text",body,"authorId",author,"user",name);
    }

    @DeleteMapping("/{key}")
    void remove(@PathVariable long video, @PathVariable String key, HttpSession session) {
        check(db.update("delete from video_comment where author=? and key=? and video_id=?",
                required(session),key,video)==1, HttpStatus.NOT_FOUND);
    }
}
