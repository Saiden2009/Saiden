package com.saiden.druzhok.speech;

import net.minecraft.text.MutableText;
import net.minecraft.text.Text;
import net.minecraft.util.math.random.Random;

/** Темы реплик Дружка. Файл сгенерирован скриптом реплик — число вариантов совпадает с lang-файлами. */
public enum Topic {
    GREET("greet", 4),
    HELLO("hello", 4),
    HUNGRY("hungry", 5),
    STARVING("starving", 4),
    EAT("eat", 3),
    FED("fed", 4),
    GIFT_LOVE("gift_love", 3),
    GIFT_DISLIKE("gift_dislike", 3),
    GIFT_THANKS("gift_thanks", 3),
    HURT_BY_OWNER("hurt_by_owner", 4),
    LOW_HEALTH("low_health", 3),
    LEVEL_UP("level_up", 3),
    FIGHT_START("fight_start", 5),
    KILL("kill", 4),
    ORE_FOUND("ore_found", 3),
    NIGHT("night", 4),
    MORNING("morning", 3),
    RAIN("rain", 3),
    SLEEP("sleep", 3),
    HOME_SET("home_set", 3),
    HOME_GO("home_go", 3),
    RESPAWN("respawn", 3),
    IDLE("idle", 6),
    SHARE_FOOD("share_food", 3),
    ARMOR_NEW("armor_new", 3),
    CREEPER_WARN("creeper_warn", 3),
    OWNER_LOW_HEALTH("owner_low_health", 3),
    ORDER_FOLLOW("order_follow", 3),
    ORDER_STAY("order_stay", 3),
    ORDER_GUARD("order_guard", 3),
    ORDER_WORK("order_work", 3),
    ORDER_LOCKED("order_locked", 2),
    ORDER_NO_HOME("order_no_home", 1),
    CHAT_HELLO("chat_hello", 4),
    CHAT_MOOD_GOOD("chat_mood_good", 3),
    CHAT_MOOD_HUNGRY("chat_mood_hungry", 2),
    CHAT_MOOD_HURT("chat_mood_hurt", 2),
    CHAT_THANKS("chat_thanks", 3),
    CHAT_LIKE("chat_like", 2),
    CHAT_LIKE_SECRET("chat_like_secret", 2),
    CHAT_UNKNOWN("chat_unknown", 5);

    public final String key;
    public final int variants;

    Topic(String key, int variants) {
        this.key = key;
        this.variants = variants;
    }

    public MutableText line(Random random, Object... args) {
        int index = 1 + random.nextInt(variants);
        return Text.translatable("line.druzhok." + key + "." + index, args);
    }
}
