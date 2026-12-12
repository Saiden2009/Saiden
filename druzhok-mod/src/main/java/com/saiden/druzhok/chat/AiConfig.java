package com.saiden.druzhok.chat;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.saiden.druzhok.Druzhok;
import net.fabricmc.loader.api.FabricLoader;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

/**
 * Настройки живого общения через нейросеть (config/druzhok-ai.json на сервере).
 * Подходит любой OpenAI-совместимый сервис: локальная Ollama, Groq, OpenRouter, OpenAI, Gemini и т.д.
 * По умолчанию выключено — без нейросети Дружок отвечает встроенными фразами.
 */
public class AiConfig {
    private static final Gson GSON = new GsonBuilder().setPrettyPrinting().disableHtmlEscaping().create();
    private static AiConfig instance;

    public boolean enabled = false;
    public String apiUrl = "http://localhost:11434/v1/chat/completions";
    public String apiKey = "";
    public String model = "llama3.1";
    public int maxTokens = 160;
    public double temperature = 0.8;
    public int timeoutSeconds = 25;
    public int historyTurns = 8;

    public static Path path() {
        return FabricLoader.getInstance().getConfigDir().resolve("druzhok-ai.json");
    }

    public static synchronized AiConfig get() {
        if (instance == null) instance = load();
        return instance;
    }

    private static AiConfig load() {
        Path path = path();
        try {
            if (Files.exists(path)) {
                AiConfig cfg = GSON.fromJson(Files.readString(path, StandardCharsets.UTF_8), AiConfig.class);
                if (cfg != null) return cfg;
            }
        } catch (Exception e) {
            Druzhok.LOGGER.warn("Не удалось прочитать {}: {}", path, e.toString());
        }
        AiConfig cfg = new AiConfig();
        cfg.save();
        return cfg;
    }

    public synchronized void save() {
        try {
            Files.createDirectories(path().getParent());
            Files.writeString(path(), GSON.toJson(this), StandardCharsets.UTF_8);
        } catch (IOException e) {
            Druzhok.LOGGER.warn("Не удалось сохранить {}: {}", path(), e.toString());
        }
    }

    public boolean isReady() {
        return enabled && apiUrl != null && !apiUrl.isBlank() && model != null && !model.isBlank();
    }

    /** Готовые адреса популярных сервисов. Модель можно сменить командой. */
    public boolean applyPreset(String name) {
        switch (name) {
            case "ollama" -> { apiUrl = "http://localhost:11434/v1/chat/completions"; model = "llama3.1"; }
            case "groq" -> { apiUrl = "https://api.groq.com/openai/v1/chat/completions"; model = "llama-3.3-70b-versatile"; }
            case "openrouter" -> { apiUrl = "https://openrouter.ai/api/v1/chat/completions"; model = "meta-llama/llama-3.3-70b-instruct:free"; }
            case "openai" -> { apiUrl = "https://api.openai.com/v1/chat/completions"; model = "gpt-4o-mini"; }
            case "gemini" -> { apiUrl = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"; model = "gemini-2.0-flash"; }
            default -> { return false; }
        }
        return true;
    }
}
