package com.saiden.druzhok.entity;

import com.saiden.druzhok.entity.goal.GuardPostGoal;
import com.saiden.druzhok.entity.goal.WorkGoal;
import net.minecraft.block.BlockState;
import net.minecraft.block.Blocks;
import net.minecraft.component.DataComponentTypes;
import net.minecraft.component.type.AttributeModifiersComponent;
import net.minecraft.component.type.FoodComponent;
import net.minecraft.entity.Entity;
import net.minecraft.entity.EntityType;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.entity.ItemEntity;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.ai.goal.ActiveTargetGoal;
import net.minecraft.entity.ai.goal.AttackWithOwnerGoal;
import net.minecraft.entity.ai.goal.FollowOwnerGoal;
import net.minecraft.entity.ai.goal.LookAroundGoal;
import net.minecraft.entity.ai.goal.LookAtEntityGoal;
import net.minecraft.entity.ai.goal.MeleeAttackGoal;
import net.minecraft.entity.ai.goal.RevengeGoal;
import net.minecraft.entity.ai.goal.SitGoal;
import net.minecraft.entity.ai.goal.SwimGoal;
import net.minecraft.entity.ai.goal.TrackOwnerAttackerGoal;
import net.minecraft.entity.ai.goal.WanderAroundFarGoal;
import net.minecraft.entity.attribute.DefaultAttributeContainer;
import net.minecraft.entity.attribute.EntityAttributes;
import net.minecraft.entity.damage.DamageSource;
import net.minecraft.entity.data.DataTracker;
import net.minecraft.entity.data.TrackedData;
import net.minecraft.entity.data.TrackedDataHandlerRegistry;
import net.minecraft.entity.effect.StatusEffectInstance;
import net.minecraft.entity.effect.StatusEffects;
import net.minecraft.entity.mob.CreeperEntity;
import net.minecraft.entity.mob.GhastEntity;
import net.minecraft.entity.mob.HostileEntity;
import net.minecraft.entity.mob.MobEntity;
import net.minecraft.entity.passive.PassiveEntity;
import net.minecraft.entity.passive.TameableEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.inventory.SimpleInventory;
import net.minecraft.item.ItemStack;
import net.minecraft.item.ArmorItem;
import net.minecraft.item.ArrowItem;
import net.minecraft.item.BowItem;
import net.minecraft.item.Items;
import net.minecraft.item.MiningToolItem;
import net.minecraft.item.SwordItem;
import net.minecraft.entity.projectile.PersistentProjectileEntity;
import net.minecraft.entity.projectile.ProjectileUtil;
import net.minecraft.registry.tag.DamageTypeTags;
import com.saiden.druzhok.entity.goal.CompanionRangedGoal;
import net.minecraft.component.type.ChargedProjectilesComponent;
import net.minecraft.entity.ai.RangedAttackMob;
import net.minecraft.item.CrossbowItem;
import net.minecraft.item.ShieldItem;
import net.minecraft.util.math.Vec3d;
import net.minecraft.nbt.NbtCompound;
import net.minecraft.nbt.NbtElement;
import net.minecraft.registry.tag.ItemTags;
import net.minecraft.screen.GenericContainerScreenHandler;
import net.minecraft.screen.SimpleNamedScreenHandlerFactory;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.SoundEvents;
import net.minecraft.text.Text;
import net.minecraft.util.ActionResult;
import net.minecraft.util.Formatting;
import net.minecraft.util.Hand;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.MathHelper;
import net.minecraft.world.World;
import org.jetbrains.annotations.Nullable;

import java.util.List;

public class CompanionEntity extends TameableEntity {
    /** Очки дружбы, необходимые для каждого уровня (индекс = уровень - 1). */
    public static final int[] LEVEL_THRESHOLDS = {0, 50, 120, 220, 350, 500, 700, 950, 1250, 1600};
    public static final int MAX_LEVEL = LEVEL_THRESHOLDS.length;
    public static final int MAX_FRIENDSHIP = 2000;
    public static final int INVENTORY_SIZE = 27;

    private static final TrackedData<Integer> FRIENDSHIP =
            DataTracker.registerData(CompanionEntity.class, TrackedDataHandlerRegistry.INTEGER);
    private static final TrackedData<Integer> MODE =
            DataTracker.registerData(CompanionEntity.class, TrackedDataHandlerRegistry.INTEGER);

    private final SimpleInventory inventory = new SimpleInventory(INVENTORY_SIZE);
    @Nullable
    private BlockPos guardPos;
    private int treatCooldown;
    private int healOwnerCooldown;
    private int rescueCooldown;
    private int harvestedBlocks;
    private boolean usingRanged;
    private int shieldTicks;
    @Nullable
    private CreeperEntity fusingCreeper;

    private static final EquipmentSlot[] ARMOR_SLOTS =
            {EquipmentSlot.HEAD, EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET};

    public CompanionEntity(EntityType<? extends TameableEntity> type, World world) {
        super(type, world);
        this.setEquipmentDropChance(EquipmentSlot.MAINHAND, 2.0f);
        for (EquipmentSlot slot : ARMOR_SLOTS) {
            this.setEquipmentDropChance(slot, 2.0f); // броня всегда выпадает при смерти
        }
        this.setEquipmentDropChance(EquipmentSlot.OFFHAND, 2.0f);
        this.setCanPickUpLoot(false);
    }

    public static DefaultAttributeContainer.Builder createCompanionAttributes() {
        return MobEntity.createMobAttributes()
                .add(EntityAttributes.GENERIC_MAX_HEALTH, 20.0)
                .add(EntityAttributes.GENERIC_MOVEMENT_SPEED, 0.3)
                .add(EntityAttributes.GENERIC_ATTACK_DAMAGE, 3.0)
                .add(EntityAttributes.GENERIC_ARMOR, 0.0)
                .add(EntityAttributes.GENERIC_FOLLOW_RANGE, 32.0);
    }

    @Override
    protected void initDataTracker(DataTracker.Builder builder) {
        super.initDataTracker(builder);
        builder.add(FRIENDSHIP, 0);
        builder.add(MODE, CompanionMode.FOLLOW.ordinal());
    }

    @Override
    protected void initGoals() {
        this.goalSelector.add(1, new SwimGoal(this));
        this.goalSelector.add(2, new SitGoal(this));
        this.goalSelector.add(3, new CompanionRangedGoal(this));
        this.goalSelector.add(4, new MeleeAttackGoal(this, 1.2, true));
        this.goalSelector.add(5, new FollowOwnerGoal(this, 1.0, 8.0f, 2.5f) {
            @Override
            public boolean canStart() {
                return getMode() == CompanionMode.FOLLOW && super.canStart();
            }

            @Override
            public boolean shouldContinue() {
                return getMode() == CompanionMode.FOLLOW && super.shouldContinue();
            }
        });
        this.goalSelector.add(6, new GuardPostGoal(this));
        this.goalSelector.add(7, new WorkGoal(this));
        this.goalSelector.add(8, new WanderAroundFarGoal(this, 0.8));
        this.goalSelector.add(9, new LookAtEntityGoal(this, PlayerEntity.class, 8.0f));
        this.goalSelector.add(10, new LookAroundGoal(this));

        this.targetSelector.add(1, new TrackOwnerAttackerGoal(this));
        this.targetSelector.add(2, new AttackWithOwnerGoal(this));
        this.targetSelector.add(3, new RevengeGoal(this).setGroupRevenge());
        this.targetSelector.add(4, new ActiveTargetGoal<>(this, HostileEntity.class, 10, true, false, this::shouldHunt));
    }

    // ---------------------------------------------------------------- дружба

    public int getFriendship() {
        return this.dataTracker.get(FRIENDSHIP);
    }

    public int getCompanionLevel() {
        return levelFor(getFriendship());
    }

    public static int levelFor(int friendship) {
        int level = 1;
        for (int i = 0; i < LEVEL_THRESHOLDS.length; i++) {
            if (friendship >= LEVEL_THRESHOLDS[i]) level = i + 1;
        }
        return level;
    }

    public boolean hasSkill(Skill skill) {
        return getCompanionLevel() >= skill.level;
    }

    public void setFriendship(int value) {
        int oldLevel = getCompanionLevel();
        this.dataTracker.set(FRIENDSHIP, Math.max(0, Math.min(MAX_FRIENDSHIP, value)));
        int newLevel = getCompanionLevel();
        if (newLevel != oldLevel) {
            applyLevelStats(newLevel > oldLevel);
            if (newLevel > oldLevel) onLevelUp(oldLevel, newLevel);
        }
    }

    public void addFriendship(int amount) {
        if (amount == 0) return;
        setFriendship(getFriendship() + amount);
        if (amount > 0) {
            this.getWorld().sendEntityStatus(this, (byte) 7); // сердечки
        } else {
            this.getWorld().sendEntityStatus(this, (byte) 6); // дымок
        }
    }

    private void onLevelUp(int oldLevel, int newLevel) {
        this.playSound(SoundEvents.ENTITY_PLAYER_LEVELUP, 1.0f, 1.0f);
        notifyOwner(Text.translatable("message.druzhok.level_up", getDisplayName(), newLevel)
                .formatted(Formatting.GOLD));
        for (Skill skill : Skill.values()) {
            if (skill.level > oldLevel && skill.level <= newLevel) {
                notifyOwner(Text.translatable("message.druzhok.skill_unlocked",
                        skill.displayName().copy().formatted(Formatting.AQUA), skill.description())
                        .formatted(Formatting.GRAY));
            }
        }
    }

    /** Характеристики растут вместе с уровнем дружбы. */
    private void applyLevelStats(boolean refill) {
        int level = getCompanionLevel();
        setBase(EntityAttributes.GENERIC_MAX_HEALTH, 20.0 + 3.0 * (level - 1));
        setBase(EntityAttributes.GENERIC_ATTACK_DAMAGE, 3.0 + 0.5 * (level - 1));
        setBase(EntityAttributes.GENERIC_ARMOR, level / 2.0);
        setBase(EntityAttributes.GENERIC_MOVEMENT_SPEED, hasSkill(Skill.SWIFT) ? 0.36 : 0.3);
        if (refill) {
            this.setHealth(this.getMaxHealth());
        } else if (this.getHealth() > this.getMaxHealth()) {
            this.setHealth(this.getMaxHealth());
        }
    }

    private void setBase(net.minecraft.registry.entry.RegistryEntry<net.minecraft.entity.attribute.EntityAttribute> attr,
                         double value) {
        var instance = this.getAttributeInstance(attr);
        if (instance != null) instance.setBaseValue(value);
    }

    // ---------------------------------------------------------------- режимы

    public CompanionMode getMode() {
        int i = this.dataTracker.get(MODE);
        CompanionMode[] all = CompanionMode.values();
        return i >= 0 && i < all.length ? all[i] : CompanionMode.FOLLOW;
    }

    /** @return false, если режим ещё не открыт на текущем уровне */
    public boolean setMode(CompanionMode mode) {
        if (!hasSkill(mode.requiredSkill)) return false;
        this.dataTracker.set(MODE, mode.ordinal());
        boolean stay = mode == CompanionMode.STAY;
        this.setSitting(stay);
        this.setInSittingPose(stay);
        this.getNavigation().stop();
        if (stay) this.setTarget(null);
        this.guardPos = mode == CompanionMode.GUARD ? this.getBlockPos() : null;
        return true;
    }

    public CompanionMode nextUnlockedMode() {
        CompanionMode[] all = CompanionMode.values();
        int start = getMode().ordinal();
        for (int step = 1; step <= all.length; step++) {
            CompanionMode candidate = all[(start + step) % all.length];
            if (hasSkill(candidate.requiredSkill)) return candidate;
        }
        return CompanionMode.FOLLOW;
    }

    @Nullable
    public BlockPos getGuardPos() {
        return guardPos;
    }

    // ---------------------------------------------------------------- инвентарь

    public SimpleInventory getInventory() {
        return inventory;
    }

    /** Кладёт предмет в рюкзак, возвращает то, что не поместилось. */
    public ItemStack insertStack(ItemStack stack) {
        return inventory.addStack(stack);
    }

    public boolean hasToolFor(BlockState state) {
        if (!state.isToolRequired()) return true;
        if (getMainHandStack().isSuitableFor(state)) return true;
        for (int i = 0; i < inventory.size(); i++) {
            if (inventory.getStack(i).isSuitableFor(state)) return true;
        }
        return false;
    }

    public void onBlockHarvested() {
        if (++harvestedBlocks >= 25) {
            harvestedBlocks = 0;
            addFriendship(1);
        }
    }

    private void openInventory(PlayerEntity player) {
        player.openHandledScreen(new SimpleNamedScreenHandlerFactory(
                (syncId, playerInv, p) -> GenericContainerScreenHandler.createGeneric9x3(syncId, playerInv, inventory),
                Text.translatable("container.druzhok.backpack", getDisplayName())));
    }

    private static double weaponScore(ItemStack stack) {
        if (stack.isEmpty()) return 0;
        double score = 0;
        AttributeModifiersComponent mods = stack.getOrDefault(DataComponentTypes.ATTRIBUTE_MODIFIERS,
                AttributeModifiersComponent.DEFAULT);
        for (AttributeModifiersComponent.Entry entry : mods.modifiers()) {
            if (entry.attribute().equals(EntityAttributes.GENERIC_ATTACK_DAMAGE)) {
                score += entry.modifier().value();
            }
        }
        return score;
    }

    private static double toolScore(ItemStack stack, BlockState sample) {
        if (stack.isEmpty()) return 0;
        float speed = stack.getMiningSpeedMultiplier(sample);
        return speed > 1.0f ? speed : 0;
    }

    /** Берёт в руку лучший предмет для текущего занятия и надевает лучшую броню. */
    private void updateEquipment() {
        if (usingRanged) {
            equipRanged();
        } else {
            CompanionMode mode = getMode();
            boolean fighting = getTarget() != null;
            if (!fighting && mode == CompanionMode.MINE) {
                equipBest(s -> toolScore(s, Blocks.STONE.getDefaultState()));
            } else if (!fighting && mode == CompanionMode.WOOD) {
                equipBest(s -> toolScore(s, Blocks.OAK_LOG.getDefaultState()));
            } else if (!fighting && mode == CompanionMode.FARM) {
                equipBest(s -> s.isIn(ItemTags.HOES) ? 1 : 0);
            } else {
                equipBest(CompanionEntity::weaponScore);
            }
        }
        equipBestArmor();
        equipBestShield();
    }

    private void equipBest(java.util.function.ToDoubleFunction<ItemStack> score) {
        ItemStack hand = getMainHandStack();
        double best = score.applyAsDouble(hand);
        int bestSlot = -1;
        for (int i = 0; i < inventory.size(); i++) {
            double s = score.applyAsDouble(inventory.getStack(i));
            if (s > best) {
                best = s;
                bestSlot = i;
            }
        }
        if (bestSlot >= 0) {
            ItemStack chosen = inventory.getStack(bestSlot);
            inventory.setStack(bestSlot, hand);
            equipStack(EquipmentSlot.MAINHAND, chosen);
        }
    }

    // ---------------------------------------------------------------- броня

    private static double armorScore(ItemStack stack, EquipmentSlot slot) {
        if (stack.getItem() instanceof ArmorItem armor && armor.getSlotType() == slot) {
            return 1.0 + armor.getProtection() + armor.getToughness() * 0.5;
        }
        return 0;
    }

    private void equipBestArmor() {
        for (EquipmentSlot slot : ARMOR_SLOTS) {
            ItemStack worn = getEquippedStack(slot);
            double best = armorScore(worn, slot);
            int bestSlot = -1;
            for (int i = 0; i < inventory.size(); i++) {
                double s = armorScore(inventory.getStack(i), slot);
                if (s > best) {
                    best = s;
                    bestSlot = i;
                }
            }
            if (bestSlot >= 0) {
                ItemStack chosen = inventory.getStack(bestSlot);
                inventory.setStack(bestSlot, worn);
                equipStack(slot, chosen);
            }
        }
    }

    /** Надеть броню из рук хозяина; старая отправляется в рюкзак. */
    private boolean wearFromHand(PlayerEntity player, ItemStack stack) {
        if (!(stack.getItem() instanceof ArmorItem armor)) return false;
        EquipmentSlot slot = armor.getSlotType();
        ItemStack old = getEquippedStack(slot);
        equipStack(slot, stack.copyWithCount(1));
        stack.decrementUnlessCreative(1, player);
        if (!old.isEmpty()) {
            ItemStack rest = insertStack(old);
            if (!rest.isEmpty()) player.getInventory().offerOrDrop(rest);
        }
        playSound(SoundEvents.ITEM_ARMOR_EQUIP_GENERIC.value(), 1.0f, 1.0f);
        return true;
    }

    /** Ножницы: снять всю броню и отдать хозяину. */
    private boolean undress(PlayerEntity player) {
        boolean any = false;
        for (EquipmentSlot slot : ARMOR_SLOTS) {
            ItemStack worn = getEquippedStack(slot);
            if (!worn.isEmpty()) {
                equipStack(slot, ItemStack.EMPTY);
                player.getInventory().offerOrDrop(worn);
                any = true;
            }
        }
        if (any) playSound(SoundEvents.ITEM_ARMOR_UNEQUIP_WOLF, 1.0f, 1.0f);
        return any;
    }

    @Override
    public void damageArmor(DamageSource source, float amount) {
        if (amount <= 0 || source.isIn(DamageTypeTags.BYPASSES_ARMOR)) return;
        int damage = Math.max(1, (int) (amount / 4.0f));
        for (EquipmentSlot slot : ARMOR_SLOTS) {
            ItemStack stack = getEquippedStack(slot);
            if (stack.getItem() instanceof ArmorItem && stack.isDamageable()) {
                stack.damage(damage, this, slot);
            }
        }
    }

    // ---------------------------------------------------------------- щит

    private void equipBestShield() {
        ItemStack off = getOffHandStack();
        if (off.getItem() instanceof ShieldItem) return;
        for (int i = 0; i < inventory.size(); i++) {
            ItemStack candidate = inventory.getStack(i);
            if (candidate.getItem() instanceof ShieldItem) {
                inventory.setStack(i, off);
                equipStack(EquipmentSlot.OFFHAND, candidate);
                return;
            }
        }
    }

    private boolean hasShield() {
        return getOffHandStack().getItem() instanceof ShieldItem;
    }

    /** Когда поднимать щит: после удара, против стрелков вблизи и рядом с шипящим крипером. */
    private boolean shouldRaiseShield() {
        if (!hasShield() || usingRanged) return false;
        if (fusingCreeper != null) return true;
        if (shieldTicks > 0) return true;
        LivingEntity target = getTarget();
        return target instanceof RangedAttackMob && target.isAlive() && squaredDistanceTo(target) < 12 * 12;
    }

    private void tickShield() {
        if (shieldTicks > 0) shieldTicks--;
        if (age % 5 == 0) {
            fusingCreeper = getWorld().getEntitiesByClass(CreeperEntity.class, getBoundingBox().expand(6.0),
                    c -> c.isAlive() && c.getFuseSpeed() > 0).stream().findFirst().orElse(null);
        }
        if (fusingCreeper != null) {
            getLookControl().lookAt(fusingCreeper, 30.0f, 30.0f);
        }
        boolean raise = shouldRaiseShield();
        boolean raised = isUsingItem() && getActiveHand() == Hand.OFF_HAND;
        if (raise && !raised && !isUsingItem()) {
            setCurrentHand(Hand.OFF_HAND);
        } else if (!raise && raised) {
            clearActiveItem();
        }
    }

    @Override
    public void damageShield(float amount) {
        ItemStack shield = getActiveItem();
        if (!(shield.getItem() instanceof ShieldItem) || amount < 3.0f) return;
        int damage = 1 + MathHelper.floor(amount);
        Hand hand = getActiveHand();
        shield.damage(damage, this, hand == Hand.MAIN_HAND ? EquipmentSlot.MAINHAND : EquipmentSlot.OFFHAND);
        if (shield.isEmpty()) {
            clearActiveItem();
            playSound(SoundEvents.ITEM_SHIELD_BREAK, 0.8f, 0.8f + getRandom().nextFloat() * 0.4f);
        }
    }

    // ---------------------------------------------------------------- лук и арбалет

    private static boolean isRangedWeapon(ItemStack stack) {
        return stack.getItem() instanceof BowItem || stack.getItem() instanceof CrossbowItem;
    }

    /** Арбалет мощнее, поэтому берём его в первую очередь. */
    private static double rangedScore(ItemStack stack) {
        if (stack.getItem() instanceof CrossbowItem) return CrossbowItem.isCharged(stack) ? 3 : 2;
        if (stack.getItem() instanceof BowItem) return 1;
        return 0;
    }

    private boolean hasRangedWeapon() {
        if (isRangedWeapon(getMainHandStack())) return true;
        for (int i = 0; i < inventory.size(); i++) {
            if (isRangedWeapon(inventory.getStack(i))) return true;
        }
        return false;
    }

    private boolean hasChargedCrossbow() {
        if (getMainHandStack().getItem() instanceof CrossbowItem && CrossbowItem.isCharged(getMainHandStack())) {
            return true;
        }
        for (int i = 0; i < inventory.size(); i++) {
            ItemStack s = inventory.getStack(i);
            if (s.getItem() instanceof CrossbowItem && CrossbowItem.isCharged(s)) return true;
        }
        return false;
    }

    private int findArrowSlot() {
        for (int i = 0; i < inventory.size(); i++) {
            if (inventory.getStack(i).getItem() instanceof ArrowItem) return i;
        }
        return -1;
    }

    public boolean hasArrows() {
        return findArrowSlot() >= 0;
    }

    public boolean canUseRanged() {
        return hasRangedWeapon() && (hasArrows() || hasChargedCrossbow());
    }

    public void setUsingRanged(boolean usingRanged) {
        this.usingRanged = usingRanged;
        if (usingRanged) {
            if (isUsingItem() && getActiveHand() == Hand.OFF_HAND) clearActiveItem(); // опускаем щит
            equipRanged();
        } else if (getTarget() != null) {
            equipBest(CompanionEntity::weaponScore); // враг близко — сразу меч
        }
    }

    private void equipRanged() {
        equipBest(CompanionEntity::rangedScore);
    }

    /** Не стреляем, если хозяин стоит на линии огня. */
    public boolean isOwnerInLineOfFire(LivingEntity target) {
        LivingEntity owner = getOwner();
        if (owner == null || owner.getWorld() != getWorld()) return false;
        Vec3d from = getEyePos();
        Vec3d to = target.getBoundingBox().getCenter();
        return owner.getBoundingBox().expand(0.6).raycast(from, to).isPresent();
    }

    private void launchArrow(LivingEntity target, ItemStack arrowStack, ItemStack weapon, float power,
                             float speed, double bonusDamage) {
        PersistentProjectileEntity arrow = ProjectileUtil.createArrowProjectile(this, arrowStack, power, weapon);
        double dx = target.getX() - getX();
        double dy = target.getBodyY(0.3333) - arrow.getY();
        double dz = target.getZ() - getZ();
        double horizontal = Math.sqrt(dx * dx + dz * dz);
        arrow.setVelocity(dx, dy + horizontal * (0.32 / speed), dz, speed, 3.0f);
        arrow.setDamage(arrow.getDamage() + bonusDamage);
        arrow.pickupType = PersistentProjectileEntity.PickupPermission.ALLOWED;
        getWorld().spawnEntity(arrow);
    }

    public void shootArrowAt(LivingEntity target, float pullProgress) {
        ItemStack bow = getMainHandStack();
        int arrowSlot = findArrowSlot();
        if (!(bow.getItem() instanceof BowItem) || arrowSlot < 0) return;
        ItemStack arrows = inventory.getStack(arrowSlot);
        // меткость растёт с дружбой
        launchArrow(target, arrows.copyWithCount(1), bow, pullProgress, 1.6f, 0.25 * getCompanionLevel());
        playSound(SoundEvents.ENTITY_ARROW_SHOOT, 1.0f, 1.0f / (getRandom().nextFloat() * 0.4f + 0.8f));
        arrows.decrement(1);
        bow.damage(1, this, EquipmentSlot.MAINHAND);
    }

    /** Зарядить арбалет стрелой из рюкзака. */
    public boolean chargeCrossbow() {
        ItemStack crossbow = getMainHandStack();
        int arrowSlot = findArrowSlot();
        if (!(crossbow.getItem() instanceof CrossbowItem) || arrowSlot < 0) return false;
        ItemStack arrow = inventory.getStack(arrowSlot).split(1);
        crossbow.set(DataComponentTypes.CHARGED_PROJECTILES, ChargedProjectilesComponent.of(arrow));
        playSound(SoundEvents.ITEM_CROSSBOW_LOADING_END.value(), 1.0f, 1.0f);
        return true;
    }

    public void shootCrossbowAt(LivingEntity target) {
        ItemStack crossbow = getMainHandStack();
        if (!(crossbow.getItem() instanceof CrossbowItem)) return;
        ChargedProjectilesComponent charged = crossbow.getOrDefault(DataComponentTypes.CHARGED_PROJECTILES,
                ChargedProjectilesComponent.DEFAULT);
        if (charged.isEmpty()) return;
        for (ItemStack projectile : charged.getProjectiles()) {
            if (projectile.getItem() instanceof ArrowItem) {
                launchArrow(target, projectile, crossbow, 1.0f, 3.15f, 1.0 + 0.4 * getCompanionLevel());
            }
        }
        crossbow.set(DataComponentTypes.CHARGED_PROJECTILES, ChargedProjectilesComponent.DEFAULT);
        playSound(SoundEvents.ITEM_CROSSBOW_SHOOT, 1.0f, 1.0f / (getRandom().nextFloat() * 0.4f + 0.8f));
        crossbow.damage(1, this, EquipmentSlot.MAINHAND);
    }

    private void pickUpNearbyItems() {
        List<ItemEntity> items = getWorld().getEntitiesByClass(ItemEntity.class,
                getBoundingBox().expand(1.5, 0.5, 1.5), e -> e.isAlive() && !e.cannotPickup());
        for (ItemEntity item : items) {
            ItemStack stack = item.getStack();
            int before = stack.getCount();
            ItemStack rest = insertStack(stack.copy());
            int taken = before - rest.getCount();
            if (taken > 0) {
                sendPickup(item, taken);
                if (rest.isEmpty()) {
                    item.discard();
                } else {
                    item.setStack(rest);
                }
            }
        }
    }

    // ---------------------------------------------------------------- взаимодействие

    @Override
    public ActionResult interactMob(PlayerEntity player, Hand hand) {
        ItemStack stack = player.getStackInHand(hand);
        World world = getWorld();
        if (world.isClient) {
            return (!isTamed() || isOwner(player)) ? ActionResult.SUCCESS : ActionResult.PASS;
        }

        if (!isTamed()) {
            bindToOwner(player);
            player.sendMessage(Text.translatable("message.druzhok.summoned", getDisplayName()), false);
            return ActionResult.SUCCESS;
        }

        if (!isOwner(player)) {
            LivingEntity owner = getOwner();
            Text ownerName = owner != null ? owner.getDisplayName() : Text.literal("?");
            player.sendMessage(Text.translatable("message.druzhok.not_yours", getDisplayName(), ownerName), true);
            return ActionResult.PASS;
        }

        if (player.isSneaking() && stack.isEmpty()) {
            openInventory(player);
            return ActionResult.SUCCESS;
        }

        if (stack.getItem() instanceof ArmorItem) {
            wearFromHand(player, stack);
            return ActionResult.SUCCESS;
        }

        if (stack.isOf(Items.SHEARS)) {
            if (undress(player)) return ActionResult.SUCCESS;
            return ActionResult.PASS;
        }

        if (stack.getItem() instanceof BowItem || stack.getItem() instanceof ArrowItem
                || stack.getItem() instanceof CrossbowItem || stack.getItem() instanceof ShieldItem
                || stack.getItem() instanceof SwordItem || stack.getItem() instanceof MiningToolItem) {
            int before = stack.getCount();
            ItemStack rest = insertStack(stack.copy());
            int given = before - rest.getCount();
            if (given > 0) {
                Text name = stack.getName();
                stack.decrementUnlessCreative(given, player);
                playSound(SoundEvents.ENTITY_ITEM_PICKUP, 0.6f, 1.0f);
                player.sendMessage(Text.translatable("message.druzhok.took", getDisplayName(), name), true);
            } else {
                player.sendMessage(Text.translatable("message.druzhok.backpack_full", getDisplayName()), true);
            }
            return ActionResult.SUCCESS;
        }

        if (stack.isOf(Items.STICK)) {
            CompanionMode next = nextUnlockedMode();
            setMode(next);
            player.sendMessage(Text.translatable("message.druzhok.mode", getDisplayName(), next.displayName()), true);
            return ActionResult.SUCCESS;
        }

        FoodComponent food = stack.get(DataComponentTypes.FOOD);
        if (food != null) {
            feed(player, stack, food);
            return ActionResult.SUCCESS;
        }

        int giftValue = giftValue(stack);
        if (giftValue > 0) {
            if (treatCooldown > 0) {
                player.sendMessage(Text.translatable("message.druzhok.busy", getDisplayName()), true);
                return ActionResult.SUCCESS;
            }
            stack.decrementUnlessCreative(1, player);
            treatCooldown = 100;
            addFriendship(giftValue);
            playSound(SoundEvents.ENTITY_VILLAGER_YES, 1.0f, 1.2f);
            player.sendMessage(Text.translatable("message.druzhok.gift", getDisplayName(), giftValue), true);
            return ActionResult.SUCCESS;
        }

        if (stack.isEmpty()) {
            CompanionMode next = getMode() == CompanionMode.STAY ? CompanionMode.FOLLOW : CompanionMode.STAY;
            setMode(next);
            player.sendMessage(Text.translatable("message.druzhok.mode", getDisplayName(), next.displayName()), true);
            return ActionResult.SUCCESS;
        }

        return ActionResult.PASS;
    }

    private void feed(PlayerEntity player, ItemStack stack, FoodComponent food) {
        boolean hurt = getHealth() < getMaxHealth();
        if (!hurt && treatCooldown > 0) {
            player.sendMessage(Text.translatable("message.druzhok.full", getDisplayName()), true);
            return;
        }
        heal(Math.max(1, food.nutrition()));
        playSound(SoundEvents.ENTITY_GENERIC_EAT, 1.0f, 1.0f);
        stack.decrementUnlessCreative(1, player);
        if (treatCooldown <= 0) {
            treatCooldown = 100;
            addFriendship(Math.max(1, food.nutrition()));
        }
    }

    public static int giftValue(ItemStack stack) {
        if (stack.isOf(Items.DIAMOND)) return 40;
        if (stack.isOf(Items.EMERALD)) return 30;
        if (stack.isOf(Items.CAKE)) return 25;
        if (stack.isOf(Items.GOLD_INGOT)) return 15;
        if (stack.isOf(Items.COOKIE)) return 10;
        if (stack.isIn(ItemTags.SMALL_FLOWERS)) return 8;
        return 0;
    }

    public void bindToOwner(PlayerEntity player) {
        this.setOwner(player);
        this.setPersistent();
        this.getNavigation().stop();
        this.setTarget(null);
        this.setMode(CompanionMode.FOLLOW);
        this.applyLevelStats(true);
        this.getWorld().sendEntityStatus(this, (byte) 7);
    }

    public void notifyOwner(Text text) {
        if (getOwner() instanceof PlayerEntity player) {
            player.sendMessage(text, false);
        }
    }

    // ---------------------------------------------------------------- бой

    private boolean shouldHunt(LivingEntity target) {
        if (!hasSkill(Skill.COLLECTOR) || !isTamed()) return false;
        if (target instanceof CreeperEntity) return false;
        if (getHealth() < getMaxHealth() * 0.3f) return false;
        CompanionMode mode = getMode();
        return switch (mode) {
            case STAY -> false;
            case FOLLOW -> getOwner() != null && target.squaredDistanceTo(getOwner()) < 16 * 16;
            case GUARD -> guardPos != null && target.getBlockPos().isWithinDistance(guardPos, 16);
            default -> target.squaredDistanceTo(this) < 10 * 10;
        };
    }

    @Override
    public boolean canAttackWithOwner(LivingEntity target, LivingEntity owner) {
        if (target instanceof CreeperEntity || target instanceof GhastEntity) return false;
        if (target instanceof TameableEntity tameable) {
            return !tameable.isTamed() || tameable.getOwner() != owner;
        }
        if (target instanceof PlayerEntity targetPlayer && owner instanceof PlayerEntity ownerPlayer) {
            return ownerPlayer.shouldDamagePlayer(targetPlayer);
        }
        return true;
    }

    @Override
    public boolean damage(DamageSource source, float amount) {
        Entity attacker = source.getAttacker();
        if (attacker instanceof PlayerEntity player && isOwner(player)) {
            if (!getWorld().isClient) {
                addFriendship(-10);
                player.sendMessage(Text.translatable("message.druzhok.ouch", getDisplayName()), true);
            }
            return false;
        }
        if (attacker instanceof CompanionEntity other && other.getOwner() == getOwner() && getOwner() != null) {
            return false;
        }
        boolean hurt = super.damage(source, amount);
        if (hurt && attacker != null && !getWorld().isClient && hasShield()) {
            shieldTicks = 30; // получил удар — прикрывается щитом
        }
        return hurt;
    }

    @Override
    public boolean onKilledOther(ServerWorld world, LivingEntity other) {
        if (other instanceof HostileEntity) {
            addFriendship(3);
        }
        return super.onKilledOther(world, other);
    }

    @Override
    protected void dropInventory() {
        super.dropInventory();
        for (int i = 0; i < inventory.size(); i++) {
            ItemStack stack = inventory.removeStack(i);
            if (!stack.isEmpty()) dropStack(stack);
        }
    }

    // ---------------------------------------------------------------- тик

    @Override
    public void tick() {
        super.tick();
        if (getWorld().isClient || !isAlive()) return;

        if (treatCooldown > 0) treatCooldown--;
        if (healOwnerCooldown > 0) healOwnerCooldown--;
        if (rescueCooldown > 0) rescueCooldown--;

        tickShield();

        if (age % 10 == 0 && hasSkill(Skill.COLLECTOR) && !isSitting()) {
            pickUpNearbyItems();
        }
        if (age % 20 == 0) {
            updateEquipment();
            tickSkills();
        }
        if (getMode() == CompanionMode.GUARD && guardPos != null && getTarget() != null
                && !getTarget().getBlockPos().isWithinDistance(guardPos, 24)) {
            setTarget(null);
        }
    }

    private void tickSkills() {
        int regenInterval = hasSkill(Skill.TOUGH) ? 100 : 400;
        if (age % regenInterval == 0 && getHealth() < getMaxHealth()) {
            heal(1.0f);
        }

        if (!(getOwner() instanceof PlayerEntity owner) || !owner.isAlive() || owner.getWorld() != getWorld()) {
            return;
        }
        double distSq = squaredDistanceTo(owner);

        if (age % 1200 == 0 && distSq < 16 * 16) {
            addFriendship(2); // просто проводим время вместе
        }

        if (hasSkill(Skill.HEALER) && healOwnerCooldown <= 0 && distSq < 8 * 8
                && owner.getHealth() < owner.getMaxHealth() * 0.5f) {
            owner.addStatusEffect(new StatusEffectInstance(StatusEffects.REGENERATION, 100, 1), this);
            healOwnerCooldown = 600;
            getWorld().sendEntityStatus(this, (byte) 7);
        }

        if (hasSkill(Skill.NIGHT_EYES) && distSq < 16 * 16
                && getWorld().getLightLevel(owner.getBlockPos()) < 5) {
            StatusEffectInstance current = owner.getStatusEffect(StatusEffects.NIGHT_VISION);
            if (current == null || (current.getDuration() < 240 && !current.isInfinite())) {
                owner.addStatusEffect(new StatusEffectInstance(StatusEffects.NIGHT_VISION, 400, 0, true, false), this);
            }
        }

        if (hasSkill(Skill.BEST_FRIEND) && rescueCooldown <= 0 && distSq < 16 * 16
                && owner.getHealth() < owner.getMaxHealth() * 0.3f) {
            owner.addStatusEffect(new StatusEffectInstance(StatusEffects.RESISTANCE, 200, 1), this);
            owner.addStatusEffect(new StatusEffectInstance(StatusEffects.ABSORPTION, 400, 1), this);
            rescueCooldown = 2400;
            owner.sendMessage(Text.translatable("message.druzhok.rescue", getDisplayName())
                    .formatted(Formatting.GREEN), false);
        }
    }

    // ---------------------------------------------------------------- сохранение

    @Override
    public void writeCustomDataToNbt(NbtCompound nbt) {
        super.writeCustomDataToNbt(nbt);
        nbt.putInt("Friendship", getFriendship());
        nbt.putString("Mode", getMode().key);
        nbt.put("Backpack", inventory.toNbtList(getRegistryManager()));
        if (guardPos != null) nbt.putLong("GuardPos", guardPos.asLong());
        nbt.putInt("Harvested", harvestedBlocks);
    }

    @Override
    public void readCustomDataFromNbt(NbtCompound nbt) {
        super.readCustomDataFromNbt(nbt);
        this.dataTracker.set(FRIENDSHIP, nbt.getInt("Friendship"));
        this.dataTracker.set(MODE, CompanionMode.byKey(nbt.getString("Mode")).ordinal());
        inventory.readNbtList(nbt.getList("Backpack", NbtElement.COMPOUND_TYPE), getRegistryManager());
        guardPos = nbt.contains("GuardPos") ? BlockPos.fromLong(nbt.getLong("GuardPos")) : null;
        harvestedBlocks = nbt.getInt("Harvested");
        applyLevelStats(false);
    }

    // ---------------------------------------------------------------- прочее

    @Override
    public boolean isBreedingItem(ItemStack stack) {
        return false;
    }

    @Nullable
    @Override
    public PassiveEntity createChild(ServerWorld world, PassiveEntity entity) {
        return null;
    }

    @Override
    public boolean canImmediatelyDespawn(double distanceSquared) {
        return false;
    }
}
