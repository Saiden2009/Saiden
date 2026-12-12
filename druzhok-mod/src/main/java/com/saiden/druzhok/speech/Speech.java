package com.saiden.druzhok.speech;

import com.saiden.druzhok.entity.CompanionEntity;
import com.saiden.druzhok.network.SpeechPayload;
import net.fabricmc.fabric.api.networking.v1.PlayerLookup;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import org.jetbrains.annotations.Nullable;

import java.util.Locale;

/**
 * Показывает реплики облачком всем, кто видит Дружка, и при желании дублирует хозяину в чат.
 * Русскоязычные игроки получают реплику Бори (если она подобрана), остальные — переводимую строку Дружка.
 */
public final class Speech {
    public static final String DEFAULT_EMOTION = "обычный";
    public static final String DEFAULT_VOICE = "спокойно";

    private Speech() {
    }

    public static void say(CompanionEntity companion, Text text, boolean toOwnerChat) {
        say(companion, text, null, toOwnerChat);
    }

    /**
     * @param fallback переводимая реплика; если null, реплику увидят только русскоязычные игроки
     * @param borya    реплика Бори или null
     */
    public static void say(CompanionEntity companion, @Nullable Text fallback, @Nullable BoryaLines.Picked borya,
                           boolean toOwnerChat) {
        say(companion, fallback, borya, toOwnerChat, DEFAULT_EMOTION);
    }

    public static void say(CompanionEntity companion, @Nullable Text fallback, @Nullable BoryaLines.Picked borya,
                           boolean toOwnerChat, String fallbackEmotion) {
        if (!(companion.getWorld() instanceof ServerWorld)) return;
        if (fallback == null && borya == null) return;
        String emotion = borya != null ? borya.emotion() : fallbackEmotion;
        String voice = borya != null ? borya.voice() : DEFAULT_VOICE;
        boolean toYou = borya != null && borya.toYou();
        java.util.List<String> manners = borya != null ? java.util.List.copyOf(borya.manners()) : java.util.List.of();
        Text boryaText = borya != null ? Text.literal(borya.text()) : null;

        for (ServerPlayerEntity player : PlayerLookup.tracking(companion)) {
            Text text = pickFor(player, fallback, boryaText);
            if (text == null || !ServerPlayNetworking.canSend(player, SpeechPayload.ID)) continue;
            ServerPlayNetworking.send(player, new SpeechPayload(companion.getId(), text, duration(text),
                    emotion, voice, toYou, manners));

        }
        Voice.play(companion, voice, manners);
        if (toOwnerChat && companion.getOwner() instanceof ServerPlayerEntity owner) {
            Text text = pickFor(owner, fallback, boryaText);
            if (text != null) {
                owner.sendMessage(Text.empty()
                        .append(Text.literal("<").append(companion.getDisplayName()).append("> ")
                                .formatted(Formatting.GOLD))
                        .append(text), false);
            }
        }
    }

    @Nullable
    private static Text pickFor(ServerPlayerEntity player, @Nullable Text fallback, @Nullable Text borya) {
        if (borya != null && speaksRussian(player)) return borya;
        return fallback;
    }

    public static boolean speaksRussian(ServerPlayerEntity player) {
        String lang = player.getClientOptions().language();
        if (lang == null) return false;
        lang = lang.toLowerCase(Locale.ROOT);
        return lang.startsWith("ru");
    }

    private static int duration(Text text) {
        int length = text.getString().length();
        return Math.min(10_000, 3_000 + length * 70);
    }
}
