package com.saiden.druzhok.client.face;

import java.util.Locale;

/**
 * Выражения лица Бори: положение и наклон век, размер зрачка, взгляд вверх-вниз и «щель» кошачьего зрачка.
 * Числа — из мода «Мой Боря» (DoNila, с разрешения автора).
 *
 * <p>Веки — доля высоты глаза в процентах (сверху и снизу), наклон — в градусах.</p>
 */
public enum Expression {
    CALM("обычный", 6, 0, 4, 0, 6, 0, 4, 0, 1.0f, 0, 0),
    SQUINT("прищур", 6 + 21.6f, 0, 4 + 14.4f, 0, 6 + 21.6f, 0, 4 + 14.4f, 0, 1.0f, 0, 0),
    CAT("кошачий", 6, 0, 4, 0, 6, 0, 4, 0, 1.0f, 0, 1.0f),
    SCARED("испуг", -2, 1.2f, -2, 0, -2, -1.2f, -2, 0, 0.628f, -1.1f, 0),
    SURPRISE("удивление", -2, 0, -2, 0, -2, 0, -2, 0, 1.35f, 0, 0),
    STRONG_SQUINT("сильный прищур", 6 + 43.2f, 0, 4 + 28.8f, 0, 6 + 43.2f, 0, 4 + 28.8f, 0, 1.0f, 0, 0),
    QUESTION("вопрос", 8.7f, 0, 14, -1.1f, 22, -10, 12, 4, 1.0f, 0, 0),
    JOY("радость", 4, 0, 29, -1, 4, 0, 29, 1, 0.917f, 6, 0),
    BRAVE("не испугался", 12, 0, 18, 0, 12, 0, 18, 0, 1.0f, 0, 0),
    ANGER("злость", 44, 24, 12, -6, 44, -24, 12, 6, 0.74242425f, -17, 0),
    SAD("грусть", 18.8f, -8.2f, 10, 0, 18.8f, 8.2f, 10, 0, 0.945f, -35, 0),
    HURT("обида", 34, 14, 28, -6, 34, -14, 28, 6, 0.84f, -10, 0),
    DISPLEASED("недовольный", 44.3f, 8.4f, 14, -2, 44.3f, -8.4f, 14, 2, 0.93f, 0, 0),
    WARY("настороженный", 13, 9, 11, -1.5f, 13, -9, 11, 1.5f, 0.9f, 0, 0),
    FEAR("страх", -2, 1.2f, -2, 0, -2, -1.2f, -2, 0, 0.759f, -1.1f, 0.781f),
    HUNT("охотничий", 5, 0, -2, 0, 5, 0, -2, 0, 1.3f, 1.0f, 1.025f);

    public final String name;
    /** Левое верхнее, наклон, левое нижнее, наклон, правое верхнее, наклон, правое нижнее, наклон. */
    public final float[] lids;
    public final float pupilScale;
    /** Смещение зрачка вверх (минус — вниз) в единицах холста. */
    public final float pupilUp;
    public final float slit;

    Expression(String name, float lu, float lut, float ld, float ldt, float ru, float rut, float rd, float rdt,
               float pupilScale, float pupilUp, float slit) {
        this.name = name;
        this.lids = new float[]{lu, lut, ld, ldt, ru, rut, rd, rdt};
        this.pupilScale = pupilScale;
        this.pupilUp = pupilUp;
        this.slit = slit;
    }

    public static Expression byName(String name) {
        if (name == null) return CALM;
        String n = name.trim().toLowerCase(Locale.ROOT);
        if (n.equals("охота")) return HUNT;
        for (Expression e : values()) {
            if (e.name.equals(n)) return e;
        }
        return CALM;
    }
}
