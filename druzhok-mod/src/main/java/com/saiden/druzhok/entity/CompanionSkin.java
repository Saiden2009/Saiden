package com.saiden.druzhok.entity;

import com.saiden.druzhok.Druzhok;
import net.minecraft.text.Text;
import net.minecraft.util.Identifier;

/**
 * Внешность Дружка. Чёрный кот и его лицо — из «Моего Бори» (DoNila, с разрешения автора),
 * окрасы — из MIT-аддона «Боря: Живой напарник». CLASSIC — прежний Дружок с нарисованными глазами.
 */
public enum CompanionSkin {
    BLACK("black", "borya", true),
    GINGER("ginger", "borya_color_1", true),
    WHITE("white", "borya_color_2", true),
    GRAY("gray", "borya_color_3", true),
    BROWN("brown", "borya_color_4", true),
    BLUE("blue", "borya_color_5", true),
    CLASSIC("classic", "companion", false);

    public final String key;
    public final Identifier texture;
    /** Рисовать ли живые глаза поверх головы. */
    public final boolean livingFace;

    CompanionSkin(String key, String texture, boolean livingFace) {
        this.key = key;
        this.texture = Druzhok.id("textures/entity/" + texture + ".png");
        this.livingFace = livingFace;
    }

    public Text displayName() {
        return Text.translatable("skin.druzhok." + key);
    }

    public static CompanionSkin byIndex(int index) {
        CompanionSkin[] all = values();
        return index >= 0 && index < all.length ? all[index] : BLACK;
    }

    public static CompanionSkin byKey(String key) {
        for (CompanionSkin s : values()) {
            if (s.key.equals(key)) return s;
        }
        return BLACK;
    }
}
