package com.saiden.druzhok.speech;

import com.saiden.druzhok.entity.CompanionEntity;
import com.saiden.druzhok.network.SpeechPayload;
import net.fabricmc.fabric.api.networking.v1.PlayerLookup;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;

/** Показывает реплики облачком всем, кто видит Дружка, и при желании дублирует хозяину в чат. */
public final class Speech {
    private Speech() {
    }

    public static void say(CompanionEntity companion, Text text, boolean toOwnerChat) {
        if (!(companion.getWorld() instanceof ServerWorld)) return;
        int length = text.getString().length();
        int duration = Math.min(10_000, 3_000 + length * 70);
        SpeechPayload payload = new SpeechPayload(companion.getId(), text, duration);
        for (ServerPlayerEntity player : PlayerLookup.tracking(companion)) {
            if (ServerPlayNetworking.canSend(player, SpeechPayload.ID)) {
                ServerPlayNetworking.send(player, payload);
            }
        }
        if (toOwnerChat && companion.getOwner() instanceof ServerPlayerEntity owner) {
            owner.sendMessage(Text.empty()
                    .append(Text.literal("<").append(companion.getDisplayName()).append("> ")
                            .formatted(Formatting.GOLD))
                    .append(text), false);
        }
    }
}
