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

import com.saiden.druzhok.RespawnState;
import com.saiden.druzhok.chat.ChatHandler;
import com.saiden.druzhok.chat.Order;
import com.saiden.druzhok.entity.goal.GoHomeGoal;
import com.saiden.druzhok.speech.BoryaLines;
import com.saiden.druzhok.speech.Speech;
import com.saiden.druzhok.speech.TopicLines;
import java.util.Collections;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import com.saiden.druzhok.speech.Topic;
import net.minecraft.block.BedBlock;
import net.minecraft.block.enums.BedPart;
import net.minecraft.component.type.WrittenBookContentComponent;
import net.minecraft.item.Item;
import net.minecraft.registry.Registries;
import net.minecraft.registry.RegistryKey;
import net.minecraft.registry.RegistryKeys;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.text.RawFilteredPair;
import net.minecraft.util.Identifier;

import java.util.ArrayList;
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
    private static final TrackedData<Integer> SKIN =
            DataTracker.registerData(CompanionEntity.class, TrackedDataHandlerRegistry.INTEGER);
    /** Сытость для экрана навыков на клиенте (на сервере источник правды — поле hunger). */
    private static final TrackedData<Integer> HUNGER_SYNC =
            DataTracker.registerData(CompanionEntity.class, TrackedDataHandlerRegistry.INTEGER);
    /** Ветки умений для экрана на клиенте. */
    private static final TrackedData<NbtCompound> BRANCHES =
            DataTracker.registerData(CompanionEntity.class, TrackedDataHandlerRegistry.NBT_COMPOUND);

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

    // --- «живой» напарник
    public static final int MAX_HUNGER = 20;
    private int hunger = MAX_HUNGER;
    private int hungerTimer;
    private int workExhaustion;
    private int ambientCooldown;
    private int hungerTalkCooldown;
    private int lowHealthCooldown;
    private int ownerHurtCooldown;
    private int shareFoodCooldown;
    private int creeperWarnCooldown;
    private int ticksAwayFromOwner;
    private int greetDelay = -1;
    @Nullable
    private Topic greetTopic;
    @Nullable
    private Boolean wasNight;
    @Nullable
    private Boolean wasRaining;
    private boolean dozing;
    private boolean wasInWater;
    @Nullable
    private com.saiden.druzhok.repair.CreeperRepair.Job repairJob;
    private int fireTalkCooldown;
    private int ownerStareTicks;
    /** Каких зверей Дружок уже обсуждал недавно (id типа → тик мира, когда можно снова). */
    private final Map<String, Long> animalTalkAt = new java.util.HashMap<>();
    @Nullable
    private Item favoriteFood;
    @Nullable
    private Item dislikedFood;
    private boolean favoriteKnown;
    private boolean dislikedKnown;
    @Nullable
    private BlockPos homePos;
    @Nullable
    private RegistryKey<World> homeDim;
    private final Diary diary = new Diary();
    private final Branches branches = new Branches();
    @Nullable
    private NbtCompound clientBranchesNbt;
    private final Branches clientBranches = new Branches();
    private boolean elytraFlight;
    private int torchCooldown;

    /** Еда, которую Дружок может обожать или недолюбливать. */
    private static final Item[] LOVED_POOL = {Items.COOKIE, Items.PUMPKIN_PIE, Items.SWEET_BERRIES, Items.HONEY_BOTTLE,
            Items.GOLDEN_CARROT, Items.COOKED_SALMON, Items.APPLE, Items.MELON_SLICE, Items.BAKED_POTATO,
            Items.COOKED_CHICKEN, Items.GLOW_BERRIES, Items.BREAD, Items.COOKED_PORKCHOP};
    private static final Item[] DISLIKED_POOL = {Items.BEETROOT, Items.DRIED_KELP, Items.CARROT, Items.POTATO,
            Items.COOKED_COD, Items.MUSHROOM_STEW, Items.BEETROOT_SOUP, Items.COOKED_MUTTON, Items.RABBIT_STEW};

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
        builder.add(SKIN, CompanionSkin.BLACK.ordinal());
        builder.add(HUNGER_SYNC, 20);
        builder.add(BRANCHES, new NbtCompound());
    }

    @Override
    protected void initGoals() {
        this.goalSelector.add(1, new SwimGoal(this));
        this.goalSelector.add(2, new SitGoal(this));
        this.goalSelector.add(3, new CompanionRangedGoal(this));
        this.goalSelector.add(2, new com.saiden.druzhok.entity.goal.DragonGoal(this));
        this.goalSelector.add(4, new MeleeAttackGoal(this, 1.2, true) {
            @Override
            public boolean canStart() {
                return !(getTarget() instanceof CreeperEntity) && super.canStart();
            }

            @Override
            public boolean shouldContinue() {
                return !(getTarget() instanceof CreeperEntity) && super.shouldContinue();
            }
        });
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
        this.goalSelector.add(6, new com.saiden.druzhok.repair.RepairGoal(this));
        this.goalSelector.add(7, new WorkGoal(this));
        this.goalSelector.add(7, new com.saiden.druzhok.entity.goal.HerdGoal(this));
        this.goalSelector.add(7, new com.saiden.druzhok.entity.goal.GardenGoal(this));
        this.goalSelector.add(7, new com.saiden.druzhok.entity.goal.FishGoal(this));
        this.goalSelector.add(7, new com.saiden.druzhok.entity.goal.HomeChoresGoal(this));
        this.goalSelector.add(7, new GoHomeGoal(this));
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
        say(Topic.LEVEL_UP, false, newLevel);
        diary.add(getWorld(), "level", Integer.toString(newLevel));
        notifyOwner(Text.translatable("message.druzhok.level_up", getDisplayName(), newLevel)
                .formatted(Formatting.GOLD));
        for (Skill skill : Skill.values()) {
            if (skill.level > oldLevel && skill.level <= newLevel) {
                notifyOwner(Text.translatable("message.druzhok.skill_unlocked",
                        skill.displayName().copy().formatted(Formatting.AQUA), skill.description())
                        .formatted(Formatting.GRAY));
                diary.add(getWorld(), "skill", "skill:" + skill.key);
            }
        }
    }

    /** Характеристики растут вместе с уровнем дружбы. */
    private void applyLevelStats(boolean refill) {
        int level = getCompanionLevel();
        setBase(EntityAttributes.GENERIC_MAX_HEALTH, 20.0 + 3.0 * (level - 1));
        setBase(EntityAttributes.GENERIC_ATTACK_DAMAGE, 3.0 + 0.5 * (level - 1) + (hasPerk(Perk.SHARP) ? 2.0 : 0.0));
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
        if (mode == CompanionMode.HOME && !hasHome()) return false;
        if (isSleeping()) wakeUp();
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
            if (hasSkill(candidate.requiredSkill) && (candidate != CompanionMode.HOME || hasHome())) return candidate;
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
        diary.onBlock(getWorld());
        onWorkTick();
        if (++harvestedBlocks >= 25) {
            harvestedBlocks = 0;
            addFriendship(1);
        }
    }

    public void openBackpack(PlayerEntity player) {
        openInventory(player);
    }

    /** Сытость 0–20, видна и на клиенте. */
    public int getSyncedHunger() {
        return this.dataTracker.get(HUNGER_SYNC);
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
            } else if (!fighting && mode == CompanionMode.FISH) {
                equipBest(s -> s.isOf(Items.FISHING_ROD) ? 1 : 0);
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
            if (slot == EquipmentSlot.CHEST && elytraFlight && worn.isOf(Items.ELYTRA)) continue;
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
        sayWith(Topic.ARMOR_NEW, false, gearTags(stack), Map.of());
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
            CreeperEntity before = fusingCreeper;
            fusingCreeper = getWorld().getEntitiesByClass(CreeperEntity.class, getBoundingBox().expand(6.0),
                    c -> c.isAlive() && c.getFuseSpeed() > 0).stream().findFirst().orElse(null);
            if (fusingCreeper != null && before == null && creeperWarnCooldown <= 0) {
                creeperWarnCooldown = 200;
                say(Topic.CREEPER_WARN, false);
            }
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

    public void equipRanged() {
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
        launchArrow(new Vec3d(target.getX(), target.getBodyY(0.3333), target.getZ()), arrowStack, weapon, power,
                speed, bonusDamage);
    }

    private void launchArrow(Vec3d aim, ItemStack arrowStack, ItemStack weapon, float power,
                             float speed, double bonusDamage) {
        PersistentProjectileEntity arrow = ProjectileUtil.createArrowProjectile(this, arrowStack, power, weapon);
        double dx = aim.x - getX();
        double dy = aim.y - arrow.getY();
        double dz = aim.z - getZ();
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

    /** Выстрел в точку (кристаллы Края — не живые существа). */
    public void shootArrowAtPos(Vec3d aim, float pullProgress) {
        ItemStack bow = getMainHandStack();
        int arrowSlot = findArrowSlot();
        if (!(bow.getItem() instanceof BowItem) || arrowSlot < 0) return;
        ItemStack arrows = inventory.getStack(arrowSlot);
        launchArrow(aim, arrows.copyWithCount(1), bow, pullProgress, 1.6f, 0.25 * getCompanionLevel());
        playSound(SoundEvents.ENTITY_ARROW_SHOOT, 1.0f, 1.0f / (getRandom().nextFloat() * 0.4f + 0.8f));
        arrows.decrement(1);
        bow.damage(1, this, EquipmentSlot.MAINHAND);
    }

    public void shootCrossbowAtPos(Vec3d aim) {
        ItemStack crossbow = getMainHandStack();
        if (!(crossbow.getItem() instanceof CrossbowItem)) return;
        ChargedProjectilesComponent charged = crossbow.getOrDefault(DataComponentTypes.CHARGED_PROJECTILES,
                ChargedProjectilesComponent.DEFAULT);
        if (charged.isEmpty()) return;
        for (ItemStack projectile : charged.getProjectiles()) {
            if (projectile.getItem() instanceof ArrowItem) {
                launchArrow(aim, projectile, crossbow, 1.0f, 3.15f, 1.0 + 0.4 * getCompanionLevel());
            }
        }
        crossbow.set(DataComponentTypes.CHARGED_PROJECTILES, ChargedProjectilesComponent.DEFAULT);
        playSound(SoundEvents.ITEM_CROSSBOW_SHOOT, 1.0f, 1.0f / (getRandom().nextFloat() * 0.4f + 0.8f));
        crossbow.damage(1, this, EquipmentSlot.MAINHAND);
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

        if (stack.isOf(Items.BOOK) || stack.isOf(Items.WRITABLE_BOOK)) {
            stack.decrementUnlessCreative(1, player);
            player.getInventory().offerOrDrop(createDiaryBook());
            playSound(SoundEvents.ITEM_BOOK_PAGE_TURN, 1.0f, 1.0f);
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
            say(Topic.GIFT_THANKS, false);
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
        boolean hungry = hunger < MAX_HUNGER;
        if (!hurt && !hungry && treatCooldown > 0) {
            player.sendMessage(Text.translatable("message.druzhok.full", getDisplayName()), true);
            return;
        }
        Item item = stack.getItem();
        Text name = stack.getName();
        int nutrition = Math.max(1, food.nutrition());
        heal(nutrition);
        hunger = Math.min(MAX_HUNGER, hunger + nutrition);
        playSound(SoundEvents.ENTITY_GENERIC_EAT, 1.0f, 1.0f);
        stack.decrementUnlessCreative(1, player);

        boolean loved = item == favoriteFood;
        boolean disliked = item == dislikedFood;
        if (treatCooldown <= 0) {
            treatCooldown = 100;
            int points = loved ? Math.max(12, nutrition * 3) : disliked ? 0 : nutrition;
            if (points > 0) addFriendship(points);
        }
        if (loved) {
            say(Topic.GIFT_LOVE, false, name);
            if (!favoriteKnown) {
                favoriteKnown = true;
                diary.add(getWorld(), "favorite", Diary.item(item));
            }
        } else if (disliked) {
            say(Topic.GIFT_DISLIKE, false, name);
            if (!dislikedKnown) {
                dislikedKnown = true;
                diary.add(getWorld(), "dislike", Diary.item(item));
            }
        } else {
            say(Topic.FED, false);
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
        ensureTastes();
        diary.onMet(getWorld());
        greetTopic = Topic.GREET;
        greetDelay = 10;
    }

    public void notifyOwner(Text text) {
        if (getOwner() instanceof PlayerEntity player) {
            player.sendMessage(text, false);
        }
    }

    // ---------------------------------------------------------------- бой

    private boolean shouldHunt(LivingEntity target) {
        if (!hasSkill(Skill.COLLECTOR) || !isTamed()) return false;
        if (target instanceof CreeperEntity && !(hasPerk(Perk.SAPPER) && canUseRanged())) return false;
        if (target instanceof net.minecraft.entity.mob.EndermanEntity enderman && !enderman.isAngry()) return false;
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
        if (target instanceof CreeperEntity && !(hasPerk(Perk.SAPPER) && canUseRanged())) return false;
        if (target instanceof GhastEntity) return false;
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
                say(Topic.HURT_BY_OWNER, false);
            }
            return false;
        }
        if (attacker instanceof CompanionEntity other && other.getOwner() == getOwner() && getOwner() != null) {
            return false;
        }
        if (!getWorld().isClient && hasPerk(Perk.DODGE) && source.isIn(DamageTypeTags.IS_PROJECTILE)
                && random.nextFloat() < 0.4f) {
            playSound(SoundEvents.ENTITY_PLAYER_ATTACK_NODAMAGE, 1.0f, 1.4f);
            return false; // увернулся
        }
        if (hasPerk(Perk.SAPPER) && source.isIn(DamageTypeTags.IS_EXPLOSION)) amount *= 0.5f;
        boolean hurt = super.damage(source, amount);
        if (hurt && attacker != null && !getWorld().isClient && hasShield()) {
            shieldTicks = 30; // получил удар — прикрывается щитом
        }
        return hurt;
    }

    @Override
    public boolean onKilledOther(ServerWorld world, LivingEntity other) {
        if (other instanceof net.minecraft.entity.mob.Monster) {
            addBranchXp(Branch.FIGHT, Math.max(1, Math.round(other.getMaxHealth() / 6.0f)));
        }
        if (other instanceof HostileEntity) {
            addFriendship(3);
            diary.onKill(world);
            if (random.nextInt(3) == 0) sayAmbient(Topic.KILL);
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
        if (ambientCooldown > 0) ambientCooldown--;
        if (hungerTalkCooldown > 0) hungerTalkCooldown--;
        if (lowHealthCooldown > 0) lowHealthCooldown--;
        if (ownerHurtCooldown > 0) ownerHurtCooldown--;
        if (shareFoodCooldown > 0) shareFoodCooldown--;
        if (creeperWarnCooldown > 0) creeperWarnCooldown--;
        if (fireTalkCooldown > 0) fireTalkCooldown--;
        if (greetDelay > 0 && --greetDelay == 0 && greetTopic != null) {
            say(greetTopic, false);
            greetTopic = null;
        }
        if (dozing || isSleeping()) getNavigation().stop();
        if (healOwnerCooldown > 0) healOwnerCooldown--;
        if (rescueCooldown > 0) rescueCooldown--;

        tickShield();
        tickElytra();
        tickFightPerks();

        if (age % 10 == 0 && hasSkill(Skill.COLLECTOR) && !isSitting()) {
            pickUpNearbyItems();
        }
        if (torchCooldown > 0) torchCooldown--;
        if (age % 20 == 0 && hasPerk(Perk.TORCH) && getMode() == CompanionMode.MINE) placeTorch();
        if (age % 20 == 0) {
            updateEquipment();
            tickSkills();
            tickLife();
        }
        if (getMode() == CompanionMode.GUARD && guardPos != null && getTarget() != null
                && !getTarget().getBlockPos().isWithinDistance(guardPos, 24)) {
            setTarget(null);
        }
    }

    private void tickSkills() {
        int regenInterval = hasSkill(Skill.TOUGH) ? 100 : 400;
        if (age % regenInterval == 0 && getHealth() < getMaxHealth() && hunger > 6) {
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
        nbt.putString("Skin", getSkin().key);
        nbt.put("Backpack", inventory.toNbtList(getRegistryManager()));
        if (guardPos != null) nbt.putLong("GuardPos", guardPos.asLong());
        nbt.putInt("Harvested", harvestedBlocks);
        nbt.putInt("Hunger", hunger);
        if (favoriteFood != null) nbt.putString("FavoriteFood", Registries.ITEM.getId(favoriteFood).toString());
        if (dislikedFood != null) nbt.putString("DislikedFood", Registries.ITEM.getId(dislikedFood).toString());
        nbt.putBoolean("FavoriteKnown", favoriteKnown);
        nbt.putBoolean("DislikedKnown", dislikedKnown);
        if (homePos != null && homeDim != null) {
            nbt.putLong("HomePos", homePos.asLong());
            nbt.putString("HomeDim", homeDim.getValue().toString());
        }
        nbt.put("Diary", diary.toNbt());
        nbt.put("Branches", branches.toNbt());
    }

    @Override
    public void readCustomDataFromNbt(NbtCompound nbt) {
        super.readCustomDataFromNbt(nbt);
        this.dataTracker.set(FRIENDSHIP, nbt.getInt("Friendship"));
        this.dataTracker.set(MODE, CompanionMode.byKey(nbt.getString("Mode")).ordinal());
        if (nbt.contains("Skin")) this.dataTracker.set(SKIN, CompanionSkin.byKey(nbt.getString("Skin")).ordinal());
        inventory.readNbtList(nbt.getList("Backpack", NbtElement.COMPOUND_TYPE), getRegistryManager());
        guardPos = nbt.contains("GuardPos") ? BlockPos.fromLong(nbt.getLong("GuardPos")) : null;
        harvestedBlocks = nbt.getInt("Harvested");
        hunger = nbt.contains("Hunger") ? MathHelper.clamp(nbt.getInt("Hunger"), 0, MAX_HUNGER) : MAX_HUNGER;
        favoriteFood = readItem(nbt, "FavoriteFood");
        dislikedFood = readItem(nbt, "DislikedFood");
        favoriteKnown = nbt.getBoolean("FavoriteKnown");
        dislikedKnown = nbt.getBoolean("DislikedKnown");
        if (nbt.contains("HomePos") && nbt.contains("HomeDim")) {
            Identifier dim = Identifier.tryParse(nbt.getString("HomeDim"));
            homeDim = dim == null ? null : RegistryKey.of(RegistryKeys.WORLD, dim);
            homePos = homeDim == null ? null : BlockPos.fromLong(nbt.getLong("HomePos"));
        } else {
            homePos = null;
            homeDim = null;
        }
        diary.fromNbt(nbt.getCompound("Diary"));
        branches.fromNbt(nbt.getCompound("Branches"));
        syncBranches();
        applyLevelStats(false);
    }

    // ---------------------------------------------------------------- починка после крипера

    @Nullable
    public com.saiden.druzhok.repair.CreeperRepair.Job getRepairJob() {
        return repairJob;
    }

    public void startRepair(com.saiden.druzhok.repair.CreeperRepair.Job job) {
        this.repairJob = job;
        if (isSleeping()) wakeUp();
    }

    public void finishRepair() {
        this.repairJob = null;
    }

    /** Реплика про починку: repair.druzhok.<key>.1..3 (свои строки, с эмоцией). */
    public void sayRepair(String key, String emotion) {
        Text text = Text.translatable("repair.druzhok." + key + "." + (1 + random.nextInt(3)));
        ambientCooldown = Math.max(ambientCooldown, 200);
        Speech.say(this, text, null, true, emotion);
    }

    /** Своя реплика: <prefix>.1..3 из языкового файла. */
    public void sayKey(String prefix, String emotion) {
        Text text = Text.translatable(prefix + "." + (1 + random.nextInt(3)));
        ambientCooldown = Math.max(ambientCooldown, 200);
        Speech.say(this, text, null, true, emotion);
    }

    // ---------------------------------------------------------------- ветки умений

    /** На сервере — настоящее состояние, на клиенте — копия из синхронизации. */
    public Branches getBranches() {
        if (!getWorld().isClient) return branches;
        NbtCompound nbt = this.dataTracker.get(BRANCHES);
        if (nbt != clientBranchesNbt) {
            clientBranchesNbt = nbt;
            clientBranches.fromNbt(nbt);
        }
        return clientBranches;
    }

    public boolean hasPerk(Perk perk) {
        return getBranches().has(perk);
    }

    private void syncBranches() {
        this.dataTracker.set(BRANCHES, branches.toNbt());
    }

    public void addBranchXp(Branch branch, int amount) {
        if (getWorld().isClient || !isTamed()) return;
        int up = branches.addXp(branch, amount);
        syncBranches();
        if (up > 0) {
            playSound(SoundEvents.ENTITY_PLAYER_LEVELUP, 0.6f, 1.3f);
            getWorld().sendEntityStatus(this, (byte) 7);
            notifyOwner(Text.translatable("message.druzhok.branch_up", getDisplayName(),
                    branch.displayName().copy().formatted(Formatting.AQUA), up).formatted(Formatting.GOLD));
        }
    }

    public void takePerk(Perk perk, PlayerEntity player) {
        Branches.Refusal why = branches.canTake(perk);
        if (why != Branches.Refusal.OK) {
            String key = why == Branches.Refusal.TAKEN ? "already" : why.name().toLowerCase(java.util.Locale.ROOT);
            player.sendMessage(Text.translatable("message.druzhok.perk_" + key,
                    perk.displayName(), perk.level, perk.requires == null ? "" : perk.requires.displayName())
                    .formatted(Formatting.RED), true);
            return;
        }
        branches.take(perk);
        syncBranches();
        applyLevelStats(false);
        playSound(SoundEvents.ENTITY_PLAYER_LEVELUP, 0.8f, 1.6f);
        getWorld().sendEntityStatus(this, (byte) 7);
        player.sendMessage(Text.translatable("message.druzhok.perk_taken", getDisplayName(),
                perk.displayName().copy().formatted(Formatting.AQUA)).formatted(Formatting.GREEN), false);
        diary.add(getWorld(), "skill", "perk:" + perk.key);
    }

    public void resetBranch(Branch branch, PlayerEntity player) {
        branches.reset(branch);
        syncBranches();
        applyLevelStats(false);
        player.sendMessage(Text.translatable("message.druzhok.branch_reset", branch.displayName()), true);
    }

    /** Размах и удар в прыжке. */
    @Override
    public boolean tryAttack(Entity target) {
        boolean jumpHit = hasPerk(Perk.JUMP) && !isOnGround() && fallDistance > 0.0f && !isTouchingWater()
                && !hasVehicle();
        var attack = getAttributeInstance(EntityAttributes.GENERIC_ATTACK_DAMAGE);
        Identifier critId = Identifier.of("druzhok", "jump_crit");
        if (jumpHit && attack != null) {
            attack.addTemporaryModifier(new net.minecraft.entity.attribute.EntityAttributeModifier(critId, 0.5,
                    net.minecraft.entity.attribute.EntityAttributeModifier.Operation.ADD_MULTIPLIED_TOTAL));
        }
        boolean hit;
        try {
            hit = super.tryAttack(target);
        } finally {
            if (attack != null) attack.removeModifier(critId);
        }
        if (!hit || !(getWorld() instanceof ServerWorld world)) return hit;
        if (jumpHit) {
            world.spawnParticles(net.minecraft.particle.ParticleTypes.CRIT, target.getX(), target.getBodyY(0.5),
                    target.getZ(), 10, 0.3, 0.3, 0.3, 0.2);
            playSound(SoundEvents.ENTITY_PLAYER_ATTACK_CRIT, 1.0f, 1.0f);
        }
        if (hasPerk(Perk.SWEEP)) {
            float splash = (float) getAttributeValue(EntityAttributes.GENERIC_ATTACK_DAMAGE) * 0.5f;
            LivingEntity owner = getOwner();
            List<LivingEntity> near = world.getEntitiesByClass(LivingEntity.class,
                    target.getBoundingBox().expand(2.0, 0.5, 2.0),
                    e -> e != target && e != this && e != owner && e.isAlive()
                            && e instanceof net.minecraft.entity.mob.Monster
                            && !(e instanceof CreeperEntity));
            if (!near.isEmpty()) {
                for (LivingEntity e : near) {
                    e.takeKnockback(0.4, MathHelper.sin(getYaw() * 0.017453292f),
                            -MathHelper.cos(getYaw() * 0.017453292f));
                    e.damage(getDamageSources().mobAttack(this), splash);
                }
                world.spawnParticles(net.minecraft.particle.ParticleTypes.SWEEP_ATTACK, target.getX(),
                        target.getBodyY(0.5), target.getZ(), 1, 0, 0, 0, 0);
                playSound(SoundEvents.ENTITY_PLAYER_ATTACK_SWEEP, 1.0f, 1.0f);
            }
        }
        return hit;
    }

    /** Подпрыгнуть перед ударом и отбежать от крипера. */
    private void tickFightPerks() {
        LivingEntity target = getTarget();
        if (target == null || !target.isAlive() || isSitting() || elytraFlight) return;
        double distSq = squaredDistanceTo(target);
        if (hasPerk(Perk.JUMP) && isOnGround() && !usingRanged && distSq < 3.5 * 3.5 && random.nextInt(12) == 0
                && !(target instanceof CreeperEntity)) {
            getJumpControl().setActive();
        }
        if (target instanceof CreeperEntity creeper) {
            if (!canUseRanged()) {
                setTarget(null);
            } else if (distSq < 5 * 5) {
                Vec3d away = net.minecraft.entity.ai.NoPenaltyTargeting.findFrom(this, 10, 4, creeper.getPos());
                if (away != null) getNavigation().startMovingTo(away.x, away.y, away.z, 1.3);
            }
        }
    }

    /** Факел под ноги, когда в шахте темно. */
    private void placeTorch() {
        if (torchCooldown > 0 || !(getWorld() instanceof ServerWorld world)) return;
        BlockPos pos = getBlockPos();
        if (world.isSkyVisible(pos) || world.getLightLevel(net.minecraft.world.LightType.BLOCK, pos) >= 7) return;
        if (!world.getBlockState(pos).isAir()) return;
        BlockState torch = Blocks.TORCH.getDefaultState();
        if (!torch.canPlaceAt(world, pos)) return;
        for (int i = 0; i < inventory.size(); i++) {
            if (inventory.getStack(i).isOf(Items.TORCH)) {
                world.setBlockState(pos, torch);
                world.playSound(null, pos, SoundEvents.BLOCK_WOOD_PLACE, net.minecraft.sound.SoundCategory.BLOCKS,
                        0.7f, 1.0f);
                inventory.removeStack(i, 1);
                torchCooldown = 100;
                return;
            }
        }
    }

    // ---------------------------------------------------------------- элитры

    public boolean isElytraFlying() {
        return elytraFlight;
    }

    /** Хозяин летит на элитрах — летим следом, если в рюкзаке есть свои элитры. */
    private void tickElytra() {
        LivingEntity owner = getOwner();
        boolean ownerFlying = owner instanceof PlayerEntity p && p.isFallFlying() && p.getWorld() == getWorld()
                && !isSitting() && !isLeashed() && !hasVehicle() && getMode() == CompanionMode.FOLLOW;
        if (!elytraFlight) {
            if (ownerFlying && squaredDistanceTo(owner) < 64 * 64 && equipElytra()) {
                elytraFlight = true;
                setTarget(null);
                getNavigation().stop();
                setVelocity(getVelocity().add(0, 0.9, 0));
                playSound(SoundEvents.ITEM_ARMOR_EQUIP_ELYTRA.value(), 1.0f, 1.0f);
                if (random.nextInt(2) == 0) sayKey("elytra.druzhok.takeoff", "радость");
            }
            return;
        }
        ItemStack chest = getEquippedStack(EquipmentSlot.CHEST);
        boolean wings = chest.isOf(Items.ELYTRA) && net.minecraft.item.ElytraItem.isUsable(chest);
        if (owner == null || owner.getWorld() != getWorld() || !wings
                || (!ownerFlying && (isOnGround() || isTouchingWater()))) {
            stopElytra();
            return;
        }
        if (!isOnGround()) setFlag(7, true);
        Vec3d goal = ownerFlying
                ? owner.getPos().subtract(owner.getRotationVector().multiply(3.0)).add(0, 0.5, 0)
                : owner.getPos().add(0, 0.3, 0);
        Vec3d diff = goal.subtract(getPos());
        double dist = diff.length();
        if (dist > 48) {
            requestTeleport(goal.x, goal.y, goal.z);
            return;
        }
        double speed = MathHelper.clamp(owner.getVelocity().length() * 1.15, 0.5, 3.2);
        Vec3d desired = dist < 0.01 ? Vec3d.ZERO : diff.normalize().multiply(Math.min(dist * 0.3, speed));
        Vec3d v = getVelocity().lerp(desired, 0.3);
        setVelocity(v);
        if (v.horizontalLengthSquared() > 1.0E-4) {
            float yaw = (float) (MathHelper.atan2(v.z, v.x) * 57.2957763671875) - 90.0f;
            setYaw(yaw);
            setBodyYaw(yaw);
            setHeadYaw(yaw);
        }
        setPitch((float) -(MathHelper.atan2(v.y, v.horizontalLength()) * 57.2957763671875));
        fallDistance = 0;
        getNavigation().stop();
    }

    private boolean equipElytra() {
        ItemStack worn = getEquippedStack(EquipmentSlot.CHEST);
        if (worn.isOf(Items.ELYTRA) && net.minecraft.item.ElytraItem.isUsable(worn)) return true;
        for (int i = 0; i < inventory.size(); i++) {
            ItemStack s = inventory.getStack(i);
            if (s.isOf(Items.ELYTRA) && net.minecraft.item.ElytraItem.isUsable(s)) {
                inventory.setStack(i, worn);
                equipStack(EquipmentSlot.CHEST, s);
                return true;
            }
        }
        return false;
    }

    private void stopElytra() {
        elytraFlight = false;
        setFlag(7, false);
        fallDistance = 0;
        ItemStack chest = getEquippedStack(EquipmentSlot.CHEST);
        if (chest.isOf(Items.ELYTRA)) {
            ItemStack rest = insertStack(chest);
            equipStack(EquipmentSlot.CHEST, rest);
            if (rest.isEmpty()) equipBestArmor();
        }
    }

    @Override
    public void travel(Vec3d movementInput) {
        if (elytraFlight && !getWorld().isClient) {
            move(net.minecraft.entity.MovementType.SELF, getVelocity());
            return;
        }
        super.travel(movementInput);
    }

    // ---------------------------------------------------------------- внешность

    public CompanionSkin getSkin() {
        return CompanionSkin.byIndex(this.dataTracker.get(SKIN));
    }

    public void setSkin(CompanionSkin skin) {
        this.dataTracker.set(SKIN, skin.ordinal());
    }

    @Override
    protected net.minecraft.sound.SoundEvent getHurtSound(DamageSource source) {
        return getSkin().livingFace ? SoundEvents.ENTITY_CAT_HURT : SoundEvents.ENTITY_PLAYER_HURT;
    }

    @Override
    protected net.minecraft.sound.SoundEvent getDeathSound() {
        return getSkin().livingFace ? SoundEvents.ENTITY_CAT_DEATH : SoundEvents.ENTITY_PLAYER_DEATH;
    }

    // ---------------------------------------------------------------- речь

    /** Сказать реплику на тему (всегда), сбрасывает паузу между «фоновыми» репликами. */
    public void say(Topic topic, boolean toOwnerChat, Object... args) {
        sayWith(topic, toOwnerChat, Set.of(), Map.of(), args);
    }

    /**
     * Реплика на тему с дополнительными условиями и плейсхолдерами для реплик Бори.
     * Русскоязычные игроки в 3 случаях из 4 слышат реплику Бори, если она подходит.
     */
    public void sayWith(Topic topic, boolean toOwnerChat, Set<String> extra, Map<String, String> vars, Object... args) {
        BoryaLines.Picked borya = null;
        List<String> groups = TopicLines.groupsFor(topic);
        if (!groups.isEmpty() && random.nextInt(4) != 0) {
            borya = BoryaLines.pickAny(groups, random, lineConditions(extra), vars, hunger);
        }
        ambientCooldown = Math.max(ambientCooldown, 200);
        Speech.say(this, topic.line(random, args), borya, toOwnerChat, TopicLines.emotionFor(topic));
    }

    public void sayText(Text text, boolean toOwnerChat) {
        ambientCooldown = Math.max(ambientCooldown, 200);
        Speech.say(this, text, toOwnerChat);
    }

    /** Фоновая реплика: не чаще раза в 30 секунд, чтобы не болтал без умолку. */
    public boolean sayAmbient(Topic topic, Object... args) {
        return sayAmbientWith(topic, Set.of(), Map.of(), args);
    }

    public boolean sayAmbientWith(Topic topic, Set<String> extra, Map<String, String> vars, Object... args) {
        if (ambientCooldown > 0) return false;
        sayWith(topic, false, extra, vars, args);
        ambientCooldown = 600;
        return true;
    }

    /**
     * Реплика только из файлов Бори (новые сценки без своей строки у Дружка). Её видят русскоязычные игроки.
     *
     * @param ambient уважать паузу между фоновыми репликами
     */
    public boolean sayBorya(String group, boolean ambient, Set<String> extra, Map<String, String> vars) {
        if (ambient && ambientCooldown > 0) return false;
        BoryaLines.Picked borya = BoryaLines.pick(group, random, lineConditions(extra), vars, hunger);
        if (borya == null) return false;
        Speech.say(this, null, borya, false);
        ambientCooldown = Math.max(ambientCooldown, ambient ? 600 : 200);
        return true;
    }

    /** Что сейчас верно для выбора реплик Бори: уверенность, время, место, враги рядом. */
    private Set<String> lineConditions(Set<String> extra) {
        Set<String> c = new HashSet<>(extra);
        int level = getCompanionLevel();
        c.add(level <= 3 ? "неуверенный" : level <= 6 ? "нейтральный" : "уверенный");
        c.add(isSleeping() ? "сонный" : "бодрый");
        World world = getWorld();
        BlockPos pos = getBlockPos();
        if (world.getLightLevel(pos) < 7) c.add("в темноте");
        c.add(isTouchingWater() ? "в воде" : "на суше");
        if (!isWet()) c.add("сухой");
        if (pos.getY() > 100) c.add("высоко");
        if (world.getMoonPhase() == 0) c.add("полнолуние");
        boolean snowy = world.getBiome(pos).value().isCold(pos);
        c.add(snowy ? "в снегу" : "не в снегу");
        if (isHomeInThisWorld() && pos.isWithinDistance(homePos, 24)) c.add("у дома");
        if (getOwner() instanceof PlayerEntity owner && owner.getWorld() == world && squaredDistanceTo(owner) < 12 * 12) {
            c.add("вместе");
        }
        LivingEntity target = getTarget();
        if (target != null) {
            String mob = mobTag(target);
            if (mob != null) c.add(mob);
        }
        int hostiles = world.getEntitiesByClass(HostileEntity.class, getBoundingBox().expand(16), Entity::isAlive).size();
        if (hostiles == 1) c.add("один злой");
        if (hostiles >= 2) {
            c.add("много злых");
            c.add("много");
        }
        ItemStack hand = getMainHandStack();
        if (hand.isEmpty()) c.add("кулаки");
        else if (hand.getItem() instanceof SwordItem) c.add("меч");
        else if (hand.isIn(ItemTags.AXES)) c.add("топор");
        else if (hand.getItem() instanceof BowItem) c.add("лук");
        else if (hand.getItem() instanceof CrossbowItem) c.add("арбалет");
        return c;
    }

    /** Как Боря называет моба в условиях реплик. */
    @Nullable
    public static String mobTag(Entity entity) {
        String id = net.minecraft.registry.Registries.ENTITY_TYPE.getId(entity.getType()).getPath();
        return switch (id) {
            case "zombie", "husk", "zombie_villager" -> "зомби";
            case "drowned" -> "утопленник";
            case "skeleton", "stray", "bogged", "wither_skeleton" -> "скелет";
            case "spider", "cave_spider" -> "паук";
            case "creeper" -> "крипер";
            case "witch" -> "ведьма";
            case "pillager", "vindicator", "ravager" -> "разбойник";
            case "evoker" -> "вызыватель";
            case "enderman" -> "эндермен";
            case "phantom" -> "фантом";
            case "slime", "magma_cube" -> "слизень";
            default -> entity instanceof HostileEntity ? null : "зверь";
        };
    }

    /** Условия для реплик про новую вещь: материал и вид. */
    private static Set<String> gearTags(ItemStack stack) {
        Set<String> c = new HashSet<>();
        String id = net.minecraft.registry.Registries.ITEM.getId(stack.getItem()).getPath();
        if (id.startsWith("leather_")) c.add("кожаная");
        if (id.startsWith("chainmail_")) c.add("кольчужная");
        if (id.startsWith("iron_")) Collections.addAll(c, "железная", "железный");
        if (id.startsWith("golden_")) Collections.addAll(c, "золотая", "золотой");
        if (id.startsWith("diamond_")) Collections.addAll(c, "алмазная", "алмазный");
        if (id.startsWith("netherite_")) Collections.addAll(c, "незеритовая", "незеритовый");
        if (id.startsWith("wooden_")) c.add("деревянный");
        if (id.startsWith("stone_")) c.add("каменный");
        if (stack.getItem() instanceof ShieldItem) c.add("щит");
        if (stack.getItem() instanceof BowItem) c.add("лук");
        if (stack.getItem() instanceof CrossbowItem) c.add("арбалет");
        if (stack.getItem() instanceof ArmorItem) c.add("броня");
        return c;
    }

    /** Нашёл ценную руду: Боря называет её и говорит, где она. */
    public void sayOreFound(BlockPos orePos, BlockState state) {
        String path = net.minecraft.registry.Registries.BLOCK.getId(state.getBlock()).getPath();
        String tag = null;
        String name = null;
        if (path.contains("diamond")) { tag = "алмаз"; name = "алмазы"; }
        else if (path.contains("emerald")) { tag = "изумруд"; name = "изумруд"; }
        else if (path.contains("gold")) { tag = "золото"; name = "золото"; }
        else if (path.contains("iron")) { tag = "железо"; name = "железо"; }
        else if (path.contains("lapis")) { tag = "лазурит"; name = "лазурит"; }
        else if (path.contains("redstone")) { tag = "красная пыль"; name = "красная пыль"; }
        else if (path.contains("coal")) { tag = "уголь"; name = "уголь"; }
        else if (path.contains("copper")) { name = "медь"; }
        else if (path.contains("quartz")) { name = "кварц"; }
        else if (path.contains("debris")) { name = "древние обломки"; }
        Set<String> extra = tag != null ? Set.of(tag) : Set.of();
        Map<String, String> vars = name != null ? Map.of("руда", name, "где", whereIs(orePos)) : Map.of();
        sayAmbientWith(Topic.ORE_FOUND, extra, vars, state.getBlock().getName());
    }

    /** «Вон там», «слева», «внизу»… — где точка относительно Дружка. */
    private String whereIs(BlockPos pos) {
        double dx = pos.getX() + 0.5 - getX();
        double dy = pos.getY() + 0.5 - getEyeY();
        double dz = pos.getZ() + 0.5 - getZ();
        if (dy < -2.5 && Math.abs(dy) > Math.hypot(dx, dz)) return "внизу";
        if (dy > 2.5 && dy > Math.hypot(dx, dz)) return "наверху";
        double angle = Math.toDegrees(Math.atan2(dz, dx)) - 90.0 - getYaw();
        angle = MathHelper.wrapDegrees(angle);
        if (Math.abs(angle) < 45) return "впереди";
        if (Math.abs(angle) > 135) return "сзади";
        return angle > 0 ? "справа" : "слева";
    }

    public boolean customNameMatches(String normalizedText) {
        Text custom = getCustomName();
        if (custom == null) return false;
        String name = custom.getString().toLowerCase(java.util.Locale.ROOT).replace('ё', 'е').trim();
        return name.length() >= 2 && normalizedText.contains(name);
    }

    @Override
    public void setTarget(@Nullable LivingEntity target) {
        LivingEntity old = getTarget();
        super.setTarget(target);
        if (!getWorld().isClient && target instanceof HostileEntity && old == null) {
            if (isSleeping()) wakeUp();
            if (getOwner() instanceof PlayerEntity owner && target instanceof MobEntity mob && mob.getTarget() == owner
                    && random.nextBoolean() && sayBorya("fight_help", true, Set.of(), Map.of())) {
                return;
            }
            sayAmbient(Topic.FIGHT_START);
        }
    }

    // ---------------------------------------------------------------- голод и вкусы

    public int getHunger() {
        return hunger;
    }

    @Nullable
    public Item getFavoriteFood() {
        return favoriteFood;
    }

    @Nullable
    public Item getDislikedFood() {
        return dislikedFood;
    }

    public boolean isFavoriteKnown() {
        return favoriteKnown && favoriteFood != null;
    }

    public boolean isDislikedKnown() {
        return dislikedKnown && dislikedFood != null;
    }

    private void ensureTastes() {
        if (favoriteFood == null) favoriteFood = LOVED_POOL[random.nextInt(LOVED_POOL.length)];
        while (dislikedFood == null || dislikedFood == favoriteFood) {
            dislikedFood = DISLIKED_POOL[random.nextInt(DISLIKED_POOL.length)];
        }
    }

    @Nullable
    private static Item readItem(NbtCompound nbt, String key) {
        if (!nbt.contains(key)) return null;
        Identifier id = Identifier.tryParse(nbt.getString(key));
        if (id == null || !Registries.ITEM.containsId(id)) return null;
        return Registries.ITEM.get(id);
    }

    private static boolean isSafeFood(ItemStack stack) {
        if (stack.isEmpty() || stack.get(DataComponentTypes.FOOD) == null) return false;
        return !stack.isOf(Items.ROTTEN_FLESH) && !stack.isOf(Items.SPIDER_EYE) && !stack.isOf(Items.POISONOUS_POTATO)
                && !stack.isOf(Items.PUFFERFISH) && !stack.isOf(Items.CHICKEN) && !stack.isOf(Items.SUSPICIOUS_STEW)
                && !stack.isOf(Items.GOLDEN_APPLE) && !stack.isOf(Items.ENCHANTED_GOLDEN_APPLE)
                && !stack.isOf(Items.CHORUS_FRUIT);
    }

    private int findFoodSlot(boolean preferFavorite) {
        int found = -1;
        for (int i = 0; i < inventory.size(); i++) {
            ItemStack s = inventory.getStack(i);
            if (!isSafeFood(s)) continue;
            if (preferFavorite && s.isOf(favoriteFood)) return i;
            if (found < 0 && !s.isOf(dislikedFood)) found = i;
        }
        if (found < 0) {
            for (int i = 0; i < inventory.size(); i++) {
                if (isSafeFood(inventory.getStack(i))) return i;
            }
        }
        return found;
    }

    /** Инициатива: голодный Дружок сам перекусывает из рюкзака. */
    private void tryEatFromBackpack() {
        int slot = findFoodSlot(true);
        if (slot < 0) return;
        ItemStack stack = inventory.getStack(slot);
        FoodComponent food = stack.get(DataComponentTypes.FOOD);
        if (food == null) return;
        Text name = stack.getName();
        hunger = Math.min(MAX_HUNGER, hunger + Math.max(1, food.nutrition()));
        heal(Math.max(1, food.nutrition() / 2f));
        stack.decrement(1);
        playSound(SoundEvents.ENTITY_GENERIC_EAT, 1.0f, 1.0f);
        sayAmbient(Topic.EAT, name);
    }

    public void complainStarving() {
        if (hungerTalkCooldown <= 0 && sayAmbient(Topic.STARVING)) hungerTalkCooldown = 2400;
    }

    public void onWorkTick() {
        if (++workExhaustion >= 12) {
            workExhaustion = 0;
            if (hunger > 0) hunger--;
        }
    }

    // ---------------------------------------------------------------- дом и сон

    public boolean hasHome() {
        return homePos != null && homeDim != null;
    }

    @Nullable
    public BlockPos getHomePos() {
        return homePos;
    }

    public boolean isHomeInThisWorld() {
        return hasHome() && getWorld().getRegistryKey() == homeDim;
    }

    public void setHome(BlockPos pos, World world) {
        homePos = pos.toImmutable();
        homeDim = world.getRegistryKey();
        diary.add(getWorld(), "home", "");
        say(Topic.HOME_SET, true);
    }

    public void clearHome() {
        homePos = null;
        homeDim = null;
        if (getMode() == CompanionMode.HOME) setMode(CompanionMode.FOLLOW);
    }

    @Nullable
    private BlockPos findBedNear(BlockPos center) {
        for (BlockPos p : BlockPos.iterateOutwards(center, 3, 2, 3)) {
            BlockState state = getWorld().getBlockState(p);
            if (state.getBlock() instanceof BedBlock && state.get(BedBlock.PART) == BedPart.HEAD
                    && !state.get(BedBlock.OCCUPIED)) {
                return p.toImmutable();
            }
        }
        return null;
    }

    @Override
    protected boolean isImmobile() {
        return super.isImmobile() || isSleeping();
    }

    // ---------------------------------------------------------------- жизнь

    /** Раз в секунду: голод, сон, погода, забота о хозяине и фоновые реплики. */
    private void tickLife() {
        World world = getWorld();
        ensureTastes();
        this.dataTracker.set(HUNGER_SYNC, hunger);

        if (++hungerTimer >= 45) {
            hungerTimer = 0;
            if (hunger > 0) hunger--;
        }
        if (hunger <= 10 && age % 100 == 0) tryEatFromBackpack();
        if (hunger <= 6 && hungerTalkCooldown <= 0 && isTamed()) {
            boolean spoke = hunger == 0 ? sayAmbient(Topic.STARVING)
                    : sayAmbient(Topic.HUNGRY, favoriteFood != null ? favoriteFood.getName() : Text.literal("?"));
            if (spoke) hungerTalkCooldown = 2400;
        }

        if (getHealth() < getMaxHealth() * 0.3f && lowHealthCooldown <= 0) {
            lowHealthCooldown = 900;
            say(Topic.LOW_HEALTH, false);
        }

        diary.tickDays(world);

        // время суток и погода
        boolean night = world.isNight();
        boolean raining = world.isRaining();
        if (wasNight != null && isTamed()) {
            if (night && !wasNight) sayAmbient(Topic.NIGHT);
            if (!night && wasNight) sayAmbient(Topic.MORNING);
        }
        if (wasRaining != null && raining && !wasRaining && isTamed()) sayAmbient(Topic.RAIN);
        if (wasRaining != null && !raining && wasRaining && isTamed()) sayBorya("rain_end", true, Set.of(), Map.of());
        tickBoryaScenes(world);
        wasNight = night;
        wasRaining = raining;

        // сон дома
        if (getMode() == CompanionMode.HOME && isHomeInThisWorld() && night && !isSleeping()
                && getTarget() == null && getBlockPos().isWithinDistance(homePos, 3)) {
            BlockPos bed = findBedNear(homePos);
            if (bed != null) {
                sleep(bed);
                sayAmbient(Topic.SLEEP);
            }
        }
        if (isSleeping() && (!night || getMode() != CompanionMode.HOME || getTarget() != null)) {
            wakeUp();
        }

        LivingEntity ownerEntity = getOwner();
        if (!(ownerEntity instanceof PlayerEntity owner) || !owner.isAlive() || owner.getWorld() != world) {
            ticksAwayFromOwner += 20;
            return;
        }
        double distSq = squaredDistanceTo(owner);

        // встреча после долгой разлуки
        if (distSq < 16 * 16) {
            if (ticksAwayFromOwner >= 6000) say(Topic.HELLO, false);
            ticksAwayFromOwner = 0;
        } else if (distSq > 32 * 32) {
            ticksAwayFromOwner += 20;
        }

        // дремлет рядом со спящим хозяином
        if (owner.isSleeping() && distSq < 7 * 7 && getMode() == CompanionMode.FOLLOW && !dozing) {
            dozing = true;
            setInSittingPose(true);
            sayAmbient(Topic.SLEEP);
        } else if (dozing && !owner.isSleeping()) {
            dozing = false;
            setInSittingPose(isSitting());
        }

        // забота о хозяине
        if (owner.getHealth() < owner.getMaxHealth() * 0.3f && distSq < 16 * 16 && ownerHurtCooldown <= 0) {
            ownerHurtCooldown = 900;
            say(Topic.OWNER_LOW_HEALTH, false);
        }
        if (shareFoodCooldown <= 0 && distSq < 8 * 8 && owner.getHungerManager().getFoodLevel() <= 6) {
            int slot = findFoodSlot(false);
            if (slot >= 0 && (hunger >= 8 || inventory.getStack(slot).getCount() >= 2)) {
                ItemStack gift = inventory.getStack(slot).split(1);
                Text name = gift.getName();
                owner.getInventory().offerOrDrop(gift);
                say(Topic.SHARE_FOOD, false, name);
                shareFoodCooldown = 2400;
            }
        }

        // хозяин долго смотрит на Дружка
        if (distSq < 8 * 8 && isLookedAtBy(owner)) {
            if (++ownerStareTicks == 4) sayBorya("stare", true, Set.of(), Map.of());
        } else {
            ownerStareTicks = 0;
        }

        // просто болтает: мысли вслух, солнце и луна, звери вокруг
        if (getMode() == CompanionMode.FOLLOW && distSq < 12 * 12 && getTarget() == null
                && random.nextInt(240) == 0) {
            if (!talkAboutAnimal(world)) {
                int roll = random.nextInt(4);
                boolean spoke = false;
                if (roll == 0 && world.isSkyVisible(getBlockPos())) {
                    spoke = sayBorya(night ? "moon" : "sun", true, Set.of(), Map.of());
                } else if (roll == 1 && world.isSkyVisible(getBlockPos()) && raining
                        && world.getBiome(getBlockPos()).value().isCold(getBlockPos())) {
                    spoke = sayBorya("snow", true, Set.of(), Map.of());
                }
                if (!spoke) sayAmbient(Topic.IDLE);
            }
        }
    }

    /** Сценки из «Моего Бори»: горит, плюхнулся в воду, вылез. */
    private void tickBoryaScenes(World world) {
        if (!isTamed()) return;
        if (isOnFire() && fireTalkCooldown <= 0) {
            fireTalkCooldown = 400;
            sayBorya("on_fire", false, Set.of(), Map.of());
        }
        boolean inWater = isTouchingWater() && !isOnGround();
        if (inWater && !wasInWater) sayBorya("water_in", true, Set.of(), Map.of());
        if (!inWater && wasInWater && isOnGround()) sayBorya("water_out", true, Set.of(), Map.of());
        wasInWater = inWater;
    }

    /** Смотрит ли игрок прямо на Дружка. */
    private boolean isLookedAtBy(PlayerEntity player) {
        Vec3d look = player.getRotationVec(1.0f).normalize();
        Vec3d to = new Vec3d(getX() - player.getX(), getEyeY() - player.getEyeY(), getZ() - player.getZ());
        double length = to.length();
        if (length < 1.0e-3) return false;
        return look.dotProduct(to.multiply(1.0 / length)) > 1.0 - 0.025 / Math.max(1.0, length * 0.25)
                && player.canSee(this);
    }

    /** Заметил зверя рядом и сказал про него что-нибудь (у Бори есть реплики почти про всех). */
    private boolean talkAboutAnimal(World world) {
        List<MobEntity> around = world.getEntitiesByClass(MobEntity.class, getBoundingBox().expand(10),
                e -> e != this && e.isAlive() && !(e instanceof HostileEntity) && !(e instanceof CompanionEntity));
        if (around.isEmpty()) return false;
        MobEntity seen = around.get(random.nextInt(around.size()));
        String id = net.minecraft.registry.Registries.ENTITY_TYPE.getId(seen.getType()).getPath();
        if (!BoryaLines.has(id) || !canSee(seen)) return false;
        long now = world.getTime();
        Long next = animalTalkAt.get(id);
        if (next != null && now < next) return false;
        Set<String> extra = new HashSet<>();
        if (seen instanceof TameableEntity tameable) {
            extra.add(tameable.isTamed() ? "ручной" : "дикий");
            extra.add(tameable.isSitting() ? "сидит" : "не сидит");
        } else if (seen instanceof net.minecraft.entity.passive.AbstractHorseEntity horse) {
            extra.add(horse.isTame() ? "ручной" : "дикий");
        } else {
            extra.add("дикий");
        }
        if (seen instanceof net.minecraft.entity.passive.SheepEntity sheep) {
            extra.add(sheep.isSheared() ? "стриженая" : "есть шерсть");
        }
        if (seen instanceof net.minecraft.entity.passive.BatEntity bat) {
            extra.add(bat.isRoosting() ? "висит" : "летает");
        }
        if (!sayBorya(id, true, extra, Map.of())) return false;
        animalTalkAt.put(id, now + 12_000);
        getLookControl().lookAt(seen);
        return true;
    }

    // ---------------------------------------------------------------- приказы

    /** Выполнить приказ из чата. speak — сказать стандартную реплику-подтверждение. */
    public void executeOrder(Order order, ServerPlayerEntity player, boolean speak) {
        switch (order) {
            case FOLLOW, STAY, GUARD, MINE, WOOD, FARM, FISH -> {
                CompanionMode mode = switch (order) {
                    case STAY -> CompanionMode.STAY;
                    case GUARD -> CompanionMode.GUARD;
                    case MINE -> CompanionMode.MINE;
                    case WOOD -> CompanionMode.WOOD;
                    case FARM -> CompanionMode.FARM;
                    case FISH -> CompanionMode.FISH;
                    default -> CompanionMode.FOLLOW;
                };
                if (!setMode(mode)) {
                    say(Topic.ORDER_LOCKED, true, mode.requiredSkill.level);
                } else if (speak) {
                    switch (mode) {
                        case STAY -> say(Topic.ORDER_STAY, true);
                        case GUARD -> say(Topic.ORDER_GUARD, true);
                        case FOLLOW -> say(Topic.ORDER_FOLLOW, true);
                        default -> say(Topic.ORDER_WORK, true, mode.displayName());
                    }
                }
            }
            case COME -> {
                setMode(CompanionMode.FOLLOW);
                if (squaredDistanceTo(player) > 16 * 16 && player.getWorld() == getWorld()) {
                    requestTeleport(player.getX(), player.getY(), player.getZ());
                } else {
                    getNavigation().startMovingTo(player, 1.2);
                }
                if (speak) say(Topic.ORDER_FOLLOW, true);
            }
            case HOME -> {
                if (!hasHome()) {
                    say(Topic.ORDER_NO_HOME, true);
                } else {
                    setMode(CompanionMode.HOME);
                    if (speak) say(Topic.HOME_GO, true);
                }
            }
            case SET_HOME -> setHome(player.getBlockPos(), player.getWorld());
        }
    }

    /** Краткое описание состояния и окружения для нейросети. */
    public String describeForAi() {
        World world = getWorld();
        StringBuilder sb = new StringBuilder();
        sb.append("- уровень дружбы: ").append(getCompanionLevel()).append(" из ").append(MAX_LEVEL)
                .append(" (очки ").append(getFriendship()).append(")\n");
        sb.append("- здоровье: ").append(Math.round(getHealth())).append("/").append(Math.round(getMaxHealth()))
                .append(", сытость: ").append(hunger).append("/").append(MAX_HUNGER).append("\n");
        sb.append("- режим: ").append(getMode().key).append(isSleeping() ? " (спит)" : "").append("\n");
        long time = world.getTimeOfDay() % 24000L;
        sb.append("- время: ").append(time < 12500 ? "день" : "ночь")
                .append(", день №").append(Diary.day(world))
                .append(world.isThundering() ? ", гроза" : world.isRaining() ? ", дождь" : ", ясно").append("\n");
        sb.append("- мир: ").append(world.getRegistryKey().getValue())
                .append(", биом: ").append(world.getBiome(getBlockPos()).getKey()
                        .map(k -> k.getValue().toString()).orElse("?")).append("\n");
        sb.append("- в руке: ").append(getMainHandStack().isEmpty() ? "ничего" : getMainHandStack().getName().getString());
        if (!getOffHandStack().isEmpty()) sb.append(", в левой: ").append(getOffHandStack().getName().getString());
        sb.append("\n");
        java.util.Map<String, Integer> items = new java.util.LinkedHashMap<>();
        for (int i = 0; i < inventory.size(); i++) {
            ItemStack st = inventory.getStack(i);
            if (!st.isEmpty()) items.merge(st.getName().getString(), st.getCount(), Integer::sum);
        }
        sb.append("- в рюкзаке: ");
        if (items.isEmpty()) {
            sb.append("пусто");
        } else {
            items.entrySet().stream().limit(10).forEach(e -> sb.append(e.getKey()).append(" x").append(e.getValue()).append("; "));
        }
        sb.append("\n");
        List<HostileEntity> foes = world.getEntitiesByClass(HostileEntity.class, getBoundingBox().expand(16), LivingEntity::isAlive);
        sb.append("- монстров рядом: ").append(foes.size());
        foes.stream().limit(4).forEach(f -> sb.append(" ").append(f.getName().getString()));
        sb.append("\n");
        sb.append("- дом: ").append(hasHome() ? "есть" : "не задан").append("\n");
        if (favoriteFood != null) sb.append("- любимая еда: ").append(favoriteFood.getName().getString())
                .append(favoriteKnown ? " (игрок уже знает)" : " (секрет, можно намекнуть)").append("\n");
        if (dislikedFood != null) sb.append("- не любит: ").append(dislikedFood.getName().getString()).append("\n");
        sb.append("- убито монстров вместе: ").append(diary.kills()).append(", добыто блоков: ").append(diary.blocks());
        return sb.toString();
    }

    // ---------------------------------------------------------------- дневник

    public Diary getDiary() {
        return diary;
    }

    public ItemStack createDiaryBook() {
        List<RawFilteredPair<Text>> pages = new ArrayList<>();
        Text title = Text.translatable("diary.druzhok.title", getDisplayName());
        net.minecraft.text.MutableText page = Text.empty().append(title.copy().formatted(Formatting.BOLD))
                .append(Text.literal("\n\n"))
                .append(Text.translatable("diary.druzhok.stats", getCompanionLevel(), diary.kills(), diary.blocks()))
                .append(Text.literal("\n"));
        int onPage = 1;
        for (Diary.Entry entry : diary.entries()) {
            if (onPage >= 5) {
                pages.add(RawFilteredPair.of(page));
                page = Text.empty();
                onPage = 0;
            }
            page.append(Diary.render(entry)).append(Text.literal("\n"));
            onPage++;
        }
        pages.add(RawFilteredPair.of(page));
        if (pages.size() > 100) pages = pages.subList(pages.size() - 100, pages.size());

        ItemStack book = new ItemStack(Items.WRITTEN_BOOK);
        String plainTitle = getDisplayName().getString();
        if (plainTitle.length() > 32) plainTitle = plainTitle.substring(0, 32);
        book.set(DataComponentTypes.WRITTEN_BOOK_CONTENT, new WrittenBookContentComponent(
                RawFilteredPair.of(plainTitle), getDisplayName().getString(), 0, pages, true));
        return book;
    }

    // ---------------------------------------------------------------- смерть и возвращение

    @Override
    public void onDeath(DamageSource damageSource) {
        super.onDeath(damageSource);
        if (getWorld().isClient || !isTamed() || getOwnerUuid() == null || getServer() == null) return;
        if (isSleeping()) wakeUp();
        diary.add(getWorld(), "died", "");
        NbtCompound data = new NbtCompound();
        writeCustomDataToNbt(data);
        if (hasCustomName() && getCustomName() != null) {
            data.putString("DruzhokName", Text.Serialization.toJsonString(getCustomName(), getRegistryManager()));
        }
        RespawnState.get(getServer()).schedule(getUuid(), getOwnerUuid(), data);
        ChatHandler.forget(getUuid());
        notifyOwner(Text.translatable("message.druzhok.died", getDisplayName(), RespawnState.RESPAWN_TICKS / 20)
                .formatted(Formatting.YELLOW));
    }

    public void restoreNameFrom(NbtCompound data) {
        if (data.contains("DruzhokName")) {
            Text name = Text.Serialization.fromJson(data.getString("DruzhokName"), getRegistryManager());
            if (name != null) setCustomName(name);
        }
    }

    /** Вызывается после самовозрождения: здоровье и сытость полные, немного дружбы потеряно. */
    public void onRespawned() {
        setPersistent();
        dataTracker.set(FRIENDSHIP, Math.max(0, getFriendship() - 20));
        applyLevelStats(true);
        hunger = MAX_HUNGER;
        if (getMode() != CompanionMode.HOME) {
            dataTracker.set(MODE, CompanionMode.FOLLOW.ordinal());
            setSitting(false);
            setInSittingPose(false);
        }
        diary.add(getWorld(), "respawned", "");
        greetTopic = Topic.RESPAWN;
        greetDelay = 30;
        notifyOwner(Text.translatable("message.druzhok.respawned", getDisplayName()).formatted(Formatting.GREEN));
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
