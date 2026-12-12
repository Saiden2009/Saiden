package com.saiden.druzhok.repair;

import com.saiden.druzhok.entity.CompanionEntity;
import com.saiden.druzhok.entity.Skill;
import net.minecraft.block.BedBlock;
import net.minecraft.block.BlockState;
import net.minecraft.block.Blocks;
import net.minecraft.block.FluidBlock;
import net.minecraft.block.TntBlock;
import net.minecraft.item.Items;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.state.property.Properties;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Vec3d;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Починка после крипера (идея из аддона «Боря: Живой напарник»): запоминает разрушенные блоки
 * и отдаёт работу ближайшему Дружку. Чинит честно — только тем, что есть в рюкзаке и в сундуках дома.
 */
public final class CreeperRepair {
    private static final int MAX_BLOCKS = 256;

    public record Entry(BlockPos pos, BlockState state) {
    }

    /** Работа по починке одного взрыва. */
    public static final class Job {
        public final Vec3d center;
        public final List<Entry> blocks;
        public int placed;
        public int skipped;

        Job(Vec3d center, List<Entry> blocks) {
            this.center = center;
            this.blocks = blocks;
        }
    }

    private CreeperRepair() {
    }

    public static void onCreeperExplosion(ServerWorld world, Vec3d center, List<BlockPos> affected) {
        List<Entry> blocks = new ArrayList<>();
        for (BlockPos pos : affected) {
            BlockState state = world.getBlockState(pos);
            if (!worthRepairing(state)) continue;
            blocks.add(new Entry(pos.toImmutable(), state));
            if (blocks.size() >= MAX_BLOCKS) break;
        }
        if (blocks.isEmpty()) return;
        // снизу вверх, чтобы было на что ставить
        blocks.sort(Comparator.comparingInt((Entry e) -> e.pos().getY())
                .thenComparingDouble(e -> e.pos().getSquaredDistance(center)));

        CompanionEntity best = null;
        double bestDist = 48 * 48;
        for (CompanionEntity c : world.getEntitiesByClass(CompanionEntity.class,
                net.minecraft.util.math.Box.of(center, 96, 48, 96), CompanionEntity::isAlive)) {
            if (!c.isTamed() || !c.hasSkill(Skill.WORKER) || c.getRepairJob() != null) continue;
            double d = c.squaredDistanceTo(center);
            if (d < bestDist) {
                bestDist = d;
                best = c;
            }
        }
        if (best != null) best.startRepair(new Job(center, blocks));
    }

    private static boolean worthRepairing(BlockState state) {
        if (state.isAir() || state.hasBlockEntity()) return false;
        if (state.getBlock() instanceof FluidBlock || state.getBlock() instanceof TntBlock
                || state.getBlock() instanceof BedBlock) return false;
        if (state.isOf(Blocks.FIRE) || state.isOf(Blocks.SOUL_FIRE)) return false;
        if (state.contains(Properties.DOUBLE_BLOCK_HALF)) return false;
        return state.getBlock().asItem() != Items.AIR;
    }
}
