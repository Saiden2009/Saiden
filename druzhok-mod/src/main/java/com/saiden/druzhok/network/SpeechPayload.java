package com.saiden.druzhok.network;

import com.saiden.druzhok.Druzhok;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.codec.PacketCodecs;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.text.Text;
import net.minecraft.text.TextCodecs;

/**
 * Реплика над головой Дружка: id сущности, текст, время показа в мс,
 * эмоция лица («радость», «грусть»…), голос («спокойно», «ворчит»…) и смотрит ли он на игрока.
 */
public record SpeechPayload(int entityId, Text text, int durationMs, String emotion, String voice, boolean toYou)
        implements CustomPayload {
    public static final CustomPayload.Id<SpeechPayload> ID = new CustomPayload.Id<>(Druzhok.id("speech"));
    public static final PacketCodec<RegistryByteBuf, SpeechPayload> CODEC = PacketCodec.tuple(
            PacketCodecs.VAR_INT, SpeechPayload::entityId,
            TextCodecs.REGISTRY_PACKET_CODEC, SpeechPayload::text,
            PacketCodecs.VAR_INT, SpeechPayload::durationMs,
            PacketCodecs.STRING, SpeechPayload::emotion,
            PacketCodecs.STRING, SpeechPayload::voice,
            PacketCodecs.BOOL, SpeechPayload::toYou,
            SpeechPayload::new);

    @Override
    public Id<? extends CustomPayload> getId() {
        return ID;
    }
}
