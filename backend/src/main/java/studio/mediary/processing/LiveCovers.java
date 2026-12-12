package studio.mediary.processing;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.Files;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;

@Component
@Profile({"default", "video"})
public class LiveCovers {
    private final String rtspUrl;
    private final Semaphore encoders = new Semaphore(3);
    private final ConcurrentHashMap<UUID, Cover> covers = new ConcurrentHashMap<>();

    private record Cover(String startedAt, Instant captured, byte[] jpeg) {}

    public LiveCovers(@Value("${live.rtsp-url:rtsp://live:8554}") String rtspUrl) {
        this.rtspUrl = rtspUrl;
    }

    public byte[] frame(UUID channel, String startedAt) {
        // Coalesce concurrent requests for the same broadcast into one FFmpeg capture.
        Cover cover = covers.compute(channel, (id, cached) -> {
            if (cached != null && !cached.startedAt().equals(startedAt)) cached = null;
            if (cached != null && cached.captured().isAfter(Instant.now().minusSeconds(15))) {
                return cached;
            }
            if (!encoders.tryAcquire()) return cached;
            try {
                byte[] jpeg = capture(id);
                if (jpeg != null) return new Cover(startedAt, Instant.now(), jpeg);
            } catch (IOException failure) {
                throw new java.io.UncheckedIOException(failure);
            } catch (InterruptedException interrupted) {
                Thread.currentThread().interrupt();
            } finally {
                encoders.release();
            }
            return cached;
        });
        return cover == null ? null : cover.jpeg();
    }

    private byte[] capture(UUID channel) throws IOException, InterruptedException {
        var image = Files.createTempFile("live-", ".jpg");
        try {
            Process ffmpeg = new ProcessBuilder(
                    "ffmpeg", "-nostdin", "-loglevel", "error", "-y",
                    "-rtsp_transport", "tcp", "-allowed_media_types", "video",
                    "-timeout", "10000000", "-analyzeduration", "300000", "-threads", "1",
                    "-i", rtspUrl + "/" + channel,
                    "-frames:v", "1", "-vf", "scale=640:360:force_original_aspect_ratio=decrease,"
                            + "pad=640:360:(ow-iw)/2:(oh-ih)/2",
                    "-threads", "1", "-q:v", "4", image.toString())
                    .redirectError(ProcessBuilder.Redirect.DISCARD)
                    .start();
            try {
                if (!ffmpeg.waitFor(14, TimeUnit.SECONDS) || ffmpeg.exitValue() != 0
                        || Files.size(image) == 0) return null;
                return Files.readAllBytes(image);
            } finally {
                if (ffmpeg.isAlive()) ffmpeg.destroyForcibly();
            }
        } finally {
            Files.deleteIfExists(image);
        }
    }

    @Scheduled(fixedDelay = 60000)
    void expireCovers() {
        Instant cutoff = Instant.now().minusSeconds(60);
        covers.values().removeIf(cover -> cover.captured().isBefore(cutoff));
    }
}
