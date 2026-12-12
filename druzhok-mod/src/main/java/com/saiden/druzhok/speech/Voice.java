package com.saiden.druzhok.speech;

import com.saiden.druzhok.Druzhok;
import com.saiden.druzhok.entity.CompanionEntity;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvent;
import net.minecraft.sound.SoundEvents;
import net.minecraft.util.Identifier;

import java.util.Collection;

/** Голос кота к реплике: звуки из «Моего Бори» (DoNila, с разрешения автора). */
public final class Voice {
    public static final SoundEvent CALM = register("voice.calm");
    public static final SoundEvent MAD = register("voice.mad");
    public static final SoundEvent PURR = register("voice.purr");

    private Voice() {
    }

    public static void init() {
        // загрузка класса регистрирует звуки
    }

    private static SoundEvent register(String name) {
        Identifier id = Druzhok.id(name);
        return Registry.register(Registries.SOUND_EVENT, id, SoundEvent.of(id));
    }

    /** Сказать «голосом»: настроение реплики («спокойно», «ворчит», «урон»…) и её повадки. */
    public static void play(CompanionEntity companion, String voice, Collection<String> manners) {
        if (!companion.getSkin().livingFace || companion.isSilent()) return;
        SoundEvent sound;
        if (manners.contains("мурчит")) {
            sound = PURR;
        } else if (voice.startsWith("урон")) {
            sound = SoundEvents.ENTITY_CAT_HURT;
        } else if (voice.equals("ворчит") || voice.equals("злой")) {
            sound = MAD;
        } else {
            sound = CALM;
        }
        companion.getWorld().playSoundFromEntity(null, companion, sound, SoundCategory.NEUTRAL, 0.8f,
                0.95f + companion.getRandom().nextFloat() * 0.1f);
    }
}
