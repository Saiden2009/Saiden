package com.saiden.druzhok.client;

import com.saiden.druzhok.Druzhok;
import com.saiden.druzhok.entity.CompanionEntity;
import net.minecraft.client.render.VertexConsumerProvider;
import net.minecraft.client.render.entity.BipedEntityRenderer;
import net.minecraft.client.render.entity.EntityRendererFactory;
import net.minecraft.client.render.entity.feature.ArmorFeatureRenderer;
import net.minecraft.client.render.entity.model.BipedEntityModel;
import net.minecraft.client.render.entity.model.EntityModelLayers;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.util.Identifier;

public class CompanionRenderer extends BipedEntityRenderer<CompanionEntity, CompanionModel> {
    private static final Identifier TEXTURE = Druzhok.id("textures/entity/companion.png");

    public CompanionRenderer(EntityRendererFactory.Context ctx) {
        super(ctx, new CompanionModel(ctx.getPart(DruzhokClient.COMPANION_LAYER)), 0.5f);
        this.addFeature(new ArmorFeatureRenderer<>(this,
                new BipedEntityModel<>(ctx.getPart(EntityModelLayers.PLAYER_INNER_ARMOR)),
                new BipedEntityModel<>(ctx.getPart(EntityModelLayers.PLAYER_OUTER_ARMOR)),
                ctx.getModelManager()));
    }

    @Override
    public void render(CompanionEntity entity, float yaw, float tickDelta, MatrixStack matrices,
                       VertexConsumerProvider vertexConsumers, int light) {
        boolean sittingOnGround = entity.isInSittingPose() && !entity.hasVehicle();
        if (sittingOnGround) {
            matrices.push();
            matrices.translate(0.0, -0.5625, 0.0);
        }
        super.render(entity, yaw, tickDelta, matrices, vertexConsumers, light);
        if (sittingOnGround) {
            matrices.pop();
        }
    }

    @Override
    public Identifier getTexture(CompanionEntity entity) {
        return TEXTURE;
    }
}
