package com.saiden.druzhok.client.screen;

import com.saiden.druzhok.entity.CompanionEntity;
import com.saiden.druzhok.entity.CompanionMode;
import com.saiden.druzhok.network.OrderPayload;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.option.KeyBinding;
import net.minecraft.client.util.InputUtil;
import net.minecraft.item.ItemStack;
import net.minecraft.item.Items;
import net.minecraft.text.Text;
import net.minecraft.util.math.MathHelper;
import org.jetbrains.annotations.Nullable;

import java.util.List;

/**
 * Колесо приказов (как колесо у Бори): держи клавишу, наведи мышь на приказ и отпусти —
 * или просто щёлкни по нему.
 */
public class WheelScreen extends Screen {
    private record Choice(String tag, String key, ItemStack icon, @Nullable CompanionMode mode) {
    }

    private static final List<Choice> CHOICES = List.of(
            new Choice("follow", "follow", new ItemStack(Items.LEAD), CompanionMode.FOLLOW),
            new Choice("come", "come", new ItemStack(Items.BELL), null),
            new Choice("stay", "stay", new ItemStack(Items.OAK_STAIRS), CompanionMode.STAY),
            new Choice("guard", "guard", new ItemStack(Items.SHIELD), CompanionMode.GUARD),
            new Choice("mine", "mine", new ItemStack(Items.IRON_PICKAXE), CompanionMode.MINE),
            new Choice("wood", "wood", new ItemStack(Items.IRON_AXE), CompanionMode.WOOD),
            new Choice("farm", "farm", new ItemStack(Items.WHEAT), CompanionMode.FARM),
            new Choice("fish", "fish", new ItemStack(Items.FISHING_ROD), CompanionMode.FISH),
            new Choice("home", "home", new ItemStack(Items.OAK_DOOR), CompanionMode.HOME),
            new Choice("sethome", "sethome", new ItemStack(Items.RED_BED), null),
            new Choice("backpack", "backpack", new ItemStack(Items.CHEST), null));

    private final CompanionEntity companion;
    private final KeyBinding holdKey;
    private boolean keyWasDown = true;
    private int hovered = -1;

    public WheelScreen(CompanionEntity companion, KeyBinding holdKey) {
        super(Text.translatable("screen.druzhok.wheel"));
        this.companion = companion;
        this.holdKey = holdKey;
    }

    @Override
    public boolean shouldPause() {
        return false;
    }

    private int radius() {
        return Math.min(90, Math.min(width, height) / 2 - 30);
    }

    private boolean locked(Choice c) {
        if (c.mode() == null) return false;
        return companion.getCompanionLevel() < c.mode().requiredSkill.level;
    }

    @Override
    public void render(DrawContext ctx, int mouseX, int mouseY, float delta) {
        super.render(ctx, mouseX, mouseY, delta);
        int cx = width / 2;
        int cy = height / 2;
        int r = radius();
        hovered = pickAt(mouseX, mouseY);
        // центр: имя, уровень, текущий режим
        ctx.drawCenteredTextWithShadow(textRenderer, companion.getDisplayName(), cx, cy - 14, 0xFFFFD27F);
        ctx.drawCenteredTextWithShadow(textRenderer,
                Text.translatable("screen.druzhok.level", companion.getCompanionLevel()), cx, cy - 2, 0xFFFFFFFF);
        ctx.drawCenteredTextWithShadow(textRenderer, companion.getMode().displayName(), cx, cy + 10, 0xFFAAAAAA);
        for (int i = 0; i < CHOICES.size(); i++) {
            Choice c = CHOICES.get(i);
            double angle = angleOf(i);
            int x = cx + (int) Math.round(Math.cos(angle) * r);
            int y = cy + (int) Math.round(Math.sin(angle) * r);
            boolean active = c.mode() != null && c.mode() == companion.getMode();
            int bg = i == hovered ? 0xE0FFD27F : active ? 0xC0507F50 : 0xA0202020;
            ctx.fill(x - 14, y - 14, x + 14, y + 14, bg);
            ctx.drawItem(c.icon(), x - 8, y - 8);
            if (locked(c)) ctx.fill(x - 14, y - 14, x + 14, y + 14, 0xA0000000);
        }
        if (hovered >= 0) {
            Choice c = CHOICES.get(hovered);
            Text label = Text.translatable("wheel.druzhok." + c.key());
            if (locked(c)) {
                label = Text.translatable("wheel.druzhok.locked", label, c.mode().requiredSkill.level);
            }
            ctx.drawCenteredTextWithShadow(textRenderer, label, cx, cy + r + 24, 0xFFFFFFFF);
        }
        ctx.drawCenteredTextWithShadow(textRenderer, Text.translatable("screen.druzhok.wheel_hint"),
                cx, height - 20, 0xFF888888);
    }

    private double angleOf(int i) {
        return -Math.PI / 2 + i * (Math.PI * 2 / CHOICES.size());
    }

    private int pickAt(double mouseX, double mouseY) {
        double dx = mouseX - width / 2.0;
        double dy = mouseY - height / 2.0;
        if (dx * dx + dy * dy < 30 * 30) return -1;
        double angle = Math.atan2(dy, dx) + Math.PI / 2;
        double step = Math.PI * 2 / CHOICES.size();
        int i = (int) Math.floor(MathHelper.floorMod(angle + step / 2, Math.PI * 2) / step);
        return i % CHOICES.size();
    }

    @Override
    public void tick() {
        if (companion.isRemoved() || client == null) {
            close();
            return;
        }
        boolean down = InputUtil.isKeyPressed(client.getWindow().getHandle(),
                net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper.getBoundKeyOf(holdKey).getCode());
        if (keyWasDown && !down) {
            // отпустил клавишу — выбрать то, на что навёл
            if (hovered >= 0) choose(hovered);
            else close();
            return;
        }
        keyWasDown = down;
    }

    @Override
    public boolean mouseClicked(double mouseX, double mouseY, int button) {
        int i = pickAt(mouseX, mouseY);
        if (i >= 0 && button == 0) {
            choose(i);
            return true;
        }
        return super.mouseClicked(mouseX, mouseY, button);
    }

    private void choose(int i) {
        Choice c = CHOICES.get(i);
        if (locked(c)) return;
        ClientPlayNetworking.send(new OrderPayload(companion.getId(), c.tag()));
        if (!c.tag().equals("backpack")) close();
    }

    public static void open(MinecraftClient client, KeyBinding key) {
        CompanionEntity c = CompanionPicker.pick(client);
        if (c == null) {
            if (client.player != null) {
                client.player.sendMessage(Text.translatable("command.druzhok.none"), true);
            }
            return;
        }
        client.setScreen(new WheelScreen(c, key));
    }
}
