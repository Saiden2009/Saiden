package com.saiden.druzhok.entity.goal;

import com.saiden.druzhok.entity.CompanionEntity;
import com.saiden.druzhok.entity.CompanionMode;
import net.minecraft.entity.ai.goal.Goal;
import net.minecraft.util.math.BlockPos;

import java.util.EnumSet;

/** В режиме охраны возвращается к своему посту. */
public class GuardPostGoal extends Goal {
    private final CompanionEntity companion;
    private int repathTicks;

    public GuardPostGoal(CompanionEntity companion) {
        this.companion = companion;
        this.setControls(EnumSet.of(Control.MOVE));
    }

    private boolean farFromPost(double distance) {
        BlockPos post = companion.getGuardPos();
        return post != null && !companion.getBlockPos().isWithinDistance(post, distance);
    }

    @Override
    public boolean canStart() {
        return companion.getMode() == CompanionMode.GUARD && companion.getTarget() == null && farFromPost(5);
    }

    @Override
    public boolean shouldContinue() {
        return companion.getMode() == CompanionMode.GUARD && companion.getTarget() == null && farFromPost(2);
    }

    @Override
    public void start() {
        repathTicks = 0;
    }

    @Override
    public void tick() {
        if (--repathTicks <= 0) {
            repathTicks = 20;
            BlockPos post = companion.getGuardPos();
            if (post != null) {
                companion.getNavigation().startMovingTo(post.getX() + 0.5, post.getY(), post.getZ() + 0.5, 1.0);
            }
        }
    }

    @Override
    public void stop() {
        companion.getNavigation().stop();
    }
}
