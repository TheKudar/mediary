package studio.mediary.controller;

import static studio.mediary.security.SessionAccess.required;
import static studio.mediary.security.SessionAccess.user;
import static studio.mediary.security.SessionAccess.check;

import jakarta.servlet.http.HttpSession;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.time.LocalDate;
import java.time.ZoneOffset;

import studio.mediary.repository.VideoCatalog;

@org.springframework.context.annotation.Profile({"default", "video"})
@RestController
public class AnalyticsController {
    private final JdbcTemplate db;
    private final VideoCatalog catalog;

    AnalyticsController(JdbcTemplate db, VideoCatalog catalog) {
        this.db = db;
        this.catalog = catalog;
    }

    @PostMapping("/api/views/{id}")
    ResponseEntity<Map<String, Long>> view(@PathVariable long id, HttpSession session) {
        if (VideoCatalog.isSample(id)) return ResponseEntity.noContent().build();
        catalog.requireVisible(id, Objects.toString(user(session), "guest"));
        long play = db.queryForObject("insert into play_event(asset,viewer) values(?,?) returning id",
                Long.class, id, viewer(session));
        return ResponseEntity.ok(Map.of("play", play));
    }

    record Playback(int seconds, int duration) {}

    @PutMapping("/api/views/{id}/{play}")
    void playback(@PathVariable long id, @PathVariable long play, @RequestBody Playback data,
                  HttpSession session) {
        check(data.duration() > 0 && data.duration() <= 604800
                && data.seconds() > 0 && data.seconds() <= data.duration(), HttpStatus.BAD_REQUEST);
        check(db.update("""
                update play_event set watched_seconds=greatest(watched_seconds, ?),
                       duration_seconds=greatest(duration_seconds, ?)
                where id=? and asset=? and viewer=? and created >= now()-interval '7 days'
                """, data.seconds(), data.duration(), play, id, viewer(session)) == 1, HttpStatus.NOT_FOUND);
    }

    private String viewer(HttpSession session) {
        String viewer = Objects.toString(user(session), null);
        if (viewer == null) {
            if (session.getAttribute("viewer") == null)
                session.setAttribute("viewer", UUID.randomUUID().toString());
            viewer = (String) session.getAttribute("viewer");
        }
        return viewer;
    }

    @GetMapping("/api/stats")
    List<Map<String, Object>> stats(
            HttpSession session,
            @RequestParam(defaultValue = "28") int days,
            @RequestParam(defaultValue = "0") long video) {
        return db.queryForList(
                "select created::date as day,count(*) as views,count(distinct viewer) as viewers"
                    + " from play_event p join asset a on p.asset=a.id where owner=? and (?=0 or"
                    + " a.id=?) and created>=current_date-(?::integer-1) group by created::date"
                    + " order by day",
                required(session),
                video,
                video,
                Math.max(1, Math.min(days, 730)));
    }

    @GetMapping("/api/studio/analytics")
    Map<String, Object> studio(HttpSession session, @RequestParam(defaultValue = "28") int days,
                               @RequestParam(defaultValue = "0") long video) {
        var owner = required(session);
        int period = Math.max(1, Math.min(days, 365));
        var end = LocalDate.now(ZoneOffset.UTC).plusDays(1);
        var start = end.minusDays(period);
        var previous = start.minusDays(period);

        var daily = db.queryForList("""
                with events as (
                    select (p.created at time zone 'UTC')::date as day, p.viewer, p.watched_seconds,
                           p.duration_seconds, false as comment
                    from play_event p join asset a on a.id=p.asset
                    where a.owner=? and not a.retired and (?=0 or a.id=?)
                      and p.created >= (?::date::timestamp at time zone 'UTC')
                    union all
                    select (c.created at time zone 'UTC')::date, null, null, null, true
                    from video_comment c join asset a on a.id=c.video_id
                    where a.owner=? and not a.retired and (?=0 or a.id=?)
                      and c.created >= (?::date::timestamp at time zone 'UTC')
                )
                select day,count(*) filter (where not comment) as views,
                       count(distinct viewer) as viewers, coalesce(sum(watched_seconds),0) as seconds,
                       count(*) filter (where comment) as comments
                from events group by day order by day
                """, owner, video, video, previous, owner, video, video, previous);

        var periods = db.queryForList("""
                with plays as (
                    select p.*,p.created >= (?::date::timestamp at time zone 'UTC') as is_current
                    from play_event p join asset a on a.id=p.asset
                    where a.owner=? and not a.retired and (?=0 or a.id=?)
                      and p.created >= (?::date::timestamp at time zone 'UTC')
                ), first_seen as (
                    select viewer,min(p.created) as first_time
                    from play_event p join asset a on a.id=p.asset
                    where a.owner=? and not a.retired and (?=0 or a.id=?)
                      and exists (select 1 from plays recent where recent.viewer=p.viewer)
                    group by viewer
                )
                select is_current as "current",count(*) as views,count(distinct p.viewer) as viewers,
                       count(distinct p.viewer) filter (where first_time <
                           ((case when is_current then ?::date else ?::date end)::timestamp at time zone 'UTC')) as returning,
                       coalesce(sum(watched_seconds),0) as seconds,count(watched_seconds) as measured,
                       count(*) filter (where watched_seconds >= duration_seconds * 0.9) as completed
                from plays p join first_seen f on f.viewer=p.viewer group by is_current
                """, start, owner, video, video, previous, owner, video, video, start, previous);

        var videos = db.queryForList("""
                with owned as (
                    select id, uploaded from asset where owner=? and not retired and (?=0 or id=?)
                ), plays as (
                    select asset,count(*) as views,count(distinct viewer) as viewers,
                           coalesce(sum(watched_seconds),0) as seconds,count(watched_seconds) as measured,
                           count(*) filter (where watched_seconds >= duration_seconds * 0.9) as completed
                    from play_event p join owned a on a.id=p.asset
                    where created >= (?::date::timestamp at time zone 'UTC') group by asset
                ), comments as (
                    select video_id,count(*) as total from video_comment c join owned a on a.id=c.video_id
                    where created >= (?::date::timestamp at time zone 'UTC') group by video_id
                )
                select a.id,(a.uploaded at time zone 'UTC')::date as published,
                       coalesce(p.views,0) as views,coalesce(p.viewers,0) as viewers,
                       coalesce(p.seconds,0) as seconds,coalesce(p.measured,0) as measured,
                       coalesce(p.completed,0) as completed,coalesce(c.total,0) as comments
                from owned a left join plays p on p.asset=a.id left join comments c on c.video_id=a.id
                order by views desc,a.uploaded desc
                """, owner, video, video, start, start);

        var activity = db.queryForList("""
                select extract(isodow from p.created at time zone 'UTC')::int as weekday,
                       extract(hour from p.created at time zone 'UTC')::int as hour,count(*) as views
                from play_event p join asset a on a.id=p.asset
                where a.owner=? and not a.retired and (?=0 or a.id=?)
                  and p.created >= (?::date::timestamp at time zone 'UTC')
                group by weekday,hour
                """, owner, video, video, start);
        var reactions = db.queryForList("""
                with selected as (
                    select id::text as id from asset where owner=? and not retired and (?=0 or id=?)
                ), entries as (
                    select s.id, kind, value from member m
                    cross join lateral (values ('likes',m.doc->'likes'),('dislikes',m.doc->'dislikes'),
                                               ('saved',m.doc->'saved')) types(kind, items)
                    cross join lateral jsonb_array_elements_text(items) item(value)
                    join selected s on s.id=split_part(item.value,':',2)
                )
                select id::bigint as id,
                       count(*) filter (where kind='likes') as likes,
                       count(*) filter (where kind='dislikes') as dislikes,
                       count(*) filter (where kind='saved') as saves
                from entries group by id
                """, owner, video, video);
        var subscribers = db.queryForObject("""
                select count(*) from member where jsonb_exists(doc->'follows', id::text || ':' || ?::text)
                """, Long.class, owner);

        return Map.of("start", start, "end", end.minusDays(1), "previousStart", previous,
                "daily", daily, "periods", periods, "videos", videos, "activity", activity,
                "reactions", reactions, "subscribers", subscribers);
    }
}
