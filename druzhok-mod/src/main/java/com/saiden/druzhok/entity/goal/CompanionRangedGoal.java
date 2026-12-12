package com.saiden.druzhok.entity.goal;

import com.saiden.druzhok.entity.CompanionEntity;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.ai.goal.Goal;
import net.minecraft.item.BowItem;
import net.minecraft.item.CrossbowItem;
import net.minecraft.item.ItemStack;
import net.minecraft.util.Hand;

import java.util.EnumSet;

/**
 * Стрельба по дальним целям из лука или арбалета.
 * Вблизи Дружок переходит на ближний бой.
 */
public class CompanionRangedGoal extends Goal {
    private static final double MIN_START_DIST_SQ = 5 * 5;
    private static final double MIN_KEEP_DIST_SQ = 3 * 3;
    private static final double SHOOT_RANGE_SQ = 16 * 16;

    private final CompanionEntity companion;
    private int cooldown;
    private int seeTime;
    private int repathTicks;

    public CompanionRangedGoal(CompanionEntity companion) {
        this.companion = companion;
        this.setControls(EnumSet.of(Control.MOVE, Control.LOOK));
    }

    @Override
    public boolean canStart() {
        LivingEntity target = companion.getTarget();
        return target != null && target.isAlive() && !companion.isSitting()
                && companion.squaredDistanceTo(target) >= MIN_START_DIST_SQ && companion.canUseRanged();
    }

    @Override
    public boolean shouldContinue() {
        LivingEntity target = companion.getTarget();
        return target != null && target.isAlive() && !companion.isSitting()
                && companion.squaredDistanceTo(target) >= MIN_KEEP_DIST_SQ && companion.canUseRanged();
    }

    @Override
    public void start() {
        companion.setUsingRanged(true);
        companion.setAttacking(true);
        cooldown = 0;
        seeTime = 0;
        repathTicks = 0;
    }

    @Override
    public void stop() {
        companion.clearActiveItem();
        companion.setUsingRanged(false);
        companion.setAttacking(false);
        companion.getNavigation().stop();
    }

    @Override
    public boolean shouldRunEveryTick() {
        return true;
    }

    @Override
    public void tick() {
        LivingEntity target = companion.getTarget();
        if (target == null) return;
        ItemStack weapon = companion.getMainHandStack();
        if (!(weapon.getItem() instanceof BowItem) && !(weapon.getItem() instanceof CrossbowItem)) {
            companion.setUsingRanged(true); // достать оружие из рюкзака
            return;
        }

        double distSq = companion.squaredDistanceTo(target);
        boolean canSee = companion.getVisibilityCache().canSee(target);
        if (canSee != seeTime > 0) seeTime = 0;
        seeTime += canSee ? 1 : -1;

        if (distSq <= SHOOT_RANGE_SQ && seeTime >= 20) {
            companion.getNavigation().stop();
        } else if (--repathTicks <= 0) {
            repathTicks = 10;
            companion.getNavigation().startMovingTo(target, 1.1);
        }
        companion.getLookControl().lookAt(target, 30.0f, 30.0f);
        if (cooldown > 0) cooldown--;

        if (weapon.getItem() instanceof CrossbowItem) {
            tickCrossbow(target, weapon, canSee);
        } else {
            tickBow(target, canSee);
        }
    }

    private void tickBow(LivingEntity target, boolean canSee) {
        if (companion.isUsingItem()) {
            if (!canSee && seeTime < -60) {
                companion.clearActiveItem();
            } else if (canSee && companion.getItemUseTime() >= 20 && !companion.isOwnerInLineOfFire(target)) {
                companion.clearActiveItem();
                companion.shootArrowAt(target, BowItem.getPullProgress(companion.getItemUseTime()));
                // чем крепче дружба, тем чаще выстрелы
                cooldown = Math.max(8, 24 - companion.getCompanionLevel());
            }
        } else if (cooldown <= 0 && seeTime >= -60 && companion.hasArrows()) {
            companion.setCurrentHand(Hand.MAIN_HAND);
        }
    }

    private void tickCrossbow(LivingEntity target, ItemStack crossbow, boolean canSee) {
        if (CrossbowItem.isCharged(crossbow)) {
            if (canSee && cooldown <= 0 && seeTime >= 5 && !companion.isOwnerInLineOfFire(target)) {
                companion.shootCrossbowAt(target);
                cooldown = Math.max(10, 30 - 2 * companion.getCompanionLevel());
            }
        } else if (companion.isUsingItem()) {
            if (companion.getItemUseTime() >= CrossbowItem.getPullTime(crossbow, companion)) {
                companion.clearActiveItem();
                companion.chargeCrossbow();
                cooldown = Math.max(cooldown, 5);
            }
        } else if (companion.hasArrows()) {
            companion.setCurrentHand(Hand.MAIN_HAND); // заряжаем
        }
    }
}
