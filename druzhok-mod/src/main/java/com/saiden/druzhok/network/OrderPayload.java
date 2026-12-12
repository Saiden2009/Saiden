package com.saiden.druzhok.network;

import com.saiden.druzhok.Druzhok;
import com.saiden.druzhok.chat.Order;
import com.saiden.druzhok.entity.CompanionEntity;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.entity.Entity;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.codec.PacketCodecs;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.server.network.ServerPlayerEntity;

/** Приказ из колеса команд: id Дружка и тег приказа (как у нейросети: follow, mine, fish…; backpack — рюкзак). */
public record OrderPayload(int entityId, String tag) implements CustomPayload {
    public static final CustomPayload.Id<OrderPayload> ID = new CustomPayload.Id<>(Druzhok.id("order"));
    public static final PacketCodec<RegistryByteBuf, OrderPayload> CODEC = PacketCodec.tuple(
            PacketCodecs.VAR_INT, OrderPayload::entityId,
            PacketCodecs.string(32), OrderPayload::tag,
            OrderPayload::new);

    @Override
    public Id<? extends CustomPayload> getId() {
        return ID;
    }

    public static void handle(OrderPayload payload, ServerPlayNetworking.Context context) {
        ServerPlayerEntity player = context.player();
        Entity entity = player.getServerWorld().getEntityById(payload.entityId());
        if (!(entity instanceof CompanionEntity companion) || !companion.isOwner(player)) return;
        if (companion.squaredDistanceTo(player) > 96 * 96) return;
        if (payload.tag().equals("backpack")) {
            if (companion.squaredDistanceTo(player) < 8 * 8) companion.openBackpack(player);
            return;
        }
        if (payload.tag().startsWith("perk:")) {
            com.saiden.druzhok.entity.Perk perk = com.saiden.druzhok.entity.Perk.byKey(payload.tag().substring(5));
            if (perk != null) companion.takePerk(perk, player);
            return;
        }
        if (payload.tag().startsWith("reset:")) {
            com.saiden.druzhok.entity.Branch branch = com.saiden.druzhok.entity.Branch.byKey(payload.tag().substring(6));
            if (branch != null) companion.resetBranch(branch, player);
            return;
        }
        Order order = Order.byTag(payload.tag());
        if (order != null) companion.executeOrder(order, player, true);
    }
}
