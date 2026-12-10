package studio.mediary.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class GigaChatClient {
    private final ObjectMapper json;
    private final String key;
    private final URI auth;
    private final URI chat;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    private String token = "";
    private long expiresAt;

    @Autowired
    GigaChatClient(ObjectMapper json, @Value("${gigachat.auth.key:}") String key,
                   @Value("${gigachat.chat.url:https://api.giga.chat/v1/chat/completions}") URI chat) {
        this(json, key, URI.create("https://ngw.devices.sberbank.ru:9443/api/v2/oauth"),
                chat);
    }

    GigaChatClient(ObjectMapper json, String key, URI auth, URI chat) {
        this.json = json;
        this.key = key.strip();
        this.auth = auth;
        this.chat = chat;
    }

    // The personal API plan supports one concurrent completion.
    public synchronized String complete(List<Map<String, String>> messages) throws IOException, InterruptedException {
        if (key.isEmpty()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "GIGACHAT_AUTH_KEY is missing");
        var body = json.writeValueAsString(Map.of("model", "GigaChat-2", "messages", messages,
                "temperature", 0.1, "max_tokens", 512, "stream", false));
        for (int attempt = 0; attempt < 2; attempt++) {
            if (System.currentTimeMillis() + 60_000 >= expiresAt) authorize();
            var request = HttpRequest.newBuilder(chat).timeout(Duration.ofSeconds(90))
                    .header("Authorization", "Bearer " + token).header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body)).build();
            var response = http.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 401 && attempt == 0) {
                expiresAt = 0;
                continue;
            }
            var content = checked(response).path("choices").path(0).path("message").path("content");
            if (!content.isTextual()) throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
            return content.textValue();
        }
        throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
    }

    private void authorize() throws IOException, InterruptedException {
        var request = HttpRequest.newBuilder(auth).timeout(Duration.ofSeconds(20))
                .header("Authorization", "Basic " + key).header("RqUID", UUID.randomUUID().toString())
                .header("Content-Type", "application/x-www-form-urlencoded").header("Accept", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("scope=GIGACHAT_API_PERS")).build();
        var credentials = checked(http.send(request, HttpResponse.BodyHandlers.ofString()));
        token = credentials.path("access_token").asText("");
        expiresAt = credentials.path("expires_at").asLong();
        if (token.isBlank() || expiresAt <= System.currentTimeMillis())
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
    }

    private JsonNode checked(HttpResponse<String> response) throws IOException {
        if (response.statusCode() == 429) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS);
        if (response.statusCode() != 200) throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
        var result = json.readTree(response.body());
        if (result == null || !result.isObject()) throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
        return result;
    }
}
