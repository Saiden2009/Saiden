package com.saiden.druzhok.client.screen;

import com.saiden.druzhok.entity.CompanionEntity;
import net.minecraft.client.MinecraftClient;
import net.minecraft.entity.Entity;
import net.minecraft.util.hit.EntityHitResult;
import org.jetbrains.annotations.Nullable;

/** Какого Дружка имеет в виду игрок: на которого смотрит, иначе ближайшего своего. */
public final class CompanionPicker {
    private CompanionPicker() {
    }

    @Nullable
    public static CompanionEntity pick(MinecraftClient client) {
        if (client.player == null || client.world == null) return null;
        if (client.crosshairTarget instanceof EntityHitResult hit && hit.getEntity() instanceof CompanionEntity c
                && c.isOwner(client.player)) {
            return c;
        }
        CompanionEntity best = null;
        double bestDist = 48 * 48;
        for (Entity e : client.world.getEntities()) {
            if (e instanceof CompanionEntity c && c.isOwner(client.player)) {
                double d = c.squaredDistanceTo(client.player);
                if (d < bestDist) {
                    bestDist = d;
                    best = c;
                }
            }
        }
        return best;
    }
}
