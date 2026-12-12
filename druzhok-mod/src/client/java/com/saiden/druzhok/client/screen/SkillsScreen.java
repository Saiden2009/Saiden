package com.saiden.druzhok.client.screen;

import com.saiden.druzhok.entity.CompanionEntity;
import com.saiden.druzhok.entity.Skill;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.text.OrderedText;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;

import java.util.List;

/** Экран друга: уровень, дружба до следующего уровня, сытость, режим, окрас и все навыки. */
public class SkillsScreen extends Screen {
    private static final int PANEL_W = 300;

    private final CompanionEntity companion;

    public SkillsScreen(CompanionEntity companion) {
        super(Text.translatable("screen.druzhok.skills"));
        this.companion = companion;
    }

    @Override
    public boolean shouldPause() {
        return false;
    }

    @Override
    public void tick() {
        if (companion.isRemoved()) close();
    }

    @Override
    public void render(DrawContext ctx, int mouseX, int mouseY, float delta) {
        super.render(ctx, mouseX, mouseY, delta);
        int left = (width - PANEL_W) / 2;
        int top = Math.max(10, height / 2 - 120);
        int bottom = Math.min(height - 10, top + 250);
        ctx.fill(left - 8, top - 8, left + PANEL_W + 8, bottom, 0xD0101010);
        ctx.drawBorder(left - 8, top - 8, PANEL_W + 16, bottom - top + 8, 0xFF8A6A3A);

        int level = companion.getCompanionLevel();
        int y = top;
        ctx.drawTextWithShadow(textRenderer, companion.getDisplayName(), left, y, 0xFFFFD27F);
        Text lvl = Text.translatable("screen.druzhok.level", level);
        ctx.drawTextWithShadow(textRenderer, lvl, left + PANEL_W - textRenderer.getWidth(lvl), y, 0xFFFFFFFF);
        y += 14;

        // дружба
        int friendship = companion.getFriendship();
        int[] t = CompanionEntity.LEVEL_THRESHOLDS;
        int from = t[level - 1];
        int to = level < t.length ? t[level] : from;
        float share = to > from ? (friendship - from) / (float) (to - from) : 1.0f;
        Text friendLabel = level < t.length
                ? Text.translatable("screen.druzhok.friendship", friendship, to)
                : Text.translatable("screen.druzhok.friendship_max", friendship);
        y = bar(ctx, left, y, friendLabel, share, 0xFFE0607E);

        // сытость
        int hunger = companion.getSyncedHunger();
        y = bar(ctx, left, y, Text.translatable("screen.druzhok.hunger", hunger), hunger / 20.0f, 0xFFD9A441);

        Text info = Text.translatable("screen.druzhok.mode", companion.getMode().displayName())
                .append("   ").append(Text.translatable("screen.druzhok.skin", companion.getSkin().displayName()));
        ctx.drawTextWithShadow(textRenderer, info, left, y, 0xFFBBBBBB);
        y += 16;

        ctx.drawTextWithShadow(textRenderer, Text.translatable("screen.druzhok.skills_title"), left, y, 0xFFFFD27F);
        y += 12;
        for (Skill skill : Skill.values()) {
            boolean open = level >= skill.level;
            Text name = Text.literal(open ? "✔ " : "✖ ").append(skill.displayName())
                    .formatted(open ? Formatting.GREEN : Formatting.DARK_GRAY);
            ctx.drawTextWithShadow(textRenderer, name, left, y, 0xFFFFFFFF);
            Text lv = Text.translatable("screen.druzhok.skill_level", skill.level);
            ctx.drawTextWithShadow(textRenderer, lv, left + PANEL_W - textRenderer.getWidth(lv), y,
                    open ? 0xFF77AA77 : 0xFF666666);
            y += 10;
            List<OrderedText> desc = textRenderer.wrapLines(skill.description(), PANEL_W - 12);
            for (OrderedText line : desc) {
                ctx.drawTextWithShadow(textRenderer, line, left + 12, y, open ? 0xFFAAAAAA : 0xFF555555);
                y += 9;
            }
            y += 1;
            if (y > bottom - 10) break;
        }
    }

    private int bar(DrawContext ctx, int x, int y, Text label, float share, int color) {
        ctx.drawTextWithShadow(textRenderer, label, x, y, 0xFFFFFFFF);
        y += 10;
        ctx.fill(x, y, x + PANEL_W, y + 5, 0xFF303030);
        ctx.fill(x, y, x + Math.round(PANEL_W * Math.max(0, Math.min(1, share))), y + 5, color);
        return y + 10;
    }

    public static void open(MinecraftClient client) {
        CompanionEntity c = CompanionPicker.pick(client);
        if (c == null) {
            if (client.player != null) client.player.sendMessage(Text.translatable("command.druzhok.none"), true);
            return;
        }
        client.setScreen(new SkillsScreen(c));
    }
}
