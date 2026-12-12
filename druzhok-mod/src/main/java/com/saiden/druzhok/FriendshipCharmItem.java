package com.saiden.druzhok;

import com.saiden.druzhok.entity.CompanionEntity;
import net.minecraft.entity.SpawnReason;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.Item;
import net.minecraft.item.ItemUsageContext;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvents;
import net.minecraft.text.Text;
import net.minecraft.util.ActionResult;
import net.minecraft.util.math.BlockPos;

public class FriendshipCharmItem extends Item {
    public FriendshipCharmItem(Settings settings) {
        super(settings);
    }

    @Override
    public ActionResult useOnBlock(ItemUsageContext context) {
        if (!(context.getWorld() instanceof ServerWorld world)) {
            return ActionResult.SUCCESS;
        }
        PlayerEntity player = context.getPlayer();
        if (player == null) {
            return ActionResult.PASS;
        }
        BlockPos pos = context.getBlockPos().offset(context.getSide());
        CompanionEntity companion = Druzhok.COMPANION.create(world);
        if (companion == null) {
            return ActionResult.FAIL;
        }
        companion.refreshPositionAndAngles(pos.getX() + 0.5, pos.getY(), pos.getZ() + 0.5, player.getYaw() + 180f, 0f);
        companion.initialize(world, world.getLocalDifficulty(pos), SpawnReason.SPAWN_EGG, null);
        companion.bindToOwner(player);
        world.spawnEntityAndPassengers(companion);
        world.playSound(null, pos, SoundEvents.ENTITY_PLAYER_LEVELUP, SoundCategory.NEUTRAL, 0.8f, 1.2f);
        player.sendMessage(Text.translatable("message.druzhok.summoned", companion.getDisplayName()), false);
        if (!player.getAbilities().creativeMode) {
            context.getStack().decrement(1);
        }
        return ActionResult.CONSUME;
    }
}
