package com.saiden.druzhok.entity.goal;

import com.saiden.druzhok.entity.CompanionEntity;
import com.saiden.druzhok.entity.CompanionMode;
import net.minecraft.block.BlockState;
import net.minecraft.block.entity.AbstractFurnaceBlockEntity;
import net.minecraft.block.entity.BarrelBlockEntity;
import net.minecraft.block.entity.BlastFurnaceBlockEntity;
import net.minecraft.block.entity.BlockEntity;
import net.minecraft.block.entity.ChestBlockEntity;
import net.minecraft.block.entity.HopperBlockEntity;
import net.minecraft.block.entity.SmokerBlockEntity;
import net.minecraft.component.DataComponentTypes;
import net.minecraft.entity.ai.goal.Goal;
import net.minecraft.inventory.Inventory;
import net.minecraft.inventory.SimpleInventory;
import net.minecraft.item.ArrowItem;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.recipe.RecipeType;
import net.minecraft.recipe.input.SingleStackRecipeInput;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvents;
import net.minecraft.util.Hand;
import net.minecraft.util.math.BlockPos;
import org.jetbrains.annotations.Nullable;

import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

/**
 * Домашние дела (идеи из аддона «Боря: Живой напарник»): в режиме «Домой» Дружок
 * забирает готовое из печей, ставит жарить сырую еду и плавить руду, подкидывает топливо
 * и раскладывает лишнее из рюкзака по сундукам — к таким же вещам, если они уже где-то лежат.
 */
public class HomeChoresGoal extends Goal {
    private static final int RADIUS = 8;

    private enum Job { TAKE_OUTPUT, LOAD_INPUT, LOAD_FUEL, STORE }

    private final CompanionEntity companion;
    private BlockPos target;
    private Job job;
    private int cooldown;
    private int ticks;

    public HomeChoresGoal(CompanionEntity companion) {
        this.companion = companion;
        this.setControls(EnumSet.of(Control.MOVE, Control.LOOK));
    }

    private boolean canWork() {
        return companion.getMode() == CompanionMode.HOME && companion.isHomeInThisWorld()
                && companion.getTarget() == null && !companion.isSleeping() && !companion.isSitting()
                && companion.getWorld() instanceof ServerWorld
                && companion.getBlockPos().isWithinDistance(companion.getHomePos(), 16);
    }

    @Override
    public boolean canStart() {
        if (!canWork() || --cooldown > 0) return false;
        cooldown = 100;
        return pickJob();
    }

    @Override
    public boolean shouldContinue() {
        return canWork() && target != null && ticks < 200;
    }

    @Override
    public void start() {
        ticks = 0;
        companion.getNavigation().startMovingTo(target.getX() + 0.5, target.getY(), target.getZ() + 0.5, 1.0);
    }

    @Override
    public void stop() {
        target = null;
        job = null;
        companion.getNavigation().stop();
    }

    @Override
    public void tick() {
        ticks++;
        companion.getLookControl().lookAt(target.getX() + 0.5, target.getY() + 0.5, target.getZ() + 0.5);
        if (!companion.getBlockPos().isWithinDistance(target, 2.5)) {
            if (companion.getNavigation().isIdle()) {
                companion.getNavigation().startMovingTo(target.getX() + 0.5, target.getY(), target.getZ() + 0.5, 1.0);
            }
            return;
        }
        companion.getNavigation().stop();
        doJob();
        companion.swingHand(Hand.MAIN_HAND);
        target = null;
        cooldown = 20; // следующее дело — почти сразу
    }

    // ---------------------------------------------------------------- выбор дела

    private boolean pickJob() {
        ServerWorld world = (ServerWorld) companion.getWorld();
        BlockPos home = companion.getHomePos();
        List<BlockPos> furnaces = new ArrayList<>();
        List<BlockPos> chests = new ArrayList<>();
        for (BlockPos pos : BlockPos.iterate(home.add(-RADIUS, -3, -RADIUS), home.add(RADIUS, 3, RADIUS))) {
            BlockEntity be = world.getBlockEntity(pos);
            if (be instanceof AbstractFurnaceBlockEntity) furnaces.add(pos.toImmutable());
            else if (be instanceof ChestBlockEntity || be instanceof BarrelBlockEntity) chests.add(pos.toImmutable());
        }
        SimpleInventory bag = companion.getInventory();
        for (BlockPos pos : furnaces) {
            if (world.getBlockEntity(pos) instanceof AbstractFurnaceBlockEntity f && !f.getStack(2).isEmpty()
                    && canFit(bag, f.getStack(2))) {
                return choose(pos, Job.TAKE_OUTPUT);
            }
        }
        for (BlockPos pos : furnaces) {
            if (!(world.getBlockEntity(pos) instanceof AbstractFurnaceBlockEntity f)) continue;
            if (findSmeltable(world, f) >= 0) return choose(pos, Job.LOAD_INPUT);
            if (!f.getStack(0).isEmpty() && f.getStack(1).isEmpty() && findFuel() >= 0) {
                return choose(pos, Job.LOAD_FUEL);
            }
        }
        if (!chests.isEmpty() && hasStorable(!furnaces.isEmpty())) {
            BlockPos chest = bestChest(world, chests);
            if (chest != null) return choose(chest, Job.STORE);
        }
        return false;
    }

    private boolean choose(BlockPos pos, Job job) {
        this.target = pos;
        this.job = job;
        return true;
    }

    // ---------------------------------------------------------------- выполнение

    private void doJob() {
        ServerWorld world = (ServerWorld) companion.getWorld();
        BlockEntity be = world.getBlockEntity(target);
        SimpleInventory bag = companion.getInventory();
        switch (job) {
            case TAKE_OUTPUT -> {
                if (!(be instanceof AbstractFurnaceBlockEntity f)) return;
                ItemStack out = f.removeStack(2);
                ItemStack rest = bag.addStack(out);
                if (!rest.isEmpty()) f.setStack(2, rest);
                f.markDirty();
                world.playSound(null, target, SoundEvents.ENTITY_ITEM_PICKUP, SoundCategory.NEUTRAL, 0.4f, 1.0f);
                if (out.getCount() >= 8) companion.addFriendship(1);
            }
            case LOAD_INPUT -> {
                if (!(be instanceof AbstractFurnaceBlockEntity f)) return;
                int slot = findSmeltable(world, f);
                if (slot >= 0) moveInto(bag, slot, f, 0);
                if (f.getStack(1).isEmpty()) {
                    int fuel = findFuel();
                    if (fuel >= 0) moveInto(bag, fuel, f, 1);
                }
                f.markDirty();
                world.playSound(null, target, SoundEvents.BLOCK_FURNACE_FIRE_CRACKLE, SoundCategory.BLOCKS, 0.6f, 1.0f);
            }
            case LOAD_FUEL -> {
                if (!(be instanceof AbstractFurnaceBlockEntity f)) return;
                int fuel = findFuel();
                if (fuel >= 0) moveInto(bag, fuel, f, 1);
                f.markDirty();
            }
            case STORE -> store(world);
        }
    }

    private void store(ServerWorld world) {
        Inventory chest = HopperBlockEntity.getInventoryAt(world, target);
        if (chest == null) return;
        BlockState state = world.getBlockState(target);
        world.addSyncedBlockEvent(target, state.getBlock(), 1, 1);
        world.playSound(null, target, SoundEvents.BLOCK_CHEST_OPEN, SoundCategory.BLOCKS, 0.5f, 1.0f);
        SimpleInventory bag = companion.getInventory();
        boolean[] keep = keepMask(true);
        for (int i = 0; i < bag.size(); i++) {
            if (keep[i]) continue;
            ItemStack stack = bag.getStack(i);
            if (stack.isEmpty()) continue;
            ItemStack rest = HopperBlockEntity.transfer(null, chest, stack, null);
            bag.setStack(i, rest);
        }
        chest.markDirty();
        world.addSyncedBlockEvent(target, state.getBlock(), 1, 0);
        world.playSound(null, target, SoundEvents.BLOCK_CHEST_CLOSE, SoundCategory.BLOCKS, 0.5f, 1.0f);
    }

    private static void moveInto(SimpleInventory bag, int slot, AbstractFurnaceBlockEntity furnace, int furnaceSlot) {
        ItemStack from = bag.getStack(slot);
        ItemStack into = furnace.getStack(furnaceSlot);
        if (into.isEmpty()) {
            furnace.setStack(furnaceSlot, from.copy());
            bag.setStack(slot, ItemStack.EMPTY);
            return;
        }
        if (!ItemStack.areItemsAndComponentsEqual(into, from)) return;
        int move = Math.min(from.getCount(), into.getMaxCount() - into.getCount());
        into.increment(move);
        from.decrement(move);
    }

    // ---------------------------------------------------------------- что брать

    @Nullable
    private static RecipeType<?> recipeType(AbstractFurnaceBlockEntity furnace) {
        if (furnace instanceof SmokerBlockEntity) return RecipeType.SMOKING;
        if (furnace instanceof BlastFurnaceBlockEntity) return RecipeType.BLASTING;
        return RecipeType.SMELTING;
    }

    private static boolean smeltable(ServerWorld world, AbstractFurnaceBlockEntity furnace, ItemStack stack) {
        if (stack.isEmpty()) return false;
        RecipeType<?> type = recipeType(furnace);
        var input = new SingleStackRecipeInput(stack);
        var manager = world.getRecipeManager();
        if (type == RecipeType.SMOKING) return manager.getFirstMatch(RecipeType.SMOKING, input, world).isPresent();
        if (type == RecipeType.BLASTING) return manager.getFirstMatch(RecipeType.BLASTING, input, world).isPresent();
        return manager.getFirstMatch(RecipeType.SMELTING, input, world).isPresent();
    }

    /** Слот рюкзака с тем, что можно положить в эту печь (в пустой вход или к такому же). */
    private int findSmeltable(ServerWorld world, AbstractFurnaceBlockEntity furnace) {
        ItemStack input = furnace.getStack(0);
        if (!input.isEmpty() && input.getCount() >= input.getMaxCount()) return -1;
        SimpleInventory bag = companion.getInventory();
        for (int i = 0; i < bag.size(); i++) {
            ItemStack s = bag.getStack(i);
            if (s.isEmpty() || isFuelOnly(s)) continue;
            if (!input.isEmpty() && !ItemStack.areItemsAndComponentsEqual(input, s)) continue;
            if (smeltable(world, furnace, s)) return i;
        }
        return -1;
    }

    private static boolean isFuelOnly(ItemStack s) {
        return AbstractFurnaceBlockEntity.canUseAsFuel(s) && !s.contains(DataComponentTypes.FOOD);
    }

    private int findFuel() {
        SimpleInventory bag = companion.getInventory();
        for (int i = 0; i < bag.size(); i++) {
            ItemStack s = bag.getStack(i);
            if (!s.isEmpty() && AbstractFurnaceBlockEntity.canUseAsFuel(s) && !s.isDamageable()) return i;
        }
        return -1;
    }

    /** Что остаётся в рюкзаке: снаряжение, стрелы, еда, немного топлива и сырья для печи. */
    private boolean[] keepMask(boolean furnaceNear) {
        SimpleInventory bag = companion.getInventory();
        boolean[] keep = new boolean[bag.size()];
        int fuelKept = 0;
        for (int i = 0; i < bag.size(); i++) {
            ItemStack s = bag.getStack(i);
            if (s.isEmpty()) continue;
            Item item = s.getItem();
            if (s.isDamageable() || item instanceof ArrowItem || s.contains(DataComponentTypes.FOOD)) {
                keep[i] = true;
            } else if (furnaceNear && AbstractFurnaceBlockEntity.canUseAsFuel(s) && fuelKept < 1) {
                keep[i] = true;
                fuelKept++;
            }
        }
        return keep;
    }

    private boolean hasStorable(boolean furnaceNear) {
        boolean[] keep = keepMask(furnaceNear);
        SimpleInventory bag = companion.getInventory();
        for (int i = 0; i < bag.size(); i++) {
            if (!keep[i] && !bag.getStack(i).isEmpty()) return true;
        }
        return false;
    }

    /** Сундук, где уже лежит что-то из того, что надо убрать; иначе любой со свободным местом. */
    @Nullable
    private BlockPos bestChest(ServerWorld world, List<BlockPos> chests) {
        boolean[] keep = keepMask(true);
        SimpleInventory bag = companion.getInventory();
        Set<Item> toStore = new java.util.HashSet<>();
        for (int i = 0; i < bag.size(); i++) {
            if (!keep[i] && !bag.getStack(i).isEmpty()) toStore.add(bag.getStack(i).getItem());
        }
        BlockPos withSpace = null;
        for (BlockPos pos : chests) {
            Inventory inv = HopperBlockEntity.getInventoryAt(world, pos);
            if (inv == null) continue;
            boolean space = false;
            for (int i = 0; i < inv.size(); i++) {
                if (inv.getStack(i).isEmpty()) {
                    space = true;
                    break;
                }
            }
            if (inv.containsAny(toStore) && space) return pos;
            if (space && withSpace == null) withSpace = pos;
        }
        return withSpace;
    }

    private static boolean canFit(SimpleInventory bag, ItemStack stack) {
        return bag.canInsert(stack);
    }
}
