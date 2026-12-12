package com.saiden.druzhok.entity;

import net.minecraft.nbt.NbtCompound;
import net.minecraft.nbt.NbtElement;
import net.minecraft.nbt.NbtList;
import net.minecraft.nbt.NbtString;

import java.util.EnumMap;
import java.util.EnumSet;
import java.util.Map;
import java.util.Set;

/** Состояние веток одного друга: уровень, опыт, свободные очки и взятые улучшения. */
public final class Branches {
    private final Map<Branch, int[]> state = new EnumMap<>(Branch.class); // {уровень, опыт, очки}
    private final Set<Perk> perks = EnumSet.noneOf(Perk.class);

    public Branches() {
        for (Branch b : Branch.values()) state.put(b, new int[]{1, 0, 0});
    }

    public int level(Branch b) { return state.get(b)[0]; }
    public int xp(Branch b) { return state.get(b)[1]; }
    public int points(Branch b) { return state.get(b)[2]; }
    public boolean has(Perk p) { return perks.contains(p); }

    /** @return новый уровень, если он вырос, иначе 0 */
    public int addXp(Branch b, int amount) {
        int[] s = state.get(b);
        if (amount <= 0 || s[0] >= Branch.MAX_LEVEL) return 0;
        int was = s[0];
        s[1] += amount;
        while (s[0] < Branch.MAX_LEVEL && s[1] >= b.cost(s[0])) {
            s[1] -= b.cost(s[0]);
            s[0]++;
            s[2]++;
        }
        if (s[0] >= Branch.MAX_LEVEL) s[1] = 0;
        return s[0] > was ? s[0] : 0;
    }

    public enum Refusal { OK, TAKEN, NO_POINTS, LOW_LEVEL, NEEDS }

    public Refusal canTake(Perk p) {
        if (perks.contains(p)) return Refusal.TAKEN;
        if (level(p.branch) < p.level) return Refusal.LOW_LEVEL;
        if (p.requires != null && !perks.contains(p.requires)) return Refusal.NEEDS;
        if (points(p.branch) <= 0) return Refusal.NO_POINTS;
        return Refusal.OK;
    }

    public boolean take(Perk p) {
        if (canTake(p) != Refusal.OK) return false;
        state.get(p.branch)[2]--;
        perks.add(p);
        return true;
    }

    /** Вернуть все очки ветки (перков больше нет). */
    public void reset(Branch b) {
        int[] s = state.get(b);
        perks.removeIf(p -> {
            if (p.branch != b) return false;
            s[2]++;
            return true;
        });
    }

    public NbtCompound toNbt() {
        NbtCompound nbt = new NbtCompound();
        for (Branch b : Branch.values()) {
            int[] s = state.get(b);
            nbt.putIntArray(b.key, s.clone());
        }
        NbtList list = new NbtList();
        for (Perk p : perks) list.add(NbtString.of(p.key));
        nbt.put("perks", list);
        return nbt;
    }

    public void fromNbt(NbtCompound nbt) {
        for (Branch b : Branch.values()) {
            int[] s = nbt.getIntArray(b.key);
            if (s.length == 3) {
                state.put(b, new int[]{Math.max(1, Math.min(Branch.MAX_LEVEL, s[0])), Math.max(0, s[1]),
                        Math.max(0, s[2])});
            } else {
                state.put(b, new int[]{1, 0, 0});
            }
        }
        perks.clear();
        NbtList list = nbt.getList("perks", NbtElement.STRING_TYPE);
        for (int i = 0; i < list.size(); i++) {
            Perk p = Perk.byKey(list.getString(i));
            if (p != null) perks.add(p);
        }
    }
}
