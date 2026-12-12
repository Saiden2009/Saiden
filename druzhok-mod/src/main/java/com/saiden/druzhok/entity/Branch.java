package com.saiden.druzhok.entity;

import net.minecraft.text.Text;

/**
 * Ветки умений (по мотивам веток «Мой Боря»): за каждую ветку свой опыт, уровни и очки.
 * Очки тратятся на улучшения ({@link Perk}) в экране друга.
 */
public enum Branch {
    FIGHT("fight", new int[]{20, 30, 45, 65, 90, 120, 160, 210, 270}),
    MINE("mine", new int[]{10, 16, 24, 34, 46, 60, 78, 100, 130}),
    NATURE("nature", new int[]{12, 18, 26, 36, 50, 66, 86, 110, 140});

    public static final int MAX_LEVEL = 10;

    public final String key;
    /** Сколько опыта нужно, чтобы перейти с уровня i+1 на i+2. */
    private final int[] costs;

    Branch(String key, int[] costs) {
        this.key = key;
        this.costs = costs;
    }

    public int cost(int level) {
        return level >= MAX_LEVEL ? 0 : costs[Math.max(0, level - 1)];
    }

    public Text displayName() {
        return Text.translatable("branch.druzhok." + key);
    }

    public static Branch byKey(String key) {
        for (Branch b : values()) if (b.key.equals(key)) return b;
        return null;
    }
}
