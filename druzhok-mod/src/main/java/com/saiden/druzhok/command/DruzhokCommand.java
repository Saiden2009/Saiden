package com.saiden.druzhok.command;

import com.mojang.brigadier.CommandDispatcher;
import com.mojang.brigadier.context.CommandContext;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import com.saiden.druzhok.entity.CompanionEntity;
import com.saiden.druzhok.entity.CompanionMode;
import com.saiden.druzhok.entity.Skill;
import net.minecraft.server.command.ServerCommandSource;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.text.MutableText;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;

import java.util.List;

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
                        .then(literal("farm").executes(ctx -> setMode(ctx, CompanionMode.FARM))))
                .then(literal("skills").executes(DruzhokCommand::skills));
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
                            Math.round(c.getHealth()), Math.round(c.getMaxHealth())));
            ctx.getSource().sendFeedback(() -> line, false);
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
}
