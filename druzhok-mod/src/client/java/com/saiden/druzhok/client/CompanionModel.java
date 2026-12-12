package com.saiden.druzhok.client;

import com.saiden.druzhok.entity.CompanionEntity;
import net.minecraft.client.model.ModelPart;
import net.minecraft.client.render.entity.model.BipedEntityModel;
import net.minecraft.item.BowItem;

public class CompanionModel extends BipedEntityModel<CompanionEntity> {
    public CompanionModel(ModelPart root) {
        super(root);
    }

    @Override
    public void setAngles(CompanionEntity entity, float limbAngle, float limbDistance, float animationProgress,
                          float headYaw, float headPitch) {
        this.riding = entity.isInSittingPose() || entity.hasVehicle();
        boolean drawingBow = entity.isUsingItem() && entity.getMainHandStack().getItem() instanceof BowItem;
        this.rightArmPose = drawingBow ? ArmPose.BOW_AND_ARROW
                : entity.getMainHandStack().isEmpty() ? ArmPose.EMPTY : ArmPose.ITEM;
        this.leftArmPose = entity.getOffHandStack().isEmpty() ? ArmPose.EMPTY : ArmPose.ITEM;
        super.setAngles(entity, limbAngle, limbDistance, animationProgress, headYaw, headPitch);
    }
}
