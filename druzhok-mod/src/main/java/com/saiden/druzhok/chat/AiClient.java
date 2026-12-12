package com.saiden.druzhok.chat;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.CompletableFuture;

/** Асинхронный запрос к OpenAI-совместимому /chat/completions. Не блокирует сервер. */
public final class AiClient {
    private static final HttpClient HTTP = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

    private AiClient() {
    }

    public record Message(String role, String content) {
    }

    public static CompletableFuture<String> chat(AiConfig cfg, List<Message> messages) {
        JsonObject body = new JsonObject();
        body.addProperty("model", cfg.model);
        JsonArray array = new JsonArray();
        for (Message m : messages) {
            JsonObject o = new JsonObject();
            o.addProperty("role", m.role());
            o.addProperty("content", m.content());
            array.add(o);
        }
        body.add("messages", array);
        body.addProperty("max_tokens", cfg.maxTokens);
        body.addProperty("temperature", cfg.temperature);
        body.addProperty("stream", false);

        HttpRequest.Builder request = HttpRequest.newBuilder(URI.create(cfg.apiUrl.trim()))
                .timeout(Duration.ofSeconds(Math.max(5, cfg.timeoutSeconds)))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body.toString(), StandardCharsets.UTF_8));
        if (cfg.apiKey != null && !cfg.apiKey.isBlank()) {
            request.header("Authorization", "Bearer " + cfg.apiKey.trim());
        }
        return HTTP.sendAsync(request.build(), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8))
                .thenApply(AiClient::extract);
    }

    private static String extract(HttpResponse<String> response) {
        if (response.statusCode() / 100 != 2) {
            String b = response.body() == null ? "" : response.body();
            throw new IllegalStateException("HTTP " + response.statusCode() + ": "
                    + b.substring(0, Math.min(200, b.length())));
        }
        JsonObject root = JsonParser.parseString(response.body()).getAsJsonObject();
        JsonArray choices = root.getAsJsonArray("choices");
        if (choices == null || choices.isEmpty()) throw new IllegalStateException("пустой ответ");
        JsonObject message = choices.get(0).getAsJsonObject().getAsJsonObject("message");
        JsonElement content = message == null ? null : message.get("content");
        if (content == null || content.isJsonNull()) throw new IllegalStateException("нет текста в ответе");
        return content.getAsString().trim();
    }
}
