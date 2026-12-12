package com.saiden.druzhok.entity;

import net.minecraft.text.Text;

public enum CompanionMode {
    FOLLOW("follow", Skill.COMPANION),
    STAY("stay", Skill.COMPANION),
    GUARD("guard", Skill.GUARDIAN),
    MINE("mine", Skill.WORKER),
    WOOD("wood", Skill.WORKER),
    FARM("farm", Skill.WORKER),
    FISH("fish", Skill.WORKER),
    HOME("home", Skill.COMPANION);

    public final String key;
    public final Skill requiredSkill;

    CompanionMode(String key, Skill requiredSkill) {
        this.key = key;
        this.requiredSkill = requiredSkill;
    }

    public boolean isWork() {
        return this == MINE || this == WOOD || this == FARM || this == FISH;
    }

    public Text displayName() {
        return Text.translatable("mode.druzhok." + key);
    }

    public static CompanionMode byKey(String key) {
        for (CompanionMode m : values()) {
            if (m.key.equals(key)) return m;
        }
        return FOLLOW;
    }
}
