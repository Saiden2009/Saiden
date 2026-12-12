package com.saiden.druzhok.entity.goal;

import com.saiden.druzhok.entity.CompanionEntity;
import com.saiden.druzhok.entity.CompanionMode;
import com.saiden.druzhok.entity.Skill;
import com.saiden.druzhok.entity.Branch;
import com.saiden.druzhok.entity.Perk;
import net.fabricmc.fabric.api.tag.convention.v2.ConventionalBlockTags;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.CropBlock;
import net.minecraft.block.LeavesBlock;
import net.minecraft.block.entity.BlockEntity;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.entity.ai.goal.Goal;
import net.minecraft.fluid.Fluids;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import net.minecraft.registry.Registries;
import net.minecraft.registry.tag.BlockTags;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.util.Hand;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;
import net.minecraft.util.math.MathHelper;
import net.minecraft.util.math.Vec3d;
import net.minecraft.world.World;

import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Работа: копает руду, рубит деревья или собирает урожай. */
public class WorkGoal extends Goal {
    private static final int GIVE_UP_TICKS = 200;

    private final CompanionEntity companion;
    private final Set<Long> unreachable = new HashSet<>();
    private CompanionMode workingMode;
    private BlockPos target;
    private int breakProgress;
    private int breakNeeded;
    private int ticksOnTarget;
    private int searchCooldown;
    private int repathTicks;
    /** Жила: где добыли последнюю руду и какую. */
    private BlockPos veinFrom;
    private Block veinBlock;

    public WorkGoal(CompanionEntity companion) {
        this.companion = companion;
        this.setControls(EnumSet.of(Control.MOVE, Control.LOOK));
    }

    private boolean canWork() {
        CompanionMode mode = companion.getMode();
        return mode.isWork() && companion.hasSkill(Skill.WORKER) && !companion.isSitting()
                && companion.getTarget() == null && !companion.isLeashed() && companion.getHunger() > 0
                && companion.getWorld() instanceof ServerWorld;
    }

    @Override
    public boolean canStart() {
        if (companion.getMode().isWork() && companion.getHunger() <= 0) {
            companion.complainStarving();
        }
        if (!canWork()) return false;
        if (--searchCooldown > 0) return false;
        searchCooldown = 20;
        if (companion.age % 1200 == 0) unreachable.clear();
        workingMode = companion.getMode();
        target = findTarget();
        return target != null;
    }

    @Override
    public boolean shouldContinue() {
        return canWork() && target != null && companion.getMode() == workingMode
                && isValidTarget(target) && ticksOnTarget < GIVE_UP_TICKS;
    }

    @Override
    public void start() {
        breakProgress = 0;
        breakNeeded = 0;
        ticksOnTarget = 0;
        repathTicks = 0;
        if (workingMode == CompanionMode.MINE && target != null) {
            BlockState state = companion.getWorld().getBlockState(target);
            if (isValuable(state)) companion.sayOreFound(target, state);
        }
    }

    @Override
    public void stop() {
        if (target != null) {
            companion.getWorld().setBlockBreakingInfo(companion.getId(), target, -1);
            if (ticksOnTarget >= GIVE_UP_TICKS) unreachable.add(target.asLong());
        }
        target = null;
        companion.getNavigation().stop();
    }

    @Override
    public boolean shouldRunEveryTick() {
        return true;
    }

    @Override
    public void tick() {
        if (target == null) return;
        Vec3d center = Vec3d.ofCenter(target);
        companion.getLookControl().lookAt(center.x, center.y, center.z);

        double reach = workingMode == CompanionMode.WOOD ? 5.0 : 4.0;
        if (companion.getEyePos().squaredDistanceTo(center) > reach * reach) {
            ticksOnTarget++;
            if (--repathTicks <= 0) {
                repathTicks = 20;
                companion.getNavigation().startMovingTo(center.x, target.getY(), center.z, 1.0);
            }
            return;
        }

        companion.getNavigation().stop();
        World world = companion.getWorld();
        BlockState state = world.getBlockState(target);
        if (breakNeeded == 0) {
            breakNeeded = computeBreakTicks(state);
        }
        breakProgress++;
        if (breakProgress % 5 == 1) {
            companion.swingHand(Hand.MAIN_HAND);
        }
        int stage = MathHelper.clamp(breakProgress * 10 / breakNeeded, 0, 9);
        world.setBlockBreakingInfo(companion.getId(), target, stage);

        if (breakProgress >= breakNeeded) {
            harvest((ServerWorld) world, target, state);
            world.setBlockBreakingInfo(companion.getId(), target, -1);
            target = null;
        }
    }

    private int computeBreakTicks(BlockState state) {
        float hardness = state.getHardness(companion.getWorld(), target);
        float speed = Math.max(1.0f, companion.getMainHandStack().getMiningSpeedMultiplier(state));
        int ticks = MathHelper.ceil(hardness * 30.0f / speed);
        if (companion.hasSkill(Skill.MASTER)) ticks /= 2;
        return MathHelper.clamp(ticks, 4, 200);
    }

    private void harvest(ServerWorld world, BlockPos pos, BlockState state) {
        ItemStack tool = companion.getMainHandStack();
        BlockEntity blockEntity = world.getBlockEntity(pos);
        List<ItemStack> drops = Block.getDroppedStacks(state, world, pos, blockEntity, companion, tool);
        state.onStacksDropped(world, pos, tool, true); // опыт за руду
        if (Registries.BLOCK.getId(state.getBlock()).getPath().contains("diamond_ore")) {
            companion.getDiary().onDiamond(world);
        }
        world.breakBlock(pos, false, companion);

        if (workingMode == CompanionMode.MINE && state.isIn(ConventionalBlockTags.ORES)) {
            minePerks(world, pos, state, drops);
            companion.addBranchXp(Branch.MINE, isValuable(state) ? 3 : 1);
        } else if (workingMode == CompanionMode.WOOD && state.isIn(BlockTags.LOGS)) {
            int felled = companion.hasPerk(Perk.TIMBER) ? fellTree(world, pos, state, tool, drops) : 0;
            companion.addBranchXp(Branch.NATURE, 1 + felled / 2);
        } else if (workingMode == CompanionMode.FARM && state.getBlock() instanceof CropBlock) {
            if (companion.hasPerk(Perk.GREEN) && companion.getRandom().nextFloat() < 0.3f && !drops.isEmpty()) {
                drops.add(drops.get(0).copyWithCount(1));
            }
            companion.addBranchXp(Branch.NATURE, 1);
        }

        if (workingMode == CompanionMode.FARM && state.getBlock() instanceof CropBlock crop) {
            replant(world, pos, crop, drops);
        }
        if (workingMode == CompanionMode.WOOD && state.isIn(BlockTags.LOGS)) {
            plantSapling(world, pos, state);
        }

        for (ItemStack drop : drops) {
            ItemStack rest = companion.insertStack(drop);
            if (!rest.isEmpty()) Block.dropStack(world, pos, rest);
        }

        if (!tool.isEmpty() && tool.isDamageable() && state.getHardness(world, pos) != 0.0f) {
            tool.damage(1, companion, EquipmentSlot.MAINHAND);
        }
        companion.onBlockHarvested();
    }

    /** Удача, жила и находки. */
    private void minePerks(ServerWorld world, BlockPos pos, BlockState state, List<ItemStack> drops) {
        float luck = companion.hasPerk(Perk.LUCK3) ? 0.5f : companion.hasPerk(Perk.LUCK2) ? 0.35f
                : companion.hasPerk(Perk.LUCK1) ? 0.2f : 0.0f;
        if (luck > 0 && !drops.isEmpty() && companion.getRandom().nextFloat() < luck) {
            ItemStack first = drops.get(0);
            if (!first.isOf(state.getBlock().asItem())) drops.add(first.copyWithCount(1)); // руда, не сам блок
        }
        if (companion.hasPerk(Perk.VEIN)) {
            veinFrom = pos.toImmutable();
            veinBlock = state.getBlock();
        }
        if (companion.hasPerk(Perk.FINDS) && companion.getRandom().nextFloat() < 0.03f) {
            var params = new net.minecraft.loot.context.LootContextParameterSet.Builder(world)
                    .add(net.minecraft.loot.context.LootContextParameters.ORIGIN, Vec3d.ofCenter(pos))
                    .add(net.minecraft.loot.context.LootContextParameters.THIS_ENTITY, companion)
                    .build(net.minecraft.loot.context.LootContextTypes.CHEST);
            var table = world.getServer().getReloadableRegistries()
                    .getLootTable(net.minecraft.loot.LootTables.SIMPLE_DUNGEON_CHEST);
            List<ItemStack> loot = table.generateLoot(params);
            if (!loot.isEmpty()) {
                ItemStack find = loot.get(companion.getRandom().nextInt(loot.size()));
                drops.add(find);
                companion.notifyOwner(net.minecraft.text.Text.translatable("message.druzhok.find",
                        companion.getDisplayName(), find.toHoverableText())
                        .formatted(net.minecraft.util.Formatting.LIGHT_PURPLE));
            }
        }
    }

    /** Дровосек: валит всё дерево целиком (брёвна того же вида, что держатся на этом). */
    private int fellTree(ServerWorld world, BlockPos base, BlockState log, ItemStack tool, List<ItemStack> drops) {
        java.util.ArrayDeque<BlockPos> queue = new java.util.ArrayDeque<>();
        Set<BlockPos> seen = new HashSet<>();
        queue.add(base);
        seen.add(base);
        int felled = 0;
        while (!queue.isEmpty() && felled < 64) {
            BlockPos at = queue.poll();
            for (BlockPos n : BlockPos.iterate(at.add(-1, 0, -1), at.add(1, 1, 1))) {
                if (n.getY() < base.getY() || !seen.add(n.toImmutable())) continue;
                BlockState s = world.getBlockState(n);
                if (!s.isOf(log.getBlock())) continue;
                BlockPos imm = n.toImmutable();
                drops.addAll(Block.getDroppedStacks(s, world, imm, null, companion, tool));
                world.breakBlock(imm, false, companion);
                if (!tool.isEmpty() && tool.isDamageable()) {
                    tool.damage(1, companion, EquipmentSlot.MAINHAND);
                    if (tool.isEmpty()) return felled + 1; // топор сломался
                }
                queue.add(imm);
                felled++;
            }
        }
        return felled;
    }

    /** Срубил нижнее бревно на земле — сажает саженец (того же дерева, если есть в рюкзаке). */
    private void plantSapling(ServerWorld world, BlockPos pos, BlockState log) {
        if (!world.getBlockState(pos.down()).isIn(BlockTags.DIRT) || !world.getBlockState(pos).isAir()) return;
        String wood = Registries.BLOCK.getId(log.getBlock()).getPath().replace("stripped_", "").replace("_log", "")
                .replace("_wood", "");
        var inv = companion.getInventory();
        int any = -1;
        int same = -1;
        for (int i = 0; i < inv.size(); i++) {
            ItemStack s = inv.getStack(i);
            if (!s.isIn(net.minecraft.registry.tag.ItemTags.SAPLINGS)
                    || !(s.getItem() instanceof net.minecraft.item.BlockItem)) continue;
            if (any < 0) any = i;
            if (Registries.ITEM.getId(s.getItem()).getPath().startsWith(wood + "_")) {
                same = i;
                break;
            }
        }
        int slot = same >= 0 ? same : any;
        if (slot < 0) return;
        Block sapling = ((net.minecraft.item.BlockItem) inv.getStack(slot).getItem()).getBlock();
        BlockState planted = sapling.getDefaultState();
        if (!planted.canPlaceAt(world, pos)) return;
        world.setBlockState(pos, planted);
        world.playSound(null, pos, net.minecraft.sound.SoundEvents.BLOCK_GRASS_PLACE,
                net.minecraft.sound.SoundCategory.BLOCKS, 0.8f, 1.0f);
        inv.removeStack(slot, 1);
    }

    private void replant(ServerWorld world, BlockPos pos, CropBlock crop, List<ItemStack> drops) {
        Item seed = crop.asItem();
        boolean haveSeed = false;
        for (ItemStack drop : drops) {
            if (drop.isOf(seed)) {
                drop.decrement(1);
                haveSeed = true;
                break;
            }
        }
        if (!haveSeed) {
            var inv = companion.getInventory();
            for (int i = 0; i < inv.size(); i++) {
                if (inv.getStack(i).isOf(seed)) {
                    inv.removeStack(i, 1);
                    haveSeed = true;
                    break;
                }
            }
        }
        if (haveSeed) {
            world.setBlockState(pos, crop.getDefaultState());
        }
    }

    private static boolean isValuable(BlockState state) {
        String path = Registries.BLOCK.getId(state.getBlock()).getPath();
        return path.contains("diamond") || path.contains("emerald") || path.contains("gold_ore")
                || path.contains("ancient_debris") || path.contains("lapis");
    }

    private BlockPos findTarget() {
        if (workingMode == CompanionMode.MINE && veinFrom != null) {
            for (BlockPos pos : BlockPos.iterateOutwards(veinFrom, 1, 1, 1)) {
                if (isValidTarget(pos)) return pos.toImmutable();
            }
            veinFrom = null;
        }
        int horizontal = workingMode == CompanionMode.WOOD ? 10 : 8;
        int vertical = switch (workingMode) {
            case FARM -> 2;
            case WOOD -> 6;
            default -> 5;
        };
        for (BlockPos pos : BlockPos.iterateOutwards(companion.getBlockPos(), horizontal, vertical, horizontal)) {
            if (isValidTarget(pos)) return pos.toImmutable();
        }
        return null;
    }

    private boolean isValidTarget(BlockPos pos) {
        if (unreachable.contains(pos.asLong())) return false;
        World world = companion.getWorld();
        BlockState state = world.getBlockState(pos);
        return switch (workingMode) {
            case MINE -> state.isIn(ConventionalBlockTags.ORES)
                    && (isExposed(world, pos) || inVein(pos, state))
                    && companion.hasToolFor(state);
            case WOOD -> state.isIn(BlockTags.LOGS) && hasNaturalLeavesAbove(world, pos);
            case FARM -> state.getBlock() instanceof CropBlock crop && crop.isMature(state);
            default -> false;
        };
    }

    private boolean inVein(BlockPos pos, BlockState state) {
        return veinFrom != null && state.isOf(veinBlock) && Math.abs(pos.getX() - veinFrom.getX()) <= 1
                && Math.abs(pos.getY() - veinFrom.getY()) <= 1 && Math.abs(pos.getZ() - veinFrom.getZ()) <= 1;
    }

    private static boolean isExposed(World world, BlockPos pos) {
        for (Direction dir : Direction.values()) {
            BlockPos n = pos.offset(dir);
            BlockState s = world.getBlockState(n);
            if (s.getCollisionShape(world, n).isEmpty() && !s.getFluidState().isOf(Fluids.LAVA)
                    && !s.getFluidState().isOf(Fluids.FLOWING_LAVA)) {
                return true;
            }
        }
        return false;
    }

    /** Рубим только «дикие» деревья — постройки игроков из брёвен не трогаем. */
    private static boolean hasNaturalLeavesAbove(World world, BlockPos pos) {
        for (BlockPos p : BlockPos.iterate(pos.add(-2, 0, -2), pos.add(2, 8, 2))) {
            BlockState s = world.getBlockState(p);
            if (s.getBlock() instanceof LeavesBlock && !s.get(LeavesBlock.PERSISTENT)) {
                return true;
            }
        }
        return false;
    }
}
