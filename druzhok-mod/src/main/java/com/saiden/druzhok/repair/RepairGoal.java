package com.saiden.druzhok.repair;

import com.saiden.druzhok.entity.CompanionEntity;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.Blocks;
import net.minecraft.block.entity.BarrelBlockEntity;
import net.minecraft.block.entity.BlockEntity;
import net.minecraft.block.entity.ChestBlockEntity;
import net.minecraft.block.entity.HopperBlockEntity;
import net.minecraft.entity.ItemEntity;
import net.minecraft.entity.ai.goal.Goal;
import net.minecraft.inventory.Inventory;
import net.minecraft.inventory.SimpleInventory;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.BlockSoundGroup;
import net.minecraft.sound.SoundCategory;
import net.minecraft.text.Text;
import net.minecraft.util.Hand;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Box;
import net.minecraft.util.math.Vec3d;
import org.jetbrains.annotations.Nullable;

import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Чинит то, что взорвал крипер: собирает выпавшее, берёт недостающее из сундуков и ставит блоки на место. */
public class RepairGoal extends Goal {
    private enum Phase { WAIT, COLLECT, FETCH, PLACE }

    /** Чем можно заменить блок, если именно его нет (взрыв превращает камень в булыжник и т.п.). */
    private static final Map<Block, Block> SUBSTITUTES = Map.of(
            Blocks.STONE, Blocks.COBBLESTONE,
            Blocks.GRASS_BLOCK, Blocks.DIRT,
            Blocks.DEEPSLATE, Blocks.COBBLED_DEEPSLATE,
            Blocks.DIRT_PATH, Blocks.DIRT,
            Blocks.FARMLAND, Blocks.DIRT,
            Blocks.PODZOL, Blocks.DIRT,
            Blocks.MYCELIUM, Blocks.DIRT);

    private final CompanionEntity companion;
    private Phase phase;
    private int phaseTicks;
    private int index;
    private boolean fetched;
    @Nullable
    private BlockPos chest;

    public RepairGoal(CompanionEntity companion) {
        this.companion = companion;
        this.setControls(EnumSet.of(Control.MOVE, Control.LOOK));
    }

    @Override
    public boolean canStart() {
        return companion.getRepairJob() != null && companion.getTarget() == null && !companion.isSitting()
                && companion.getWorld() instanceof ServerWorld;
    }

    @Override
    public boolean shouldContinue() {
        return companion.getRepairJob() != null && companion.getTarget() == null && !companion.isSitting();
    }

    @Override
    public void start() {
        if (phase == null) {
            phase = Phase.WAIT;
            phaseTicks = 0;
            index = 0;
            fetched = false;
            companion.sayRepair("start", "грусть");
        }
    }

    @Override
    public void stop() {
        companion.getNavigation().stop();
        if (companion.getRepairJob() == null) phase = null;
    }

    @Override
    public boolean shouldRunEveryTick() {
        return true;
    }

    @Override
    public void tick() {
        CreeperRepair.Job job = companion.getRepairJob();
        if (job == null) return;
        phaseTicks++;
        switch (phase) {
            case WAIT -> {
                walkTo(job.center);
                if (phaseTicks > 40) next(Phase.COLLECT);
            }
            case COLLECT -> {
                ItemEntity item = nearestItem(job.center);
                if (item == null || phaseTicks > 300) {
                    next(Phase.PLACE);
                } else {
                    companion.getLookControl().lookAt(item);
                    if (phaseTicks % 10 == 0 || companion.getNavigation().isIdle()) {
                        companion.getNavigation().startMovingTo(item, 1.1);
                    }
                }
            }
            case FETCH -> tickFetch(job);
            case PLACE -> tickPlace(job);
        }
    }

    private void next(Phase p) {
        phase = p;
        phaseTicks = 0;
    }

    private void walkTo(Vec3d at) {
        if (companion.getPos().squaredDistanceTo(at) > 4 * 4 && companion.getNavigation().isIdle()) {
            companion.getNavigation().startMovingTo(at.x, at.y, at.z, 1.1);
        }
    }

    @Nullable
    private ItemEntity nearestItem(Vec3d center) {
        List<ItemEntity> items = companion.getWorld().getEntitiesByClass(ItemEntity.class,
                Box.of(center, 20, 10, 20), e -> e.isAlive() && !e.cannotPickup());
        ItemEntity best = null;
        double bestDist = Double.MAX_VALUE;
        for (ItemEntity e : items) {
            if (!companion.getInventory().canInsert(e.getStack())) continue;
            double d = companion.squaredDistanceTo(e);
            if (d < bestDist) {
                bestDist = d;
                best = e;
            }
        }
        return best;
    }

    private void tickPlace(CreeperRepair.Job job) {
        ServerWorld world = (ServerWorld) companion.getWorld();
        while (index < job.blocks.size()) {
            CreeperRepair.Entry e = job.blocks.get(index);
            BlockState here = world.getBlockState(e.pos());
            if (!here.isAir() && !here.isReplaceable()) {
                index++; // уже кто-то поставил
                continue;
            }
            int slot = slotFor(e.state());
            if (slot < 0) {
                if (!fetched) {
                    fetched = true;
                    chest = chestWithMissing(world, job);
                    if (chest != null) {
                        next(Phase.FETCH);
                        return;
                    }
                }
                job.skipped++;
                index++;
                continue;
            }
            Vec3d center = Vec3d.ofCenter(e.pos());
            companion.getLookControl().lookAt(center.x, center.y, center.z);
            if (companion.getEyePos().squaredDistanceTo(center) > 4.5 * 4.5) {
                if (phaseTicks % 20 == 0 || companion.getNavigation().isIdle()) {
                    companion.getNavigation().startMovingTo(center.x, e.pos().getY(), center.z, 1.0);
                }
                if (phaseTicks > 200) { // не дойти — пропускаем
                    job.skipped++;
                    index++;
                    phaseTicks = 0;
                }
                return;
            }
            if (phaseTicks % 4 != 0) return;
            if (!world.getOtherEntities(null, new Box(e.pos())).isEmpty()) return; // кто-то стоит на месте
            ItemStack stack = companion.getInventory().getStack(slot);
            BlockState toPlace = stack.isOf(e.state().getBlock().asItem())
                    ? e.state() : Block.getBlockFromItem(stack.getItem()).getDefaultState();
            world.setBlockState(e.pos(), toPlace);
            BlockSoundGroup sound = toPlace.getSoundGroup();
            world.playSound(null, e.pos(), sound.getPlaceSound(), SoundCategory.BLOCKS,
                    (sound.getVolume() + 1.0f) / 2.0f, sound.getPitch() * 0.8f);
            stack.decrement(1);
            companion.swingHand(Hand.MAIN_HAND);
            job.placed++;
            index++;
            phaseTicks = 0;
            return;
        }
        finish(job);
    }

    private void tickFetch(CreeperRepair.Job job) {
        if (chest == null || phaseTicks > 300) {
            next(Phase.PLACE);
            return;
        }
        companion.getLookControl().lookAt(chest.getX() + 0.5, chest.getY() + 0.5, chest.getZ() + 0.5);
        if (!companion.getBlockPos().isWithinDistance(chest, 2.5)) {
            if (companion.getNavigation().isIdle() || phaseTicks % 20 == 0) {
                companion.getNavigation().startMovingTo(chest.getX() + 0.5, chest.getY(), chest.getZ() + 0.5, 1.0);
            }
            return;
        }
        ServerWorld world = (ServerWorld) companion.getWorld();
        Inventory inv = HopperBlockEntity.getInventoryAt(world, chest);
        if (inv != null) {
            Set<Item> missing = missingItems(job);
            SimpleInventory bag = companion.getInventory();
            for (int i = 0; i < inv.size(); i++) {
                ItemStack s = inv.getStack(i);
                if (s.isEmpty() || !missing.contains(s.getItem())) continue;
                ItemStack rest = bag.addStack(s.copy());
                inv.setStack(i, rest);
            }
            inv.markDirty();
            companion.swingHand(Hand.MAIN_HAND);
        }
        chest = null;
        next(Phase.PLACE);
    }

    private void finish(CreeperRepair.Job job) {
        if (job.placed > 0 && job.skipped == 0) {
            companion.sayRepair("done", "радость");
            companion.addFriendship(2);
        } else if (job.placed > 0) {
            companion.sayRepair("partial", "грусть");
            companion.addFriendship(1);
        } else {
            companion.sayRepair("none", "грусть");
        }
        companion.finishRepair();
        phase = null;
    }

    /** Слот рюкзака с этим блоком или его заменой. */
    private int slotFor(BlockState state) {
        Item exact = state.getBlock().asItem();
        Block sub = SUBSTITUTES.get(state.getBlock());
        Item alt = sub != null ? sub.asItem() : null;
        SimpleInventory bag = companion.getInventory();
        int altSlot = -1;
        for (int i = 0; i < bag.size(); i++) {
            ItemStack s = bag.getStack(i);
            if (s.isEmpty()) continue;
            if (s.isOf(exact)) return i;
            if (alt != null && s.isOf(alt) && altSlot < 0) altSlot = i;
        }
        return altSlot;
    }

    private Set<Item> missingItems(CreeperRepair.Job job) {
        Set<Item> missing = new HashSet<>();
        for (int i = index; i < job.blocks.size(); i++) {
            BlockState state = job.blocks.get(i).state();
            if (slotFor(state) >= 0) continue;
            missing.add(state.getBlock().asItem());
            Block sub = SUBSTITUTES.get(state.getBlock());
            if (sub != null) missing.add(sub.asItem());
        }
        return missing;
    }

    /** Сундук у дома или рядом с воронкой, где есть нужные блоки. */
    @Nullable
    private BlockPos chestWithMissing(ServerWorld world, CreeperRepair.Job job) {
        Set<Item> missing = missingItems(job);
        if (missing.isEmpty()) return null;
        List<BlockPos> centers = new java.util.ArrayList<>();
        centers.add(BlockPos.ofFloored(job.center));
        if (companion.isHomeInThisWorld()) centers.add(companion.getHomePos());
        for (BlockPos c : centers) {
            for (BlockPos pos : BlockPos.iterate(c.add(-10, -3, -10), c.add(10, 3, 10))) {
                BlockEntity be = world.getBlockEntity(pos);
                if (!(be instanceof ChestBlockEntity) && !(be instanceof BarrelBlockEntity)) continue;
                Inventory inv = HopperBlockEntity.getInventoryAt(world, pos);
                if (inv != null && inv.containsAny(missing)) return pos.toImmutable();
            }
        }
        return null;
    }

    static Text line(String key) {
        return Text.translatable("repair.druzhok." + key);
    }
}
