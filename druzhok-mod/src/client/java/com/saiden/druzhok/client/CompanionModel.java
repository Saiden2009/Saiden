package com.saiden.druzhok.client;

import com.saiden.druzhok.entity.CompanionEntity;
import net.minecraft.client.model.ModelPart;
import net.minecraft.client.render.entity.model.PlayerEntityModel;
import net.minecraft.item.BowItem;
import net.minecraft.item.CrossbowItem;
import net.minecraft.item.ItemStack;
import net.minecraft.item.ShieldItem;
import net.minecraft.util.Hand;

/** Модель игрока с тонкими руками — как у Бори; слои шерсти (уши, хвост) лежат на внешнем слое скина. */
public class CompanionModel extends PlayerEntityModel<CompanionEntity> {
    public CompanionModel(ModelPart root) {
        super(root, true);
    }

    @Override
    public void setAngles(CompanionEntity entity, float limbAngle, float limbDistance, float animationProgress,
                          float headYaw, float headPitch) {
        this.riding = entity.isInSittingPose() || entity.hasVehicle();
        ItemStack main = entity.getMainHandStack();
        ItemStack off = entity.getOffHandStack();
        boolean using = entity.isUsingItem();
        boolean usingMain = using && entity.getActiveHand() == Hand.MAIN_HAND;
        boolean usingOff = using && entity.getActiveHand() == Hand.OFF_HAND;

        if (usingMain && main.getItem() instanceof BowItem) {
            this.rightArmPose = ArmPose.BOW_AND_ARROW;
        } else if (usingMain && main.getItem() instanceof CrossbowItem) {
            this.rightArmPose = ArmPose.CROSSBOW_CHARGE;
        } else if (main.getItem() instanceof CrossbowItem && CrossbowItem.isCharged(main)) {
            this.rightArmPose = ArmPose.CROSSBOW_HOLD;
        } else {
            this.rightArmPose = main.isEmpty() ? ArmPose.EMPTY : ArmPose.ITEM;
        }

        if (usingOff && off.getItem() instanceof ShieldItem) {
            this.leftArmPose = ArmPose.BLOCK;
        } else {
            this.leftArmPose = off.isEmpty() ? ArmPose.EMPTY : ArmPose.ITEM;
        }
        super.setAngles(entity, limbAngle, limbDistance, animationProgress, headYaw, headPitch);
    }
}
