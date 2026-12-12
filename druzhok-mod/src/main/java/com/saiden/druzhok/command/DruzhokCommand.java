package com.saiden.druzhok.command;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.arguments.StringArgumentType;
import com.mojang.brigadier.context.CommandContext;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import com.saiden.druzhok.chat.AiConfig;
import com.saiden.druzhok.chat.ChatHandler;
import com.saiden.druzhok.chat.Order;
import com.saiden.druzhok.entity.CompanionEntity;
import com.saiden.druzhok.entity.CompanionMode;
import com.saiden.druzhok.entity.Diary;
import com.saiden.druzhok.entity.Skill;
import net.minecraft.server.command.ServerCommandSource;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.text.MutableText;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;

import java.util.List;

import static net.minecraft.server.command.CommandManager.argument;
import static net.minecraft.server.command.CommandManager.literal;

/** /druzhok — управление своими компаньонами (у каждого игрока свои). */
public final class DruzhokCommand {
    private static final double RANGE = 128.0;

    private DruzhokCommand() {
    }

    public static void register(CommandDispatcher<ServerCommandSource> dispatcher) {
        var root = literal("druzhok")
                .executes(DruzhokCommand::info)
                .then(literal("info").executes(DruzhokCommand::info))
                .then(literal("call").executes(DruzhokCommand::call))
                .then(literal("follow").executes(ctx -> setMode(ctx, CompanionMode.FOLLOW)))
                .then(literal("stay").executes(ctx -> setMode(ctx, CompanionMode.STAY)))
                .then(literal("guard").executes(ctx -> setMode(ctx, CompanionMode.GUARD)))
                .then(literal("work")
                        .then(literal("mine").executes(ctx -> setMode(ctx, CompanionMode.MINE)))
                        .then(literal("wood").executes(ctx -> setMode(ctx, CompanionMode.WOOD)))
                        .then(literal("farm").executes(ctx -> setMode(ctx, CompanionMode.FARM)))
                        .then(literal("fish").executes(ctx -> setMode(ctx, CompanionMode.FISH))))
                .then(literal("home")
                        .executes(ctx -> order(ctx, Order.HOME))
                        .then(literal("set").executes(ctx -> order(ctx, Order.SET_HOME)))
                        .then(literal("clear").executes(DruzhokCommand::clearHome)))
                .then(literal("skills").executes(DruzhokCommand::skills))
                .then(literal("diary").executes(DruzhokCommand::diary))
                .then(skinCommand())
                .then(literal("say")
                        .then(argument("text", StringArgumentType.greedyString()).executes(DruzhokCommand::say)))
                .then(literal("ai")
                        .requires(DruzhokCommand::canConfigureAi)
                        .executes(DruzhokCommand::aiStatus)
                        .then(literal("on").executes(ctx -> aiToggle(ctx, true)))
                        .then(literal("off").executes(ctx -> aiToggle(ctx, false)))
                        .then(literal("preset")
                                .then(literal("ollama").executes(ctx -> aiPreset(ctx, "ollama")))
                                .then(literal("groq").executes(ctx -> aiPreset(ctx, "groq")))
                                .then(literal("openrouter").executes(ctx -> aiPreset(ctx, "openrouter")))
                                .then(literal("openai").executes(ctx -> aiPreset(ctx, "openai")))
                                .then(literal("gemini").executes(ctx -> aiPreset(ctx, "gemini"))))
                        .then(literal("url").then(argument("value", StringArgumentType.greedyString())
                                .executes(ctx -> aiSet(ctx, "url"))))
                        .then(literal("key").then(argument("value", StringArgumentType.greedyString())
                                .executes(ctx -> aiSet(ctx, "key"))))
                        .then(literal("model").then(argument("value", StringArgumentType.greedyString())
                                .executes(ctx -> aiSet(ctx, "model")))));
        dispatcher.register(root);
    }

    private static List<CompanionEntity> companions(ServerPlayerEntity player) {
        return player.getServerWorld().getEntitiesByClass(CompanionEntity.class,
                player.getBoundingBox().expand(RANGE), c -> c.isAlive() && c.isOwner(player));
    }

    private static List<CompanionEntity> requireCompanions(CommandContext<ServerCommandSource> ctx)
            throws CommandSyntaxException {
        ServerPlayerEntity player = ctx.getSource().getPlayerOrThrow();
        List<CompanionEntity> list = companions(player);
        if (list.isEmpty()) {
            ctx.getSource().sendError(Text.translatable("command.druzhok.none"));
        }
        return list;
    }

    private static int setMode(CommandContext<ServerCommandSource> ctx, CompanionMode mode)
            throws CommandSyntaxException {
        int changed = 0;
        for (CompanionEntity c : requireCompanions(ctx)) {
            if (c.setMode(mode)) {
                changed++;
                ctx.getSource().sendFeedback(() ->
                        Text.translatable("message.druzhok.mode", c.getDisplayName(), mode.displayName()), false);
            } else {
                ctx.getSource().sendError(Text.translatable("command.druzhok.locked",
                        c.getDisplayName(), mode.requiredSkill.level));
            }
        }
        return changed;
    }

    private static int order(CommandContext<ServerCommandSource> ctx, Order order) throws CommandSyntaxException {
        ServerPlayerEntity player = ctx.getSource().getPlayerOrThrow();
        List<CompanionEntity> list = requireCompanions(ctx);
        for (CompanionEntity c : list) {
            c.executeOrder(order, player, true);
        }
        return list.size();
    }

    private static int clearHome(CommandContext<ServerCommandSource> ctx) throws CommandSyntaxException {
        List<CompanionEntity> list = requireCompanions(ctx);
        for (CompanionEntity c : list) {
            c.clearHome();
        }
        if (!list.isEmpty()) {
            ctx.getSource().sendFeedback(() -> Text.translatable("command.druzhok.home_cleared"), false);
        }
        return list.size();
    }

    private static int call(CommandContext<ServerCommandSource> ctx) throws CommandSyntaxException {
        ServerPlayerEntity player = ctx.getSource().getPlayerOrThrow();
        List<CompanionEntity> list = requireCompanions(ctx);
        for (CompanionEntity c : list) {
            c.requestTeleport(player.getX(), player.getY(), player.getZ());
            c.getNavigation().stop();
            c.setMode(CompanionMode.FOLLOW);
        }
        if (!list.isEmpty()) {
            ctx.getSource().sendFeedback(() -> Text.translatable("command.druzhok.called", list.size()), false);
        }
        return list.size();
    }

    private static int info(CommandContext<ServerCommandSource> ctx) throws CommandSyntaxException {
        List<CompanionEntity> list = requireCompanions(ctx);
        for (CompanionEntity c : list) {
            int level = c.getCompanionLevel();
            int friendship = c.getFriendship();
            Text progress = level >= CompanionEntity.MAX_LEVEL
                    ? Text.translatable("command.druzhok.max_level")
                    : Text.literal(friendship + "/" + CompanionEntity.LEVEL_THRESHOLDS[level]);
            MutableText line = Text.empty()
                    .append(c.getDisplayName().copy().formatted(Formatting.GOLD))
                    .append(Text.literal(" — ").formatted(Formatting.DARK_GRAY))
                    .append(Text.translatable("command.druzhok.info", level, progress, c.getMode().displayName(),
                            Math.round(c.getHealth()), Math.round(c.getMaxHealth()),
                            c.getHunger(), CompanionEntity.MAX_HUNGER));
            ctx.getSource().sendFeedback(() -> line, false);
            Text loves = c.isFavoriteKnown() ? c.getFavoriteFood().getName() : Text.literal("???");
            Text hates = c.isDislikedKnown() ? c.getDislikedFood().getName() : Text.literal("???");
            ctx.getSource().sendFeedback(() -> Text.translatable("command.druzhok.tastes", loves, hates)
                    .formatted(Formatting.GRAY), false);
        }
        return list.size();
    }

    private static int skills(CommandContext<ServerCommandSource> ctx) throws CommandSyntaxException {
        List<CompanionEntity> list = requireCompanions(ctx);
        int level = list.stream().mapToInt(CompanionEntity::getCompanionLevel).max().orElse(0);
        for (Skill skill : Skill.values()) {
            boolean unlocked = level >= skill.level;
            MutableText line = Text.literal((unlocked ? "✔ " : "✘ ") + skill.level + ". ")
                    .formatted(unlocked ? Formatting.GREEN : Formatting.DARK_GRAY)
                    .append(skill.displayName().copy().formatted(unlocked ? Formatting.AQUA : Formatting.GRAY))
                    .append(Text.literal(" — ").formatted(Formatting.DARK_GRAY))
                    .append(skill.description().copy().formatted(Formatting.GRAY));
            ctx.getSource().sendFeedback(() -> line, false);
        }
        return 1;
    }

    private static com.mojang.brigadier.builder.LiteralArgumentBuilder<ServerCommandSource> skinCommand() {
        var node = literal("skin");
        for (com.saiden.druzhok.entity.CompanionSkin skin : com.saiden.druzhok.entity.CompanionSkin.values()) {
            node.then(literal(skin.key).executes(ctx -> {
                List<CompanionEntity> list = requireCompanions(ctx);
                for (CompanionEntity c : list) c.setSkin(skin);
                ctx.getSource().sendFeedback(() -> Text.translatable("command.druzhok.skin", skin.displayName()), false);
                return list.size();
            }));
        }
        return node;
    }

    private static int diary(CommandContext<ServerCommandSource> ctx) throws CommandSyntaxException {
        List<CompanionEntity> list = requireCompanions(ctx);
        for (CompanionEntity c : list) {
            ctx.getSource().sendFeedback(() -> Text.translatable("diary.druzhok.title", c.getDisplayName())
                    .formatted(Formatting.GOLD), false);
            List<Diary.Entry> entries = c.getDiary().entries();
            int from = Math.max(0, entries.size() - 10);
            for (Diary.Entry e : entries.subList(from, entries.size())) {
                ctx.getSource().sendFeedback(() -> Diary.render(e).formatted(Formatting.GRAY), false);
            }
            ctx.getSource().sendFeedback(() -> Text.translatable("command.druzhok.diary_hint")
                    .formatted(Formatting.DARK_GRAY), false);
        }
        return list.size();
    }

    private static int say(CommandContext<ServerCommandSource> ctx) throws CommandSyntaxException {
        ServerPlayerEntity player = ctx.getSource().getPlayerOrThrow();
        String text = StringArgumentType.getString(ctx, "text");
        if (!ChatHandler.onChat(player, text, true)) {
            ctx.getSource().sendError(Text.translatable("command.druzhok.none"));
            return 0;
        }
        return 1;
    }

    // ---------------------------------------------------------------- нейросеть

    /** Настраивать нейросеть может оператор сервера или хозяин одиночного мира. */
    private static boolean canConfigureAi(ServerCommandSource source) {
        if (source.hasPermissionLevel(2)) return true;
        ServerPlayerEntity player = source.getPlayer();
        return player != null && source.getServer().isHost(player.getGameProfile());
    }

    private static int aiStatus(CommandContext<ServerCommandSource> ctx) {
        AiConfig cfg = AiConfig.get();
        String key = cfg.apiKey == null || cfg.apiKey.isBlank() ? "—"
                : "****" + cfg.apiKey.substring(Math.max(0, cfg.apiKey.length() - 4));
        ctx.getSource().sendFeedback(() -> Text.translatable("command.druzhok.ai_status",
                Text.translatable(cfg.enabled ? "options.on" : "options.off"), cfg.apiUrl, cfg.model, key), false);
        ctx.getSource().sendFeedback(() -> Text.translatable("command.druzhok.ai_help")
                .formatted(Formatting.GRAY), false);
        return 1;
    }

    private static int aiToggle(CommandContext<ServerCommandSource> ctx, boolean on) {
        AiConfig cfg = AiConfig.get();
        cfg.enabled = on;
        cfg.save();
        return aiStatus(ctx);
    }

    private static int aiPreset(CommandContext<ServerCommandSource> ctx, String preset) {
        AiConfig cfg = AiConfig.get();
        cfg.applyPreset(preset);
        cfg.save();
        return aiStatus(ctx);
    }

    private static int aiSet(CommandContext<ServerCommandSource> ctx, String field) {
        AiConfig cfg = AiConfig.get();
        String value = StringArgumentType.getString(ctx, "value").trim();
        switch (field) {
            case "url" -> cfg.apiUrl = value;
            case "key" -> cfg.apiKey = value.equals("-") ? "" : value;
            case "model" -> cfg.model = value;
            default -> {
                return 0;
            }
        }
        cfg.save();
        return aiStatus(ctx);
    }
}
