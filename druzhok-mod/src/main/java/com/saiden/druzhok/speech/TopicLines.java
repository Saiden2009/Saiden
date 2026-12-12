package com.saiden.druzhok.speech;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/** Какие файлы реплик Бори подходят к темам Дружка. Темы без записи говорят только своими строками. */
public final class TopicLines {
    private static final Map<Topic, List<String>> MAP = new EnumMap<>(Topic.class);

    static {
        MAP.put(Topic.GREET, List.of("first_meet"));
        MAP.put(Topic.HELLO, List.of("follow_long_way"));
        MAP.put(Topic.HUNGRY, List.of("hunger_ask", "hunger_remind"));
        MAP.put(Topic.STARVING, List.of("hunger_remind", "hunger_long_waited"));
        MAP.put(Topic.FED, List.of("hunger_thanks", "hunger_unasked_thanks"));
        MAP.put(Topic.GIFT_THANKS, List.of("gift_many"));
        MAP.put(Topic.FIGHT_START, List.of("fight_start", "foe_seen"));
        MAP.put(Topic.KILL, List.of("fight_won"));
        MAP.put(Topic.ORE_FOUND, List.of("mine_ore_seen"));
        MAP.put(Topic.NIGHT, List.of("moon", "goodnight"));
        MAP.put(Topic.MORNING, List.of("morning"));
        MAP.put(Topic.RAIN, List.of("rain_start"));
        MAP.put(Topic.SLEEP, List.of("goodnight", "tired"));
        MAP.put(Topic.HOME_SET, List.of("home_start"));
        MAP.put(Topic.HOME_GO, List.of("go_home"));
        MAP.put(Topic.RESPAWN, List.of("woke_faint"));
        MAP.put(Topic.IDLE, List.of("thought"));
        MAP.put(Topic.SHARE_FOOD, List.of("hunger_give_own"));
        MAP.put(Topic.ARMOR_NEW, List.of("fight_gear_got"));
        MAP.put(Topic.CREEPER_WARN, List.of("foe_creeper", "foe_warn"));
        MAP.put(Topic.ORDER_FOLLOW, List.of("follow_me"));
        MAP.put(Topic.HURT_BY_OWNER, List.of("woke_hit"));
    }

    private TopicLines() {
    }

    public static List<String> groupsFor(Topic topic) {
        return MAP.getOrDefault(topic, List.of());
    }
}
