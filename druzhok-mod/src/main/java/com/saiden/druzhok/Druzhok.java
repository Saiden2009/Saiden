package com.saiden.druzhok;

import com.saiden.druzhok.command.DruzhokCommand;
import com.saiden.druzhok.entity.CompanionEntity;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.command.v2.CommandRegistrationCallback;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerTickEvents;
import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import com.saiden.druzhok.chat.AiConfig;
import com.saiden.druzhok.chat.ChatHandler;
import com.saiden.druzhok.network.SpeechPayload;
import net.fabricmc.fabric.api.entity.event.v1.ServerLivingEntityEvents;
import net.minecraft.entity.player.PlayerEntity;
import net.fabricmc.fabric.api.itemgroup.v1.ItemGroupEvents;
import net.fabricmc.fabric.api.object.builder.v1.entity.FabricDefaultAttributeRegistry;
import net.minecraft.entity.EntityType;
import net.minecraft.entity.SpawnGroup;
import net.minecraft.item.Item;
import net.minecraft.item.ItemGroups;
import net.minecraft.item.SpawnEggItem;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.util.Identifier;
import net.minecraft.util.Rarity;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class Druzhok implements ModInitializer {
    public static final String MOD_ID = "druzhok";
    public static final Logger LOGGER = LoggerFactory.getLogger(MOD_ID);

    public static final EntityType<CompanionEntity> COMPANION = Registry.register(
            Registries.ENTITY_TYPE,
            id("companion"),
            EntityType.Builder.create(CompanionEntity::new, SpawnGroup.CREATURE)
                    .dimensions(0.6f, 1.8f)
                    .eyeHeight(1.62f)
                    .maxTrackingRange(10)
                    .build("companion"));

    /** Талисман дружбы: крафтится и призывает своего личного компаньона. */
    public static final Item FRIENDSHIP_CHARM = Registry.register(
            Registries.ITEM,
            id("friendship_charm"),
            new FriendshipCharmItem(new Item.Settings().maxCount(1).rarity(Rarity.UNCOMMON)));

    public static final Item COMPANION_SPAWN_EGG = Registry.register(
            Registries.ITEM,
            id("companion_spawn_egg"),
            new SpawnEggItem(COMPANION, 0x3B7D3A, 0xE0B98A, new Item.Settings()));

    public static Identifier id(String path) {
        return Identifier.of(MOD_ID, path);
    }

    @Override
    public void onInitialize() {
        FabricDefaultAttributeRegistry.register(COMPANION, CompanionEntity.createCompanionAttributes());

        ItemGroupEvents.modifyEntriesEvent(ItemGroups.TOOLS).register(e -> e.add(FRIENDSHIP_CHARM));
        ItemGroupEvents.modifyEntriesEvent(ItemGroups.SPAWN_EGGS).register(e -> e.add(COMPANION_SPAWN_EGG));

        CommandRegistrationCallback.EVENT.register((dispatcher, registryAccess, environment) ->
                DruzhokCommand.register(dispatcher));

        PayloadTypeRegistry.playS2C().register(SpeechPayload.ID, SpeechPayload.CODEC);
        PayloadTypeRegistry.playC2S().register(com.saiden.druzhok.network.OrderPayload.ID,
                com.saiden.druzhok.network.OrderPayload.CODEC);
        net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking.registerGlobalReceiver(
                com.saiden.druzhok.network.OrderPayload.ID, com.saiden.druzhok.network.OrderPayload::handle);
        com.saiden.druzhok.speech.Voice.init();
        ChatHandler.register();
        ServerTickEvents.END_SERVER_TICK.register(RespawnState::tick);
        AiConfig.get(); // создаёт config/druzhok-ai.json при первом запуске

        // Стрелы и удары Дружка никогда не ранят его хозяина
        ServerLivingEntityEvents.ALLOW_DAMAGE.register((entity, source, amount) ->
                !(source.getAttacker() instanceof CompanionEntity companion
                        && entity instanceof PlayerEntity player && companion.isOwner(player)));

        LOGGER.info("Дружок готов к приключениям!");
    }
}
