package com.saiden.druzhok.network;

import com.saiden.druzhok.Druzhok;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.text.Text;
import net.minecraft.text.TextCodecs;

import java.util.ArrayList;
import java.util.List;

/**
 * Реплика над головой Дружка: id сущности, текст, время показа в мс,
 * эмоция лица («радость», «грусть»…), голос («спокойно», «ворчит»…), смотрит ли он на игрока
 * и повадки из реплик Бори («вена», «мурчит», «не моргает»…).
 */
public record SpeechPayload(int entityId, Text text, int durationMs, String emotion, String voice, boolean toYou,
                            List<String> manners) implements CustomPayload {
    public static final CustomPayload.Id<SpeechPayload> ID = new CustomPayload.Id<>(Druzhok.id("speech"));
    public static final PacketCodec<RegistryByteBuf, SpeechPayload> CODEC =
            PacketCodec.of(SpeechPayload::write, SpeechPayload::read);

    private void write(RegistryByteBuf buf) {
        buf.writeVarInt(entityId);
        TextCodecs.REGISTRY_PACKET_CODEC.encode(buf, text);
        buf.writeVarInt(durationMs);
        buf.writeString(emotion);
        buf.writeString(voice);
        buf.writeBoolean(toYou);
        buf.writeVarInt(manners.size());
        for (String m : manners) buf.writeString(m);
    }

    private static SpeechPayload read(RegistryByteBuf buf) {
        int id = buf.readVarInt();
        Text text = TextCodecs.REGISTRY_PACKET_CODEC.decode(buf);
        int duration = buf.readVarInt();
        String emotion = buf.readString();
        String voice = buf.readString();
        boolean toYou = buf.readBoolean();
        int count = Math.min(16, buf.readVarInt());
        List<String> manners = new ArrayList<>(count);
        for (int i = 0; i < count; i++) manners.add(buf.readString());
        return new SpeechPayload(id, text, duration, emotion, voice, toYou, List.copyOf(manners));
    }

    @Override
    public Id<? extends CustomPayload> getId() {
        return ID;
    }
}
