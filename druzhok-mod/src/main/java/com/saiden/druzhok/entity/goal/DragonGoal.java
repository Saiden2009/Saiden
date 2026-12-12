package com.saiden.druzhok.entity.goal;

import com.saiden.druzhok.entity.Branch;
import com.saiden.druzhok.entity.CompanionEntity;
import com.saiden.druzhok.entity.Perk;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.ai.goal.Goal;
import net.minecraft.entity.attribute.EntityAttributes;
import net.minecraft.entity.boss.dragon.EnderDragonEntity;
import net.minecraft.entity.boss.dragon.EnderDragonPart;
import net.minecraft.entity.decoration.EndCrystalEntity;
import net.minecraft.item.BowItem;
import net.minecraft.item.CrossbowItem;
import net.minecraft.item.ItemStack;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.util.Hand;
import net.minecraft.util.hit.HitResult;
import net.minecraft.util.math.Box;
import net.minecraft.util.math.Vec3d;
import net.minecraft.world.RaycastContext;
import net.minecraft.world.World;
import org.jetbrains.annotations.Nullable;

import java.util.EnumSet;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Навык «Драконоборец»: в Крае стреляет по кристаллам на башнях, по летящему дракону,
 * а когда дракон садится на портал — бежит бить его в голову. Держится рядом с хозяином.
 */
public class DragonGoal extends Goal {
    private static final double CRYSTAL_RANGE = 72;
    private static final double DRAGON_SHOOT_RANGE = 48;

    private final CompanionEntity companion;
    @Nullable
    private EnderDragonEntity dragon;
    @Nullable
    private UUID greetedDragon;
    @Nullable
    private EndCrystalEntity crystal;
    private int shotsAtCrystal;
    private final Map<UUID, Long> skipCrystal = new HashMap<>();
    private int cooldown;
    private int meleeCooldown;
    private int repath;
    private boolean wasPerched;
    private int crystalsBroken;

    public DragonGoal(CompanionEntity companion) {
        this.companion = companion;
        this.setControls(EnumSet.of(Control.MOVE, Control.LOOK));
    }

    private boolean ready() {
        LivingEntity owner = companion.getOwner();
        return companion.hasPerk(Perk.DRAGON) && companion.getWorld() instanceof ServerWorld
                && companion.getWorld().getRegistryKey() == World.END && !companion.isSitting()
                && !companion.isElytraFlying() && owner != null && owner.isAlive()
                && owner.getWorld() == companion.getWorld() && companion.squaredDistanceTo(owner) < 96 * 96;
    }

    @Override
    public boolean canStart() {
        if (companion.age % 20 != 0 || !ready()) return false;
        dragon = findDragon();
        return dragon != null;
    }

    @Override
    public boolean shouldContinue() {
        return ready() && dragon != null && dragon.isAlive() && !dragon.isRemoved();
    }

    @Nullable
    private EnderDragonEntity findDragon() {
        return companion.getWorld().getEntitiesByClass(EnderDragonEntity.class,
                companion.getBoundingBox().expand(192, 128, 192), LivingEntity::isAlive)
                .stream().findFirst().orElse(null);
    }

    @Override
    public void start() {
        cooldown = 0;
        meleeCooldown = 0;
        crystal = null;
        if (companion.getTarget() instanceof EnderDragonEntity) companion.setTarget(null);
        if (dragon != null && !dragon.getUuid().equals(greetedDragon)) {
            greetedDragon = dragon.getUuid();
            crystalsBroken = 0;
            companion.sayKey("dragon.druzhok.start", "храбрость");
        }
    }

    @Override
    public void stop() {
        if (dragon != null && (dragon.getHealth() <= 0.0f || dragon.isDead())) {
            companion.sayKey("dragon.druzhok.won", "радость");
            companion.addBranchXp(Branch.FIGHT, 150);
            companion.addFriendship(25);
            companion.getDiary().add(companion.getWorld(), "dragon", "");
        }
        dragon = null;
        crystal = null;
        companion.clearActiveItem();
        companion.setUsingRanged(false);
        companion.getNavigation().stop();
    }

    @Override
    public boolean shouldRunEveryTick() {
        return true;
    }

    @Override
    public void tick() {
        if (dragon == null) return;
        if (companion.getTarget() instanceof EnderDragonEntity) companion.setTarget(null);
        if (cooldown > 0) cooldown--;
        if (meleeCooldown > 0) meleeCooldown--;

        boolean perched = dragon.getPhaseManager().getCurrent().isSittingOrHovering();
        if (perched && !wasPerched) companion.sayKey("dragon.druzhok.perched", "охота");
        wasPerched = perched;

        if (perched && tickMelee()) return;

        stayNearOwner();
        if (!companion.canUseRanged()) return;

        // кристаллы в приоритете: пока они целы, дракон лечится
        if (crystal != null && (!crystal.isAlive() || crystal.isRemoved())) {
            if (shotsAtCrystal > 0) {
                crystalsBroken++;
                if (crystalsBroken == 1 || companion.getRandom().nextInt(3) == 0) {
                    companion.sayKey("dragon.druzhok.crystal", "радость");
                }
            }
            crystal = null;
        }
        if (crystal == null && companion.age % 10 == 0) {
            crystal = findCrystal();
            shotsAtCrystal = 0;
        }
        Vec3d aim = null;
        if (crystal != null) {
            if (shotsAtCrystal >= 6) { // в клетке или не долетает — попробуем позже
                skipCrystal.put(crystal.getUuid(), companion.getWorld().getTime() + 600);
                crystal = null;
            } else {
                aim = crystal.getBoundingBox().getCenter();
            }
        }
        if (aim == null && companion.squaredDistanceTo(dragon) < DRAGON_SHOOT_RANGE * DRAGON_SHOOT_RANGE
                && canSee(dragon.getBoundingBox().getCenter())) {
            aim = dragon.getBoundingBox().getCenter();
        }
        if (aim == null) {
            if (companion.isUsingItem()) companion.clearActiveItem();
            return;
        }
        companion.getLookControl().lookAt(aim.x, aim.y, aim.z, 30.0f, 30.0f);
        shoot(aim);
    }

    private void stayNearOwner() {
        LivingEntity owner = companion.getOwner();
        if (owner == null) return;
        if (companion.squaredDistanceTo(owner) > 10 * 10) {
            if (--repath <= 0) {
                repath = 20;
                companion.getNavigation().startMovingTo(owner, 1.1);
            }
        } else {
            companion.getNavigation().stop();
        }
    }

    /** Дракон сел на портал: подбежать и бить. @return true, если занят ближним боем */
    private boolean tickMelee() {
        Vec3d head = dragon.head.getPos();
        if (companion.squaredDistanceTo(head) > 40 * 40) return false;
        companion.getLookControl().lookAt(head.x, head.y, head.z, 30.0f, 30.0f);
        if (companion.isUsingItem()) companion.clearActiveItem();
        companion.setUsingRanged(false);
        Box reach = companion.getBoundingBox().expand(2.5, 1.5, 2.5);
        EnderDragonPart hit = null;
        if (reach.intersects(dragon.head.getBoundingBox())) {
            hit = dragon.head;
        } else {
            for (EnderDragonPart part : dragon.getBodyParts()) {
                if (reach.intersects(part.getBoundingBox())) {
                    hit = part;
                    break;
                }
            }
        }
        if (hit == null) {
            if (--repath <= 0) {
                repath = 10;
                companion.getNavigation().startMovingTo(head.x, dragon.getY(), head.z, 1.3);
            }
            return true;
        }
        companion.getNavigation().stop();
        if (meleeCooldown <= 0) {
            meleeCooldown = 20;
            companion.swingHand(Hand.MAIN_HAND);
            float damage = (float) companion.getAttributeValue(EntityAttributes.GENERIC_ATTACK_DAMAGE);
            dragon.damagePart(hit, companion.getDamageSources().mobAttack(companion), damage);
            ItemStack weapon = companion.getMainHandStack();
            if (weapon.isDamageable()) weapon.damage(1, companion, net.minecraft.entity.EquipmentSlot.MAINHAND);
        }
        return true;
    }

    @Nullable
    private EndCrystalEntity findCrystal() {
        long now = companion.getWorld().getTime();
        skipCrystal.values().removeIf(until -> until < now);
        EndCrystalEntity best = null;
        double bestDist = Double.MAX_VALUE;
        for (EndCrystalEntity c : companion.getWorld().getEntitiesByClass(EndCrystalEntity.class,
                companion.getBoundingBox().expand(CRYSTAL_RANGE), EndCrystalEntity::isAlive)) {
            if (skipCrystal.containsKey(c.getUuid())) continue;
            double d = companion.squaredDistanceTo(c);
            if (d < bestDist && canSee(c.getBoundingBox().getCenter())) {
                best = c;
                bestDist = d;
            }
        }
        return best;
    }

    private boolean canSee(Vec3d point) {
        Vec3d eye = companion.getEyePos();
        return companion.getWorld().raycast(new RaycastContext(eye, point, RaycastContext.ShapeType.COLLIDER,
                RaycastContext.FluidHandling.NONE, companion)).getType() == HitResult.Type.MISS;
    }

    private void shoot(Vec3d aim) {
        companion.setUsingRanged(true);
        ItemStack weapon = companion.getMainHandStack();
        if (weapon.getItem() instanceof CrossbowItem) {
            if (CrossbowItem.isCharged(weapon)) {
                if (cooldown <= 0) {
                    companion.shootCrossbowAtPos(aim);
                    if (crystal != null) shotsAtCrystal++;
                    cooldown = 15;
                }
            } else if (companion.isUsingItem()) {
                if (companion.getItemUseTime() >= CrossbowItem.getPullTime(weapon, companion)) {
                    companion.clearActiveItem();
                    companion.chargeCrossbow();
                }
            } else if (companion.hasArrows()) {
                companion.setCurrentHand(Hand.MAIN_HAND);
            }
        } else if (weapon.getItem() instanceof BowItem) {
            if (companion.isUsingItem()) {
                if (companion.getItemUseTime() >= 20) {
                    companion.clearActiveItem();
                    companion.shootArrowAtPos(aim, 1.0f);
                    if (crystal != null) shotsAtCrystal++;
                    cooldown = 12;
                }
            } else if (cooldown <= 0 && companion.hasArrows()) {
                companion.setCurrentHand(Hand.MAIN_HAND);
            }
        }
    }
}
