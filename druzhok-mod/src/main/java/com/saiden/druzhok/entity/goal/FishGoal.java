package com.saiden.druzhok.entity.goal;

import com.saiden.druzhok.entity.CompanionEntity;
import com.saiden.druzhok.entity.CompanionMode;
import com.saiden.druzhok.entity.Skill;
import net.minecraft.block.BlockState;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.entity.ai.goal.Goal;
import net.minecraft.fluid.FluidState;
import net.minecraft.fluid.Fluids;
import net.minecraft.item.ItemStack;
import net.minecraft.item.Items;
import net.minecraft.loot.LootTable;
import net.minecraft.loot.LootTables;
import net.minecraft.loot.context.LootContextParameterSet;
import net.minecraft.loot.context.LootContextParameters;
import net.minecraft.loot.context.LootContextTypes;
import net.minecraft.particle.ParticleTypes;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvents;
import net.minecraft.util.Hand;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;
import net.minecraft.util.math.Vec3d;

import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

/**
 * Рыбалка (идея из аддона «Боря: Живой напарник»): находит воду, встаёт на берегу,
 * закидывает удочку и вытаскивает улов по обычной таблице рыбалки. Улов — в рюкзак.
 */
public class FishGoal extends Goal {
    private static final int SEARCH_RADIUS = 12;

    private final CompanionEntity companion;
    private BlockPos water;
    private BlockPos stand;
    private int waitTicks;
    private int biteIn;
    private int searchCooldown;
    private int stuckTicks;
    private int catches;

    public FishGoal(CompanionEntity companion) {
        this.companion = companion;
        this.setControls(EnumSet.of(Control.MOVE, Control.LOOK));
    }

    private boolean canFish() {
        return companion.getMode() == CompanionMode.FISH && companion.hasSkill(Skill.WORKER)
                && !companion.isSitting() && companion.getTarget() == null && !companion.isLeashed()
                && companion.getHunger() > 0 && companion.getWorld() instanceof ServerWorld
                && companion.getMainHandStack().isOf(Items.FISHING_ROD);
    }

    @Override
    public boolean canStart() {
        if (!canFish() || --searchCooldown > 0) return false;
        searchCooldown = 40;
        return findSpot();
    }

    @Override
    public boolean shouldContinue() {
        return canFish() && water != null && isWater(water) && stuckTicks < 300;
    }

    @Override
    public void start() {
        waitTicks = 0;
        stuckTicks = 0;
        biteIn = -1;
        companion.getNavigation().startMovingTo(stand.getX() + 0.5, stand.getY(), stand.getZ() + 0.5, 1.0);
    }

    @Override
    public void stop() {
        water = null;
        stand = null;
        companion.getNavigation().stop();
    }

    @Override
    public boolean shouldRunEveryTick() {
        return true;
    }

    @Override
    public void tick() {
        Vec3d surface = Vec3d.ofCenter(water).add(0, 0.4, 0);
        companion.getLookControl().lookAt(surface.x, surface.y, surface.z);
        if (!companion.getBlockPos().isWithinDistance(stand, 1.5)) {
            stuckTicks++;
            if (companion.getNavigation().isIdle()) {
                companion.getNavigation().startMovingTo(stand.getX() + 0.5, stand.getY(), stand.getZ() + 0.5, 1.0);
            }
            return;
        }
        companion.getNavigation().stop();
        stuckTicks = 0;
        ServerWorld world = (ServerWorld) companion.getWorld();
        if (biteIn < 0) {
            // закинул удочку
            companion.swingHand(Hand.MAIN_HAND);
            world.playSound(null, companion.getBlockPos(), SoundEvents.ENTITY_FISHING_BOBBER_THROW,
                    SoundCategory.NEUTRAL, 0.5f, 0.4f / (companion.getRandom().nextFloat() * 0.4f + 0.8f));
            biteIn = 200 + companion.getRandom().nextInt(400);
            if (companion.hasPerk(com.saiden.druzhok.entity.Perk.ANGLER)) biteIn /= 2;
            if (world.hasRain(water.up())) biteIn -= 100;
            waitTicks = 0;
            return;
        }
        waitTicks++;
        if (waitTicks % 20 == 0) {
            world.spawnParticles(ParticleTypes.FISHING, surface.x, surface.y, surface.z, 2, 0.1, 0.0, 0.1, 0.0);
        }
        if (waitTicks < biteIn) return;

        // клюёт — подсекаем
        world.spawnParticles(ParticleTypes.SPLASH, surface.x, surface.y, surface.z, 12, 0.2, 0.1, 0.2, 0.1);
        world.spawnParticles(ParticleTypes.BUBBLE, surface.x, surface.y - 0.3, surface.z, 6, 0.2, 0.1, 0.2, 0.05);
        world.playSound(null, water, SoundEvents.ENTITY_FISHING_BOBBER_SPLASH, SoundCategory.NEUTRAL, 0.4f, 1.0f);
        world.playSound(null, companion.getBlockPos(), SoundEvents.ENTITY_FISHING_BOBBER_RETRIEVE,
                SoundCategory.NEUTRAL, 1.0f, 0.4f / (companion.getRandom().nextFloat() * 0.4f + 0.8f));
        companion.swingHand(Hand.MAIN_HAND);
        ItemStack rod = companion.getMainHandStack();
        LootContextParameterSet params = new LootContextParameterSet.Builder(world)
                .add(LootContextParameters.ORIGIN, surface)
                .add(LootContextParameters.TOOL, rod)
                .add(LootContextParameters.THIS_ENTITY, companion)
                .luck(companion.getCompanionLevel() * 0.1f
                        + (companion.hasPerk(com.saiden.druzhok.entity.Perk.SEA_LUCK) ? 3.0f : 0.0f))
                .build(LootContextTypes.FISHING);
        LootTable table = world.getServer().getReloadableRegistries().getLootTable(LootTables.FISHING_GAMEPLAY);
        for (ItemStack caught : table.generateLoot(params)) {
            ItemStack rest = companion.insertStack(caught);
            if (!rest.isEmpty()) companion.dropStack(rest);
            if (companion.getRandom().nextInt(3) == 0) {
                companion.sayBorya("fish", true, Set.of(), Map.of());
            }
        }
        rod.damage(1, companion, EquipmentSlot.MAINHAND);
        companion.addBranchXp(com.saiden.druzhok.entity.Branch.NATURE, 2);
        companion.onWorkTick();
        if (++catches % 5 == 0) companion.addFriendship(1);
        biteIn = -1;
    }

    private boolean findSpot() {
        BlockPos origin = companion.getBlockPos();
        BlockPos bestWater = null;
        BlockPos bestStand = null;
        double best = Double.MAX_VALUE;
        BlockPos.Mutable pos = new BlockPos.Mutable();
        for (int dx = -SEARCH_RADIUS; dx <= SEARCH_RADIUS; dx++) {
            for (int dz = -SEARCH_RADIUS; dz <= SEARCH_RADIUS; dz++) {
                for (int dy = -3; dy <= 2; dy++) {
                    pos.set(origin.getX() + dx, origin.getY() + dy, origin.getZ() + dz);
                    if (!isWater(pos) || !companion.getWorld().getBlockState(pos.up()).isAir()) continue;
                    for (Direction dir : Direction.Type.HORIZONTAL) {
                        BlockPos shore = pos.offset(dir);
                        BlockPos feet = standable(shore) ? shore : standable(shore.up()) ? shore.up() : null;
                        if (feet == null) continue;
                        double d = feet.getSquaredDistance(origin);
                        if (d < best) {
                            best = d;
                            bestWater = pos.toImmutable();
                            bestStand = feet;
                        }
                    }
                }
            }
        }
        water = bestWater;
        stand = bestStand;
        return water != null;
    }

    private boolean isWater(BlockPos pos) {
        FluidState fluid = companion.getWorld().getFluidState(pos);
        return fluid.isOf(Fluids.WATER) && fluid.isStill();
    }

    private boolean standable(BlockPos feet) {
        var world = companion.getWorld();
        BlockState below = world.getBlockState(feet.down());
        return below.isSolidBlock(world, feet.down())
                && world.getBlockState(feet).getCollisionShape(world, feet).isEmpty()
                && world.getFluidState(feet).isEmpty()
                && world.getBlockState(feet.up()).getCollisionShape(world, feet.up()).isEmpty();
    }
}
