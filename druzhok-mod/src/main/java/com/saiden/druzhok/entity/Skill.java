package com.saiden.druzhok.entity;

import net.minecraft.text.Text;

/** Навыки, открывающиеся по мере роста уровня дружбы. */
public enum Skill {
    COMPANION(1, "companion"),   // следует, сидит, защищает хозяина
    COLLECTOR(2, "collector"),   // подбирает предметы, сам нападает на монстров
    WORKER(3, "worker"),         // режимы работы: шахта, лес, ферма
    TOUGH(4, "tough"),           // быстрая регенерация
    GUARDIAN(5, "guardian"),     // режим охраны территории
    SWIFT(6, "swift"),           // быстрые ноги
    HEALER(7, "healer"),         // лечит хозяина
    NIGHT_EYES(8, "night_eyes"), // ночное зрение хозяину в темноте
    MASTER(9, "master"),         // работает вдвое быстрее
    BEST_FRIEND(10, "best_friend"); // спасает хозяина при низком здоровье

    public final int level;
    public final String key;

    Skill(int level, String key) {
        this.level = level;
        this.key = key;
    }

    public Text displayName() {
        return Text.translatable("skill.druzhok." + key);
    }

    public Text description() {
        return Text.translatable("skill.druzhok." + key + ".desc");
    }
}
