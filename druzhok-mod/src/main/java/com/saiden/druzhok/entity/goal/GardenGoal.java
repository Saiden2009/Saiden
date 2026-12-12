package com.saiden.druzhok.entity.goal;

import com.saiden.druzhok.entity.CompanionEntity;
import com.saiden.druzhok.entity.CompanionMode;
import com.saiden.druzhok.entity.Skill;
import net.minecraft.block.BlockState;
import net.minecraft.block.CropBlock;
import net.minecraft.entity.ai.goal.Goal;
import net.minecraft.inventory.SimpleInventory;
import net.minecraft.item.BoneMealItem;
import net.minecraft.item.ItemStack;
import net.minecraft.item.Items;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.util.Hand;
import net.minecraft.util.math.BlockPos;
import net.minecraft.world.WorldEvents;

import java.util.EnumSet;

/**
 * Сад (идея из аддона «Боря: Живой напарник»): в режиме «Урожай», если в рюкзаке есть костная мука,
 * Дружок подсыпает её под недозревшие посевы.
 */
public class GardenGoal extends Goal {
    private static final int RADIUS = 10;

    private final CompanionEntity companion;
    private BlockPos crop;
    private int cooldown;
    private int ticks;

    public GardenGoal(CompanionEntity companion) {
        this.companion = companion;
        this.setControls(EnumSet.of(Control.MOVE, Control.LOOK));
    }

    private boolean canWork() {
        return companion.getMode() == CompanionMode.FARM && companion.hasSkill(Skill.WORKER)
                && !companion.isSitting() && companion.getTarget() == null && companion.getHunger() > 0
                && companion.getWorld() instanceof ServerWorld && boneMealSlot() >= 0;
    }

    @Override
    public boolean canStart() {
        if (!canWork() || --cooldown > 0) return false;
        cooldown = 40;
        crop = findCrop();
        return crop != null;
    }

    @Override
    public boolean shouldContinue() {
        return canWork() && crop != null && isYoungCrop(companion.getWorld().getBlockState(crop)) && ticks < 160;
    }

    @Override
    public void start() {
        ticks = 0;
        companion.getNavigation().startMovingTo(crop.getX() + 0.5, crop.getY(), crop.getZ() + 0.5, 1.0);
    }

    @Override
    public void stop() {
        crop = null;
        companion.getNavigation().stop();
    }

    @Override
    public void tick() {
        ticks++;
        companion.getLookControl().lookAt(crop.getX() + 0.5, crop.getY() + 0.2, crop.getZ() + 0.5);
        if (!companion.getBlockPos().isWithinDistance(crop, 2.5)) {
            if (companion.getNavigation().isIdle()) {
                companion.getNavigation().startMovingTo(crop.getX() + 0.5, crop.getY(), crop.getZ() + 0.5, 1.0);
            }
            return;
        }
        companion.getNavigation().stop();
        int slot = boneMealSlot();
        if (slot >= 0) {
            ServerWorld world = (ServerWorld) companion.getWorld();
            ItemStack meal = companion.getInventory().getStack(slot);
            int before = meal.getCount();
            if (BoneMealItem.useOnFertilizable(meal, world, crop)) {
                if (companion.hasPerk(com.saiden.druzhok.entity.Perk.GREEN) && meal.getCount() < before
                        && companion.getRandom().nextFloat() < 0.3f) {
                    meal.increment(1); // садовод бережёт муку
                }
                world.syncWorldEvent(WorldEvents.BONE_MEAL_USED, crop, 15);
                companion.swingHand(Hand.MAIN_HAND);
                companion.onWorkTick();
            }
        }
        crop = null;
    }

    private int boneMealSlot() {
        SimpleInventory bag = companion.getInventory();
        for (int i = 0; i < bag.size(); i++) {
            if (bag.getStack(i).isOf(Items.BONE_MEAL)) return i;
        }
        return -1;
    }

    private static boolean isYoungCrop(BlockState state) {
        return state.getBlock() instanceof CropBlock c && !c.isMature(state);
    }

    private BlockPos findCrop() {
        BlockPos origin = companion.getBlockPos();
        BlockPos best = null;
        double bestDist = Double.MAX_VALUE;
        for (BlockPos pos : BlockPos.iterate(origin.add(-RADIUS, -2, -RADIUS), origin.add(RADIUS, 2, RADIUS))) {
            if (!isYoungCrop(companion.getWorld().getBlockState(pos))) continue;
            double d = pos.getSquaredDistance(origin);
            if (d < bestDist) {
                bestDist = d;
                best = pos.toImmutable();
            }
        }
        return best;
    }
}
