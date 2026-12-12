package com.saiden.druzhok.entity;

import net.minecraft.item.Item;
import net.minecraft.nbt.NbtCompound;
import net.minecraft.nbt.NbtElement;
import net.minecraft.nbt.NbtList;
import net.minecraft.registry.Registries;
import net.minecraft.text.MutableText;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import net.minecraft.util.Identifier;
import net.minecraft.world.World;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/** Дневник приключений: важные события и счётчики. */
public class Diary {
    public static final int MAX_ENTRIES = 120;
    private static final int[] KILL_MILESTONES = {10, 50, 100, 250, 500, 1000};
    private static final int[] BLOCK_MILESTONES = {100, 500, 1000, 5000};

    public record Entry(long day, String key, String arg) {
    }

    private final List<Entry> entries = new ArrayList<>();
    private int kills;
    private int blocks;
    private long metDay = -1;
    private long lastTogetherMilestone;
    private boolean firstDiamond;

    public static long day(World world) {
        return world.getTimeOfDay() / 24000L + 1;
    }

    public void add(World world, String key, String arg) {
        entries.add(new Entry(day(world), key, arg == null ? "" : arg));
        while (entries.size() > MAX_ENTRIES) entries.remove(0);
    }

    public static String item(Item item) {
        return "item:" + Registries.ITEM.getId(item);
    }

    public List<Entry> entries() {
        return Collections.unmodifiableList(entries);
    }

    public int kills() {
        return kills;
    }

    public int blocks() {
        return blocks;
    }

    public void onMet(World world) {
        if (metDay < 0) {
            metDay = day(world);
            add(world, "met", "");
        }
    }

    public void onKill(World world) {
        kills++;
        for (int m : KILL_MILESTONES) {
            if (kills == m) add(world, "kills", Integer.toString(m));
        }
    }

    public void onBlock(World world) {
        blocks++;
        for (int m : BLOCK_MILESTONES) {
            if (blocks == m) add(world, "blocks", Integer.toString(m));
        }
    }

    public void onDiamond(World world) {
        if (!firstDiamond) {
            firstDiamond = true;
            add(world, "diamond", "");
        }
    }

    /** Каждые 10 дней вместе — запись в дневник. */
    public void tickDays(World world) {
        if (metDay < 0) return;
        long together = day(world) - metDay;
        if (together > 0 && together % 10 == 0 && together > lastTogetherMilestone) {
            lastTogetherMilestone = together;
            add(world, "together", Long.toString(together));
        }
    }

    public static Text argText(String arg) {
        if (arg.startsWith("item:")) {
            Identifier id = Identifier.tryParse(arg.substring(5));
            return id == null ? Text.literal("?") : Registries.ITEM.get(id).getName();
        }
        if (arg.startsWith("skill:")) {
            return Text.translatable("skill.druzhok." + arg.substring(6));
        }
        if (arg.startsWith("perk:")) {
            return Text.translatable("perk.druzhok." + arg.substring(5));
        }
        return Text.literal(arg);
    }

    public static MutableText render(Entry entry) {
        return Text.translatable("diary.druzhok.day", entry.day()).formatted(Formatting.DARK_GRAY)
                .append(Text.literal(" "))
                .append(Text.translatable("diary.druzhok." + entry.key(), argText(entry.arg())));
    }

    public NbtCompound toNbt() {
        NbtCompound nbt = new NbtCompound();
        NbtList list = new NbtList();
        for (Entry e : entries) {
            NbtCompound c = new NbtCompound();
            c.putLong("d", e.day());
            c.putString("k", e.key());
            c.putString("a", e.arg());
            list.add(c);
        }
        nbt.put("Entries", list);
        nbt.putInt("Kills", kills);
        nbt.putInt("Blocks", blocks);
        nbt.putLong("MetDay", metDay);
        nbt.putLong("Together", lastTogetherMilestone);
        nbt.putBoolean("Diamond", firstDiamond);
        return nbt;
    }

    public void fromNbt(NbtCompound nbt) {
        entries.clear();
        NbtList list = nbt.getList("Entries", NbtElement.COMPOUND_TYPE);
        for (int i = 0; i < list.size(); i++) {
            NbtCompound c = list.getCompound(i);
            entries.add(new Entry(c.getLong("d"), c.getString("k"), c.getString("a")));
        }
        kills = nbt.getInt("Kills");
        blocks = nbt.getInt("Blocks");
        metDay = nbt.contains("MetDay") ? nbt.getLong("MetDay") : -1;
        lastTogetherMilestone = nbt.getLong("Together");
        firstDiamond = nbt.getBoolean("Diamond");
    }
}
