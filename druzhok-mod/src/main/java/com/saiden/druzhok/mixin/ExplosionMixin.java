package com.saiden.druzhok.mixin;

import com.saiden.druzhok.repair.CreeperRepair;
import net.minecraft.entity.mob.CreeperEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.world.World;
import net.minecraft.world.explosion.Explosion;
import org.spongepowered.asm.mixin.Final;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** Перед тем как взрыв крипера сломает блоки — запомнить их, чтобы Дружок мог починить. */
@Mixin(Explosion.class)
public abstract class ExplosionMixin {
    @Shadow
    @Final
    private World world;

    @Inject(method = "affectWorld", at = @At("HEAD"))
    private void druzhok$rememberBlocks(boolean particles, CallbackInfo ci) {
        Explosion self = (Explosion) (Object) this;
        if (world instanceof ServerWorld serverWorld && self.shouldDestroy()
                && self.getEntity() instanceof CreeperEntity) {
            CreeperRepair.onCreeperExplosion(serverWorld, self.getPosition(), self.getAffectedBlocks());
        }
    }
}
