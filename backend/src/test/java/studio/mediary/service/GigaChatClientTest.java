package studio.mediary.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class GigaChatClientTest {
    @Test
    void exchangesKeyAndReusesRenewedToken() throws Exception {
        var json = new ObjectMapper();
        var authCalls = new AtomicInteger();
        var chatCalls = new AtomicInteger();
        var server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/auth", exchange -> {
            boolean valid = "Basic test-key".equals(exchange.getRequestHeaders().getFirst("Authorization"))
                    && exchange.getRequestHeaders().getFirst("RqUID") != null
                    && "scope=GIGACHAT_API_PERS".equals(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            var bytes = json.writeValueAsBytes(Map.of("access_token", "token-" + authCalls.incrementAndGet(),
                    "expires_at", System.currentTimeMillis() + 1800000));
            exchange.sendResponseHeaders(valid ? 200 : 400, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        server.createContext("/chat", exchange -> {
            var payload = json.readTree(exchange.getRequestBody());
            int call = chatCalls.incrementAndGet();
            boolean valid = "GigaChat-2".equals(payload.path("model").asText())
                    && ("Bearer token-" + authCalls.get()).equals(exchange.getRequestHeaders().getFirst("Authorization"));
            var bytes = json.writeValueAsBytes(Map.of("choices",List.of(Map.of("message",Map.of("content","ok")))));
            exchange.sendResponseHeaders(!valid ? 400 : call == 1 ? 401 : 200, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
        server.start();
        try {
            URI base = URI.create("http://127.0.0.1:" + server.getAddress().getPort());
            var client = new GigaChatClient(json,"test-key",base.resolve("/auth"),base.resolve("/chat"));
            var messages = List.of(Map.of("role","user","content","transcript"));
            assertEquals("ok",client.complete(messages));
            assertEquals("ok",client.complete(messages));
            assertEquals(2,authCalls.get());
            assertEquals(3,chatCalls.get());
        } finally {
            server.stop(0);
        }
    }
}
