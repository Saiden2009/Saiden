package com.saiden.druzhok.entity;

import net.minecraft.item.Item;
import net.minecraft.item.Items;
import net.minecraft.text.Text;
import org.jetbrains.annotations.Nullable;

/** Улучшения в ветках. Каждое стоит одно очко своей ветки. */
public enum Perk {
    // --- бой
    SWEEP("sweep", Branch.FIGHT, 1, null, Items.IRON_SWORD),
    JUMP("jump", Branch.FIGHT, 1, null, Items.RABBIT_FOOT),
    DODGE("dodge", Branch.FIGHT, 1, null, Items.ARROW),
    SHARP("sharp", Branch.FIGHT, 3, SWEEP, Items.GRINDSTONE),
    SAPPER("sapper", Branch.FIGHT, 3, DODGE, Items.GUNPOWDER),
    DRAGON("dragon", Branch.FIGHT, 5, SAPPER, Items.DRAGON_HEAD),
    // --- шахта
    LUCK1("luck1", Branch.MINE, 1, null, Items.RAW_IRON),
    VEIN("vein", Branch.MINE, 2, null, Items.IRON_PICKAXE),
    TORCH("torch", Branch.MINE, 2, null, Items.TORCH),
    LUCK2("luck2", Branch.MINE, 3, LUCK1, Items.RAW_GOLD),
    FINDS("finds", Branch.MINE, 4, VEIN, Items.ENCHANTED_BOOK),
    LUCK3("luck3", Branch.MINE, 5, LUCK2, Items.DIAMOND),
    // --- природа
    TIMBER("timber", Branch.NATURE, 1, null, Items.IRON_AXE),
    GREEN("green", Branch.NATURE, 1, null, Items.WHEAT),
    ANGLER("angler", Branch.NATURE, 2, null, Items.FISHING_ROD),
    SHEPHERD("shepherd", Branch.NATURE, 2, null, Items.SHEARS),
    SEA_LUCK("sea_luck", Branch.NATURE, 4, ANGLER, Items.NAUTILUS_SHELL);

    public final String key;
    public final Branch branch;
    /** Какой уровень ветки нужен. */
    public final int level;
    @Nullable
    public final Perk requires;
    public final Item icon;

    Perk(String key, Branch branch, int level, @Nullable Perk requires, Item icon) {
        this.key = key;
        this.branch = branch;
        this.level = level;
        this.requires = requires;
        this.icon = icon;
    }

    public Text displayName() {
        return Text.translatable("perk.druzhok." + key);
    }

    public Text description() {
        return Text.translatable("perk.druzhok." + key + ".desc");
    }

    public Text joke() {
        return Text.translatable("perk.druzhok." + key + ".joke");
    }

    @Nullable
    public static Perk byKey(String key) {
        for (Perk p : values()) if (p.key.equals(key)) return p;
        return null;
    }
}
