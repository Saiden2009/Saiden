package com.saiden.druzhok.client;

import net.minecraft.text.Text;
import org.jetbrains.annotations.Nullable;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Текущие реплики над головами Дружков (на клиенте). */
public final class SpeechBubbles {
    private record Bubble(Text text, long expiresAt) {
    }

    private static final Map<Integer, Bubble> BUBBLES = new ConcurrentHashMap<>();

    private SpeechBubbles() {
    }

    public static void show(int entityId, Text text, int durationMs) {
        BUBBLES.put(entityId, new Bubble(text, System.currentTimeMillis() + durationMs));
    }

    @Nullable
    public static Text get(int entityId) {
        Bubble bubble = BUBBLES.get(entityId);
        if (bubble == null) return null;
        if (System.currentTimeMillis() > bubble.expiresAt()) {
            BUBBLES.remove(entityId);
            return null;
        }
        return bubble.text();
    }

    public static void clear() {
        BUBBLES.clear();
    }
}
