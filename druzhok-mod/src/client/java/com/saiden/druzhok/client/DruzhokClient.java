package com.saiden.druzhok.client;

import com.saiden.druzhok.Druzhok;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.rendering.v1.EntityModelLayerRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.EntityRendererRegistry;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayConnectionEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import com.saiden.druzhok.network.SpeechPayload;
import net.minecraft.client.model.Dilation;
import net.minecraft.client.model.TexturedModelData;
import net.minecraft.client.render.entity.model.BipedEntityModel;
import net.minecraft.client.render.entity.model.EntityModelLayer;

public class DruzhokClient implements ClientModInitializer {
    public static final EntityModelLayer COMPANION_LAYER = new EntityModelLayer(Druzhok.id("companion"), "main");

    @Override
    public void onInitializeClient() {
        EntityModelLayerRegistry.registerModelLayer(COMPANION_LAYER,
                () -> TexturedModelData.of(BipedEntityModel.getModelData(Dilation.NONE, 0.0f), 64, 64));
        EntityRendererRegistry.register(Druzhok.COMPANION, CompanionRenderer::new);
        ClientPlayNetworking.registerGlobalReceiver(SpeechPayload.ID, (payload, context) ->
                SpeechBubbles.show(payload.entityId(), payload.text(), payload.durationMs()));
        ClientPlayConnectionEvents.DISCONNECT.register((handler, client) -> SpeechBubbles.clear());
    }
}
