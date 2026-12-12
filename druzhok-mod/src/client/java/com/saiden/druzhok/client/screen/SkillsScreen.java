package com.saiden.druzhok.client.screen;

import com.saiden.druzhok.entity.Branch;
import com.saiden.druzhok.entity.Branches;
import com.saiden.druzhok.entity.CompanionEntity;
import com.saiden.druzhok.entity.Perk;
import com.saiden.druzhok.entity.Skill;
import com.saiden.druzhok.network.OrderPayload;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.gui.widget.ButtonWidget;
import net.minecraft.item.ItemStack;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.text.OrderedText;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;

import java.util.List;

/** Экран друга: вкладка «Дружба» (уровень, сытость, навыки) и вкладки веток с улучшениями. */
public class SkillsScreen extends Screen {
    private static final int PANEL_W = 300;

    private static final int ROW_H = 34;
    private static int lastTab;

    private final CompanionEntity companion;
    /** 0 — дружба, 1.. — ветки. */
    private int tab = lastTab;
    private int left;
    private int top;
    private int perksTop;

    public SkillsScreen(CompanionEntity companion) {
        super(Text.translatable("screen.druzhok.skills"));
        this.companion = companion;
    }

    @Override
    protected void init() {
        left = (width - PANEL_W) / 2;
        top = Math.max(28, height / 2 - 120);
        int tabs = 1 + Branch.values().length;
        int w = (PANEL_W + 16) / tabs;
        for (int i = 0; i < tabs; i++) {
            final int index = i;
            Text label = i == 0 ? Text.translatable("screen.druzhok.tab_friend") : Branch.values()[i - 1].displayName();
            addDrawableChild(ButtonWidget.builder(label, b -> {
                tab = index;
                lastTab = index;
                clearAndInit();
            }).dimensions(left - 8 + i * w, top - 30, w - 2, 18).build()).active = i != tab;
        }
        if (tab > 0) {
            Branch branch = Branch.values()[tab - 1];
            addDrawableChild(ButtonWidget.builder(Text.translatable("screen.druzhok.reset"), b -> send("reset:" + branch.key))
                    .dimensions(left + PANEL_W - 70, Math.min(height - 24, top + 250), 70, 16).build());
        }
    }

    private void send(String tag) {
        ClientPlayNetworking.send(new OrderPayload(companion.getId(), tag));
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
        int bottom = Math.min(height - 28, top + 246);
        renderBackground(ctx, mouseX, mouseY, delta);
        ctx.fill(left - 8, top - 8, left + PANEL_W + 8, bottom, 0xD0101010);
        ctx.drawBorder(left - 8, top - 8, PANEL_W + 16, bottom - top + 8, 0xFF8A6A3A);
        for (var child : children()) {
            if (child instanceof net.minecraft.client.gui.Drawable d) d.render(ctx, mouseX, mouseY, delta);
        }
        if (tab > 0) {
            renderBranch(ctx, Branch.values()[tab - 1], mouseX, mouseY, bottom);
            return;
        }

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

    private void renderBranch(DrawContext ctx, Branch branch, int mouseX, int mouseY, int bottom) {
        Branches b = companion.getBranches();
        int level = b.level(branch);
        int y = top;
        ctx.drawTextWithShadow(textRenderer, branch.displayName(), left, y, 0xFFFFD27F);
        Text lvl = Text.translatable("screen.druzhok.branch_level", level, Branch.MAX_LEVEL);
        ctx.drawTextWithShadow(textRenderer, lvl, left + PANEL_W - textRenderer.getWidth(lvl), y, 0xFFFFFFFF);
        y += 12;
        int cost = branch.cost(level);
        Text xpLabel = cost > 0 ? Text.translatable("screen.druzhok.branch_xp", b.xp(branch), cost)
                : Text.translatable("screen.druzhok.branch_max");
        y = bar(ctx, left, y, xpLabel, cost > 0 ? b.xp(branch) / (float) cost : 1.0f, 0xFF6FB3E0);
        Text points = Text.translatable("screen.druzhok.branch_points", b.points(branch));
        ctx.drawTextWithShadow(textRenderer, points, left, y, b.points(branch) > 0 ? 0xFF77FF77 : 0xFF999999);
        Text how = Text.translatable("screen.druzhok.branch_how." + branch.key);
        ctx.drawTextWithShadow(textRenderer, how, left + PANEL_W - textRenderer.getWidth(how), y, 0xFF777777);
        y += 14;
        perksTop = y;
        Perk hovered = null;
        for (Perk perk : perksOf(branch)) {
            if (y + ROW_H > bottom) break;
            boolean has = b.has(perk);
            Branches.Refusal why = b.canTake(perk);
            boolean hover = mouseX >= left - 4 && mouseX < left + PANEL_W + 4 && mouseY >= y - 2 && mouseY < y + ROW_H - 4;
            if (hover) hovered = perk;
            int bg = has ? 0x40306030 : why == Branches.Refusal.OK ? (hover ? 0x60406080 : 0x40304060) : 0x20202020;
            ctx.fill(left - 4, y - 2, left + PANEL_W + 4, y + ROW_H - 4, bg);
            ctx.drawItem(new ItemStack(perk.icon), left, y + 4);
            int nameColor = has ? 0xFF77DD77 : why == Branches.Refusal.OK ? 0xFFFFFFFF : 0xFF888888;
            ctx.drawTextWithShadow(textRenderer, perk.displayName(), left + 22, y, nameColor);
            Text status = switch (why) {
                case TAKEN -> Text.literal("✔");
                case OK -> Text.translatable("screen.druzhok.perk_take");
                case LOW_LEVEL -> Text.translatable("screen.druzhok.perk_level", perk.level);
                case NEEDS -> Text.translatable("screen.druzhok.perk_needs", perk.requires.displayName());
                case NO_POINTS -> Text.translatable("screen.druzhok.perk_points");
            };
            int sc = why == Branches.Refusal.OK ? 0xFF77FF77 : has ? 0xFF77DD77 : 0xFF886666;
            ctx.drawTextWithShadow(textRenderer, status, left + PANEL_W - textRenderer.getWidth(status), y, sc);
            int ly = y + 10;
            for (OrderedText line : textRenderer.wrapLines(perk.description(), PANEL_W - 24)) {
                if (ly > y + ROW_H - 12) break;
                ctx.drawTextWithShadow(textRenderer, line, left + 22, ly, has ? 0xFFAACCAA : 0xFFAAAAAA);
                ly += 9;
            }
            y += ROW_H;
        }
        if (hovered != null) {
            ctx.drawOrderedTooltip(textRenderer, textRenderer.wrapLines(hovered.joke(), 200), mouseX, mouseY);
        }
    }

    private static List<Perk> perksOf(Branch branch) {
        return java.util.Arrays.stream(Perk.values()).filter(p -> p.branch == branch).toList();
    }

    @Override
    public boolean mouseClicked(double mouseX, double mouseY, int button) {
        if (super.mouseClicked(mouseX, mouseY, button)) return true;
        if (tab > 0 && button == 0) {
            Branch branch = Branch.values()[tab - 1];
            int y = perksTop;
            for (Perk perk : perksOf(branch)) {
                if (mouseX >= left - 4 && mouseX < left + PANEL_W + 4 && mouseY >= y - 2 && mouseY < y + ROW_H - 4) {
                    if (companion.getBranches().canTake(perk) == Branches.Refusal.OK) {
                        send("perk:" + perk.key);
                        if (client != null) {
                            client.getSoundManager().play(net.minecraft.client.sound.PositionedSoundInstance.master(
                                    net.minecraft.sound.SoundEvents.UI_BUTTON_CLICK, 1.0f));
                        }
                    }
                    return true;
                }
                y += ROW_H;
            }
        }
        return false;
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
