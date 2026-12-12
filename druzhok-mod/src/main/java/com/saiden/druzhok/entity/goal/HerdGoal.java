package com.saiden.druzhok.entity.goal;

import com.saiden.druzhok.entity.CompanionEntity;
import com.saiden.druzhok.entity.CompanionMode;
import com.saiden.druzhok.entity.Skill;
import net.minecraft.entity.EntityType;
import net.minecraft.entity.ai.goal.Goal;
import net.minecraft.entity.passive.AnimalEntity;
import net.minecraft.entity.passive.SheepEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.inventory.SimpleInventory;
import net.minecraft.item.ItemStack;
import net.minecraft.item.Items;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.SoundCategory;
import net.minecraft.util.Hand;
import org.jetbrains.annotations.Nullable;

import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Пастух (идея из аддона «Боря: Живой напарник»): в режиме «Урожай» Дружок, когда грядки собраны,
 * стрижёт овец (если в рюкзаке есть ножницы) и подкармливает животных их едой, чтобы они плодились.
 * Не разводит больше 12 животных одного вида рядом.
 */
public class HerdGoal extends Goal {
    private static final int RADIUS = 12;
    private static final int MAX_PER_KIND = 12;

    private enum Job { SHEAR, FEED }

    private final CompanionEntity companion;
    private AnimalEntity animal;
    private Job job;
    private int cooldown;
    private int ticks;

    public HerdGoal(CompanionEntity companion) {
        this.companion = companion;
        this.setControls(EnumSet.of(Control.MOVE, Control.LOOK));
    }

    private boolean canWork() {
        return companion.getMode() == CompanionMode.FARM && companion.hasSkill(Skill.WORKER)
                && !companion.isSitting() && companion.getTarget() == null && companion.getHunger() > 0
                && companion.getWorld() instanceof ServerWorld;
    }

    @Override
    public boolean canStart() {
        if (!canWork() || --cooldown > 0) return false;
        cooldown = 60;
        return pick();
    }

    @Override
    public boolean shouldContinue() {
        return canWork() && animal != null && animal.isAlive() && ticks < 200 && stillNeeded();
    }

    @Override
    public void start() {
        ticks = 0;
        companion.getNavigation().startMovingTo(animal, 1.0);
    }

    @Override
    public void stop() {
        animal = null;
        job = null;
        companion.getNavigation().stop();
    }

    @Override
    public void tick() {
        ticks++;
        companion.getLookControl().lookAt(animal, 30.0f, 30.0f);
        if (companion.squaredDistanceTo(animal) > 2.5 * 2.5) {
            if (ticks % 10 == 0) companion.getNavigation().startMovingTo(animal, 1.0);
            return;
        }
        companion.getNavigation().stop();
        companion.swingHand(Hand.MAIN_HAND);
        ServerWorld world = (ServerWorld) companion.getWorld();
        SimpleInventory bag = companion.getInventory();
        if (job == Job.SHEAR && animal instanceof SheepEntity sheep && sheep.isShearable()) {
            int slot = find(bag, s -> s.isOf(Items.SHEARS));
            if (slot >= 0) {
                sheep.sheared(SoundCategory.NEUTRAL);
                bag.getStack(slot).damage(1, world, null, item -> {});
                if (companion.hasPerk(com.saiden.druzhok.entity.Perk.SHEPHERD)) {
                    net.minecraft.item.Item wool = net.minecraft.registry.Registries.ITEM.get(
                            net.minecraft.util.Identifier.ofVanilla(sheep.getColor().getName() + "_wool"));
                    ItemStack extra = new ItemStack(wool, 1 + companion.getRandom().nextInt(2));
                    ItemStack rest = companion.insertStack(extra);
                    if (!rest.isEmpty()) companion.dropStack(rest);
                }
                companion.addBranchXp(com.saiden.druzhok.entity.Branch.NATURE, 1);
                companion.onWorkTick();
            }
        } else if (job == Job.FEED && animal.canEat() && animal.getBreedingAge() == 0) {
            int slot = find(bag, animal::isBreedingItem);
            if (slot >= 0) {
                bag.getStack(slot).decrement(1);
                PlayerEntity owner = companion.getOwner() instanceof PlayerEntity p ? p : null;
                animal.lovePlayer(owner);
                companion.addBranchXp(com.saiden.druzhok.entity.Branch.NATURE, 1);
                companion.onWorkTick();
            }
        }
        animal = null;
    }

    private boolean stillNeeded() {
        if (job == Job.SHEAR) return animal instanceof SheepEntity sheep && sheep.isShearable();
        return animal.canEat() && animal.getBreedingAge() == 0;
    }

    private boolean pick() {
        List<AnimalEntity> around = companion.getWorld().getEntitiesByClass(AnimalEntity.class,
                companion.getBoundingBox().expand(RADIUS), a -> a.isAlive() && !a.isBaby());
        if (around.isEmpty()) return false;
        SimpleInventory bag = companion.getInventory();
        if (find(bag, s -> s.isOf(Items.SHEARS)) >= 0) {
            for (AnimalEntity a : around) {
                if (a instanceof SheepEntity sheep && sheep.isShearable()) return choose(a, Job.SHEAR);
            }
        }
        Map<EntityType<?>, Integer> count = new HashMap<>();
        Map<EntityType<?>, Integer> ready = new HashMap<>();
        for (AnimalEntity a : companion.getWorld().getEntitiesByClass(AnimalEntity.class,
                companion.getBoundingBox().expand(16), AnimalEntity::isAlive)) {
            count.merge(a.getType(), 1, Integer::sum);
            if (!a.isBaby() && a.canEat() && a.getBreedingAge() == 0) ready.merge(a.getType(), 1, Integer::sum);
        }
        AnimalEntity candidate = null;
        for (AnimalEntity a : around) {
            EntityType<?> type = a.getType();
            if (count.getOrDefault(type, 0) >= MAX_PER_KIND) continue;
            if (!a.canEat() || a.getBreedingAge() != 0) continue;
            // кормим, только если есть пара: вторая уже влюблена или тоже готова
            boolean partner = ready.getOrDefault(type, 0) >= 2 || hasLovingPartner(around, a);
            if (!partner || find(bag, a::isBreedingItem) < 0) continue;
            candidate = a;
            break;
        }
        return candidate != null && choose(candidate, Job.FEED);
    }

    private static boolean hasLovingPartner(List<AnimalEntity> around, AnimalEntity a) {
        for (AnimalEntity other : around) {
            if (other != a && other.getType() == a.getType() && other.isInLove()) return true;
        }
        return false;
    }

    private boolean choose(AnimalEntity a, Job job) {
        this.animal = a;
        this.job = job;
        return true;
    }

    private static int find(SimpleInventory bag, java.util.function.Predicate<ItemStack> test) {
        for (int i = 0; i < bag.size(); i++) {
            ItemStack s = bag.getStack(i);
            if (!s.isEmpty() && test.test(s)) return i;
        }
        return -1;
    }

    @Nullable
    public AnimalEntity current() {
        return animal;
    }
}
