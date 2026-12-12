package com.saiden.druzhok;

import com.saiden.druzhok.entity.CompanionEntity;
import net.minecraft.nbt.NbtCompound;
import net.minecraft.nbt.NbtElement;
import net.minecraft.nbt.NbtList;
import net.minecraft.registry.RegistryKey;
import net.minecraft.registry.RegistryKeys;
import net.minecraft.registry.RegistryWrapper;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.BlockPos;
import net.minecraft.world.PersistentState;

import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;
import java.util.UUID;

/** Самовозрождение: погибший Дружок возвращается к хозяину (или домой) через минуту. */
public class RespawnState extends PersistentState {
    public static final int RESPAWN_TICKS = 1200;
    private static final Type<RespawnState> TYPE = new Type<>(RespawnState::new, RespawnState::fromNbt, null);

    private static final class Pending {
        final UUID ownerId;
        final NbtCompound data;
        int ticksLeft;

        Pending(UUID ownerId, NbtCompound data, int ticksLeft) {
            this.ownerId = ownerId;
            this.data = data;
            this.ticksLeft = ticksLeft;
        }
    }

    private final Map<UUID, Pending> pending = new HashMap<>();

    public static RespawnState get(MinecraftServer server) {
        return server.getOverworld().getPersistentStateManager().getOrCreate(TYPE, "druzhok_respawn");
    }

    public void schedule(UUID entityId, UUID ownerId, NbtCompound data) {
        pending.put(entityId, new Pending(ownerId, data, RESPAWN_TICKS));
        markDirty();
    }

    public static void tick(MinecraftServer server) {
        if (server.getTicks() % 20 != 0) return;
        RespawnState state = get(server);
        if (state.pending.isEmpty()) return;
        Iterator<Map.Entry<UUID, Pending>> it = state.pending.entrySet().iterator();
        while (it.hasNext()) {
            Map.Entry<UUID, Pending> entry = it.next();
            Pending p = entry.getValue();
            p.ticksLeft -= 20;
            if (p.ticksLeft > 0) continue;
            ServerPlayerEntity owner = server.getPlayerManager().getPlayer(p.ownerId);
            if (owner == null) continue; // ждём, пока хозяин зайдёт в игру
            if (respawn(server, owner, entry.getKey(), p.data)) {
                it.remove();
            }
        }
        state.markDirty();
    }

    private static boolean respawn(MinecraftServer server, ServerPlayerEntity owner, UUID entityId, NbtCompound data) {
        ServerWorld world = owner.getServerWorld();
        BlockPos pos = owner.getBlockPos();
        if (data.contains("HomePos") && data.contains("HomeDim")) {
            Identifier dimId = Identifier.tryParse(data.getString("HomeDim"));
            ServerWorld homeWorld = dimId == null ? null
                    : server.getWorld(RegistryKey.of(RegistryKeys.WORLD, dimId));
            if (homeWorld != null) {
                world = homeWorld;
                pos = BlockPos.fromLong(data.getLong("HomePos"));
            }
        }
        CompanionEntity companion = Druzhok.COMPANION.create(world);
        if (companion == null) return false;
        companion.setUuid(entityId);
        companion.readCustomDataFromNbt(data);
        companion.restoreNameFrom(data);
        companion.refreshPositionAndAngles(pos.getX() + 0.5, pos.getY(), pos.getZ() + 0.5, owner.getYaw(), 0f);
        companion.onRespawned();
        if (!world.spawnEntity(companion)) {
            companion.setUuid(UUID.randomUUID());
            world.spawnEntity(companion);
        }
        return true;
    }

    @Override
    public NbtCompound writeNbt(NbtCompound nbt, RegistryWrapper.WrapperLookup lookup) {
        NbtList list = new NbtList();
        for (Map.Entry<UUID, Pending> e : pending.entrySet()) {
            NbtCompound c = new NbtCompound();
            c.putUuid("Id", e.getKey());
            c.putUuid("Owner", e.getValue().ownerId);
            c.put("Data", e.getValue().data);
            c.putInt("Ticks", e.getValue().ticksLeft);
            list.add(c);
        }
        nbt.put("Pending", list);
        return nbt;
    }

    public static RespawnState fromNbt(NbtCompound nbt, RegistryWrapper.WrapperLookup lookup) {
        RespawnState state = new RespawnState();
        NbtList list = nbt.getList("Pending", NbtElement.COMPOUND_TYPE);
        for (int i = 0; i < list.size(); i++) {
            NbtCompound c = list.getCompound(i);
            state.pending.put(c.getUuid("Id"),
                    new Pending(c.getUuid("Owner"), c.getCompound("Data"), c.getInt("Ticks")));
        }
        return state;
    }

}
