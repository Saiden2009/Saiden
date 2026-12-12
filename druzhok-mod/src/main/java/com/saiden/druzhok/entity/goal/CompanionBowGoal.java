package com.saiden.druzhok.entity.goal;

import com.saiden.druzhok.entity.CompanionEntity;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.ai.goal.Goal;
import net.minecraft.item.BowItem;
import net.minecraft.util.Hand;

import java.util.EnumSet;

/** Стрельба из лука по дальним целям. Вблизи Дружок переходит на ближний бой. */
public class CompanionBowGoal extends Goal {
    private static final double MIN_START_DIST_SQ = 5 * 5;
    private static final double MIN_KEEP_DIST_SQ = 3 * 3;
    private static final double SHOOT_RANGE_SQ = 16 * 16;

    private final CompanionEntity companion;
    private int cooldown;
    private int seeTime;
    private int repathTicks;

    public CompanionBowGoal(CompanionEntity companion) {
        this.companion = companion;
        this.setControls(EnumSet.of(Control.MOVE, Control.LOOK));
    }

    @Override
    public boolean canStart() {
        LivingEntity target = companion.getTarget();
        return target != null && target.isAlive() && !companion.isSitting()
                && companion.squaredDistanceTo(target) >= MIN_START_DIST_SQ && companion.canUseBow();
    }

    @Override
    public boolean shouldContinue() {
        LivingEntity target = companion.getTarget();
        return target != null && target.isAlive() && !companion.isSitting()
                && companion.squaredDistanceTo(target) >= MIN_KEEP_DIST_SQ && companion.canUseBow();
    }

    @Override
    public void start() {
        companion.setUsingBow(true);
        companion.setAttacking(true);
        cooldown = 0;
        seeTime = 0;
        repathTicks = 0;
    }

    @Override
    public void stop() {
        companion.setUsingBow(false);
        companion.setAttacking(false);
        companion.clearActiveItem();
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
        if (!(companion.getMainHandStack().getItem() instanceof BowItem)) {
            companion.setUsingBow(true);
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

        if (companion.isUsingItem()) {
            if (!canSee && seeTime < -60) {
                companion.clearActiveItem();
            } else if (canSee && companion.getItemUseTime() >= 20) {
                if (!companion.isOwnerInLineOfFire(target)) {
                    companion.clearActiveItem();
                    companion.shootArrowAt(target, BowItem.getPullProgress(companion.getItemUseTime()));
                    // чем крепче дружба, тем чаще выстрелы
                    cooldown = Math.max(8, 24 - companion.getCompanionLevel());
                }
            }
        } else if (--cooldown <= 0 && seeTime >= -60) {
            companion.setCurrentHand(Hand.MAIN_HAND);
        }
    }
}
