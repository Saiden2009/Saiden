package com.saiden.druzhok.entity.goal;

import com.saiden.druzhok.entity.CompanionEntity;
import com.saiden.druzhok.entity.CompanionMode;
import net.minecraft.entity.ai.goal.Goal;
import net.minecraft.util.math.BlockPos;

import java.util.EnumSet;

/** Режим «Домой»: идёт к дому, а если дом очень далеко — переносится туда. */
public class GoHomeGoal extends Goal {
    private final CompanionEntity companion;
    private int repathTicks;

    public GoHomeGoal(CompanionEntity companion) {
        this.companion = companion;
        this.setControls(EnumSet.of(Control.MOVE));
    }

    private boolean farFromHome(double distance) {
        BlockPos home = companion.getHomePos();
        return home != null && companion.isHomeInThisWorld()
                && !companion.getBlockPos().isWithinDistance(home, distance);
    }

    @Override
    public boolean canStart() {
        return companion.getMode() == CompanionMode.HOME && companion.getTarget() == null
                && !companion.isSleeping() && farFromHome(3);
    }

    @Override
    public boolean shouldContinue() {
        return companion.getMode() == CompanionMode.HOME && companion.getTarget() == null && farFromHome(1.5);
    }

    @Override
    public void start() {
        repathTicks = 0;
    }

    @Override
    public void tick() {
        BlockPos home = companion.getHomePos();
        if (home == null) return;
        if (!companion.getBlockPos().isWithinDistance(home, 64)) {
            companion.requestTeleport(home.getX() + 0.5, home.getY(), home.getZ() + 0.5);
            companion.getNavigation().stop();
            return;
        }
        if (--repathTicks <= 0) {
            repathTicks = 20;
            companion.getNavigation().startMovingTo(home.getX() + 0.5, home.getY(), home.getZ() + 0.5, 1.0);
        }
    }

    @Override
    public void stop() {
        companion.getNavigation().stop();
    }
}
