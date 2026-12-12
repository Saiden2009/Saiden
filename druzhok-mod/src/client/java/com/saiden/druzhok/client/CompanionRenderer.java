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
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.render.LightmapTextureManager;
import net.minecraft.text.OrderedText;
import net.minecraft.text.Text;
import org.joml.Matrix4f;

import java.util.List;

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
        Text bubble = SpeechBubbles.get(entity.getId());
        if (bubble != null && !entity.isInvisible() && this.dispatcher.getSquaredDistanceToCamera(entity) < 32 * 32) {
            renderBubble(entity, bubble, matrices, vertexConsumers, light, sittingOnGround);
        }
    }

    /** Облачко с репликой над головой: светлый фон, тёмный текст, перенос строк. */
    private void renderBubble(CompanionEntity entity, Text text, MatrixStack matrices,
                              VertexConsumerProvider vertexConsumers, int light, boolean sitting) {
        TextRenderer font = this.getTextRenderer();
        List<OrderedText> lines = font.wrapLines(text, 150);
        if (lines.size() > 4) lines = lines.subList(0, 4);
        double base = entity.getHeight() + (entity.hasCustomName() ? 0.75 : 0.55) - (sitting ? 0.5625 : 0.0)
                - (entity.isSleeping() ? 1.2 : 0.0);
        matrices.push();
        matrices.translate(0.0, base, 0.0);
        matrices.multiply(this.dispatcher.getRotation());
        matrices.scale(0.025f, -0.025f, 0.025f);
        Matrix4f matrix = matrices.peek().getPositionMatrix();
        int lineHeight = 10;
        float top = -(lines.size() * lineHeight);
        for (int i = 0; i < lines.size(); i++) {
            OrderedText line = lines.get(i);
            float x = -font.getWidth(line) / 2.0f;
            font.draw(line, x, top + i * lineHeight, 0xFF1E1E1E, false, matrix, vertexConsumers,
                    TextRenderer.TextLayerType.NORMAL, 0xE6FFFFFF, LightmapTextureManager.MAX_LIGHT_COORDINATE);
        }
        matrices.pop();
    }

    @Override
    public Identifier getTexture(CompanionEntity entity) {
        return TEXTURE;
    }
}
