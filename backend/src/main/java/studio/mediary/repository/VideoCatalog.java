package studio.mediary.repository;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

import studio.mediary.security.VideoAccess;
import studio.mediary.storage.LibraryDocuments;

@Repository
public class VideoCatalog {
    public static boolean isSample(long id) {
        return id == 91 || id == 92;
    }

    public record PublishedVideo(UUID owner, String mime) {}

    private final JdbcTemplate database;
    private final LibraryDocuments documents;

    VideoCatalog(JdbcTemplate database, LibraryDocuments documents) {
        this.database = database;
        this.documents = documents;
    }

    public record CaptionHit(long id, double time, String text) {}

    public java.util.List<CaptionHit> searchCaptions(String query, String viewer) {
        String needle = normalize(query);
        if (needle.isBlank()) return java.util.List.of();
        var hits = new java.util.ArrayList<CaptionHit>();
        database.query("""
                select a.id, clip::text as metadata, a.captions_ru from asset a
                join member m on m.id=a.owner
                cross join lateral jsonb_array_elements(m.doc->'clips') clip
                where not a.retired and a.captions_ru is not null and clip->>'id'=a.id::text
                order by a.id
                """, (org.springframework.jdbc.core.RowCallbackHandler) row -> {
            if (!VideoAccess.canWatch(documents.read(row.getString("metadata")), viewer)) return;
            var times = new java.util.ArrayList<Double>();
            var lines = new java.util.ArrayList<String>();
            for (String block : row.getString("captions_ru").replace("\r", "").split("\n\n+")) {
                var cue = block.split("\n", 2);
                if (cue.length < 2 || !cue[0].matches("\\d+:\\d{2}:\\d{2}\\.\\d{3} --> .*")) continue;
                var stamp = cue[0].split(" ", 2)[0].split(":");
                times.add(Double.parseDouble(stamp[0])*3600 + Double.parseDouble(stamp[1])*60 + Double.parseDouble(stamp[2]));
                lines.add(cue[1].strip());
            }
            for (int i = 0; i < lines.size(); i++) {
                String snippet = lines.get(i);
                int boundary = normalize(snippet).length();
                for (int j = i + 1; j < lines.size() && normalize(snippet).length() < boundary + needle.length(); j++)
                    snippet += " " + lines.get(j);
                int at = normalize(snippet).indexOf(needle);
                if (at >= 0 && at < boundary)
                    hits.add(new CaptionHit(row.getLong("id"), times.get(i),
                            at + needle.length() <= boundary ? lines.get(i) : snippet));
            }
        });
        return hits;
    }

    private static String normalize(String text) {
        return text.strip().toLowerCase(java.util.Locale.ROOT).replace('ё', 'е').replaceAll("\\s+", " ");
    }

    public PublishedVideo requireVisible(long id, String viewer) {
        return database
                .query(
                        """
                        select m.id,a.mime,clip::text as metadata from asset a
                        join member m on m.id=a.owner
                        cross join lateral jsonb_array_elements(m.doc->'clips') clip
                        where a.id=? and not a.retired and clip->>'id'=a.id::text
                        """,
                        (row, index) ->
                                VideoAccess.canWatch(
                                                documents.read(row.getString("metadata")), viewer)
                                        ? new PublishedVideo(
                                                row.getObject("id", UUID.class),
                                                row.getString("mime"))
                                        : null,
                        id)
                .stream()
                .filter(java.util.Objects::nonNull)
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }
}
