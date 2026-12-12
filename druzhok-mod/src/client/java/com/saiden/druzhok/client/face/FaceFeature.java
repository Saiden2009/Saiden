package com.saiden.druzhok.client.face;

import com.saiden.druzhok.Druzhok;
import com.saiden.druzhok.client.CompanionModel;
import com.saiden.druzhok.entity.CompanionEntity;
import net.minecraft.client.render.OverlayTexture;
import net.minecraft.client.render.RenderLayer;
import net.minecraft.client.render.VertexConsumer;
import net.minecraft.client.render.VertexConsumerProvider;
import net.minecraft.client.render.entity.feature.FeatureRenderer;
import net.minecraft.client.render.entity.feature.FeatureRendererContext;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.util.Identifier;
import org.jetbrains.annotations.Nullable;

import java.util.List;

/**
 * Живые глаза поверх головы: жёлтые глаза с веками, кошачий зрачок, блики, «вена» злости.
 * Перенесено из FaceLayer мода «Мой Боря» (DoNila, с разрешения автора).
 */
public class FaceFeature extends FeatureRenderer<CompanionEntity, CompanionModel> {
    private static final Identifier EYES = Druzhok.id("textures/entity/eyes.png");
    private static final Identifier VEIN = Druzhok.id("textures/entity/vein.png");
    private static final int LIGHT = 0xF000F0;
    // области текстуры eyes.png (256×256)
    private static final float WHITE_U = 0, WHITE_V = 0, WHITE_W = 176, WHITE_H = 252;
    private static final float PUPIL_U = 176, PUPIL_V = 0, PUPIL_TW = 80, PUPIL_TH = 80;
    private static final float GLINT_U = 176, GLINT_V = 80, GLINT_TW = 40, GLINT_TH = 40;

    public FaceFeature(FeatureRendererContext<CompanionEntity, CompanionModel> context) {
        super(context);
    }

    @Override
    public void render(MatrixStack matrices, VertexConsumerProvider buffers, int light, CompanionEntity entity,
                       float limbAngle, float limbDistance, float tickDelta, float animationProgress,
                       float headYaw, float headPitch) {
        if (entity.isInvisible() || !entity.getSkin().livingFace) return;
        FaceState face = FaceState.of(entity.getId());
        face.update(entity, tickDelta, headPitch);

        double scale = FaceState.SPREAD / EyeClip.CANVAS_W;
        float blink = face.blinkAmount();
        VertexConsumer buffer = buffers.getBuffer(RenderLayer.getEntityCutoutNoCull(EYES));
        matrices.push();
        getContextModel().head.rotate(matrices);
        MatrixStack.Entry spot = matrices.peek();

        for (int e = 0; e < 2; e++) {
            boolean left = e == 0;
            EyeClip.Rect eye = EyeClip.eye(left, FaceState.EYE_W, FaceState.EYE_H, FaceState.GAP);
            float up = Math.min(100.0f, face.lidUp(left) + blink);
            float upTilt = face.lidUpTilt(left);
            float down = face.lidDown(left);
            float downTilt = face.lidDownTilt(left);
            double flare = FaceState.FLARE / scale;
            EyeClip.Rect pupil = EyeClip.pupil(eye, face.pupilX(left), face.pupilY(left), face.pupilW(), face.pupilH(),
                    flare, left);

            List<EyeClip.Point> window = EyeClip.window(eye, up, upTilt, down, downTilt);
            if (window.size() < 3) continue;
            double margin = eye.h() * 0.5 / 100.0;
            List<EyeClip.Point> pupilWindow = forPupil(window,
                    EyeClip.window(eye, up - 0.5f, upTilt, down - 0.5f, downTilt), margin);
            float back = -4.0f - FaceState.AHEAD;
            float z = back - FaceState.THICK;
            fan(spot, buffer, window, eye, WHITE_U, WHITE_V, WHITE_W, WHITE_H, scale, z);

            // «крыло»: глаз чуть заходит на бок головы
            double edge = left ? eye.x() : eye.right();
            List<EyeClip.Point> wing = List.of();
            List<EyeClip.Point> wingPupil = List.of();
            if (flare > 0.0) {
                EyeClip.Rect side = new EyeClip.Rect(left ? edge - flare : edge,
                        eye.midY() - FaceState.FLARE_H / 2.0, flare, FaceState.FLARE_H);
                wing = EyeClip.window(side, eye, up, upTilt, down, downTilt);
                wingPupil = forPupil(wing, EyeClip.window(side, eye, up - 0.5f, upTilt, down - 0.5f, downTilt), margin);
            }
            Step step = wing.size() >= 3
                    ? new Step(edge, eye.midY() - FaceState.FLARE_H / 2.0, eye.midY() + FaceState.FLARE_H / 2.0)
                    : null;
            rim(spot, buffer, window, eye, scale, z, back, Double.NaN, pupil, z - 0.1f, step);
            if (wing.size() >= 3) {
                fan(spot, buffer, wing, eye, WHITE_U, WHITE_V, WHITE_W, WHITE_H, scale, z);
                rim(spot, buffer, wing, eye, scale, z, back, edge, pupil, z - 0.1f, null);
            }
            List<EyeClip.Point> wingSeen = EyeClip.inside(wingPupil, pupil);
            if (wingSeen.size() >= 3) {
                fan(spot, buffer, wingSeen, pupil, PUPIL_U, PUPIL_V, PUPIL_TW, PUPIL_TH, scale, z - 0.1f);
            }
            List<EyeClip.Point> seen = EyeClip.inside(pupilWindow, pupil);
            if (seen.size() < 3) continue;
            fan(spot, buffer, seen, pupil, PUPIL_U, PUPIL_V, PUPIL_TW, PUPIL_TH, scale, z - 0.1f);
            glints(spot, buffer, pupilWindow, wingPupil, pupil, scale, z - 0.15f);
        }
        if (face.veinVisible()) vein(spot, buffers);
        matrices.pop();
    }

    private static List<EyeClip.Point> forPupil(List<EyeClip.Point> strict, List<EyeClip.Point> loose, double margin) {
        if (strict.size() < 3 || loose.size() < 3) return strict;
        double top = Double.MAX_VALUE;
        double bottom = -Double.MAX_VALUE;
        for (EyeClip.Point p : strict) {
            top = Math.min(top, p.y());
            bottom = Math.max(bottom, p.y());
        }
        List<EyeClip.Point> out = EyeClip.below(loose, top - margin);
        out = EyeClip.above(out, bottom + margin);
        return out.size() < 3 ? strict : out;
    }

    private void glints(MatrixStack.Entry spot, VertexConsumer buffer, List<EyeClip.Point> window,
                        List<EyeClip.Point> wing, EyeClip.Rect pupil, double scale, float z) {
        double share = (pupil.w() - FaceState.GLINT_FROM) / 40.0;
        if (share <= 0.0) return;
        double size = pupil.w() * FaceState.GLINT_SIZE / 100.0 * Math.min(1.0, share);
        size = Math.min(size, Math.min(pupil.w(), pupil.h()) * 0.8);
        double[] sizes = {size, size * FaceState.GLINT_SECOND / 100.0};
        for (int i = 0; i < sizes.length; i++) {
            if (sizes[i] <= 0.0) continue;
            double dir = i == 1 ? -1 : 1;
            double cx = pupil.midX() + FaceState.GLINT_X * dir * (pupil.w() - sizes[i]) / 2.0;
            double cy = pupil.midY() + FaceState.GLINT_Y * dir * (pupil.h() - sizes[i]) / 2.0;
            EyeClip.Rect at = new EyeClip.Rect(cx - sizes[i] / 2.0, cy - sizes[i] / 2.0, sizes[i], sizes[i]);
            fan(spot, buffer, EyeClip.inside(window, at), at, GLINT_U, GLINT_V, GLINT_TW, GLINT_TH, scale, z);
            fan(spot, buffer, EyeClip.inside(wing, at), at, GLINT_U, GLINT_V, GLINT_TW, GLINT_TH, scale, z);
        }
    }

    private void vein(MatrixStack.Entry spot, VertexConsumerProvider buffers) {
        VertexConsumer buffer = buffers.getBuffer(RenderLayer.getEntityCutoutNoCull(VEIN));
        float h = 1.6f / 2.0f;
        float z = -0.28875f;
        float x0 = (2.4f - h) / 16.0f;
        float x1 = (2.4f + h) / 16.0f;
        float y0 = (-6.4f - h) / 16.0f;
        float y1 = (-6.4f + h) / 16.0f;
        quadVertex(buffer, spot, x0, y0, z, 0, 0);
        quadVertex(buffer, spot, x0, y1, z, 0, 1);
        quadVertex(buffer, spot, x1, y1, z, 1, 1);
        quadVertex(buffer, spot, x1, y0, z, 1, 0);
    }

    private static void quadVertex(VertexConsumer buffer, MatrixStack.Entry spot, float x, float y, float z, float u, float v) {
        buffer.vertex(spot, x, y, z).color(-1).texture(u, v).overlay(OverlayTexture.DEFAULT_UV).light(LIGHT)
                .normal(spot, 0.0f, 0.0f, -1.0f);
    }

    /** Многоугольник веером из четырёхугольников (последняя вершина повторяется). */
    private void fan(MatrixStack.Entry spot, VertexConsumer buffer, List<EyeClip.Point> poly, EyeClip.Rect from,
                     float u0, float v0, float uw, float vh, double scale, float z) {
        for (int i = 2; i < poly.size(); i++) {
            put(spot, buffer, poly.get(0), poly.get(0), from, u0, v0, uw, vh, scale, z, 0, 0, -1);
            put(spot, buffer, poly.get(i - 1), poly.get(i - 1), from, u0, v0, uw, vh, scale, z, 0, 0, -1);
            put(spot, buffer, poly.get(i), poly.get(i), from, u0, v0, uw, vh, scale, z, 0, 0, -1);
            put(spot, buffer, poly.get(i), poly.get(i), from, u0, v0, uw, vh, scale, z, 0, 0, -1);
        }
    }

    /** Бортик глаза (толщина), там где его касается зрачок — цвета зрачка. */
    private void rim(MatrixStack.Entry spot, VertexConsumer buffer, List<EyeClip.Point> poly, EyeClip.Rect from,
                     double scale, float front, float back, double skipX, EyeClip.Rect pupil, float pupilFront,
                     @Nullable Step step) {
        for (int i = 0; i < poly.size(); i++) {
            EyeClip.Point a = poly.get(i);
            EyeClip.Point b = poly.get((i + 1) % poly.size());
            double dx = b.x() - a.x();
            double dy = b.y() - a.y();
            double length = Math.hypot(dx, dy);
            if (length < 1.0E-6) continue;
            if (!Double.isNaN(skipX) && Math.abs(a.x() - skipX) < 1.0E-6 && Math.abs(b.x() - skipX) < 1.0E-6) continue;
            float nx = (float) (dy / length);
            float ny = (float) (-dx / length);
            if (step != null && Math.abs(a.x() - step.edge) < 1.0E-6 && Math.abs(b.x() - step.edge) < 1.0E-6) {
                stepped(spot, buffer, a, b, step, from, scale, front, back, nx, ny, pupil, pupilFront);
                continue;
            }
            wallWithPupil(spot, buffer, a, b, from, scale, front, back, nx, ny, pupil, pupilFront);
        }
    }

    private void stepped(MatrixStack.Entry spot, VertexConsumer buffer, EyeClip.Point a, EyeClip.Point b, Step step,
                         EyeClip.Rect from, double scale, float front, float back, float nx, float ny,
                         EyeClip.Rect pupil, float pupilFront) {
        double[] band = EyeClip.band(a, b, step.top, step.bottom);
        for (double[] part : new double[][]{{0.0, band[0]}, {band[1], 1.0}}) {
            if (part[1] - part[0] < 1.0E-6) continue;
            EyeClip.Point p0 = EyeClip.along(a, b, part[0]);
            EyeClip.Point p1 = EyeClip.along(a, b, part[1]);
            // у стыка с крылом бортик целиком либо цвета зрачка, либо цвета глаза
            if (EyeClip.wholeOn(p0, p1, pupil)) {
                wall(spot, buffer, p0, p1, pupil, PUPIL_U, PUPIL_V, PUPIL_TW, PUPIL_TH, scale, pupilFront, back, nx, ny);
            } else {
                wall(spot, buffer, p0, p1, from, WHITE_U, WHITE_V, WHITE_W, WHITE_H, scale, front, back, nx, ny);
            }
        }
    }

    private void wallWithPupil(MatrixStack.Entry spot, VertexConsumer buffer, EyeClip.Point a, EyeClip.Point b,
                               EyeClip.Rect from, double scale, float front, float back, float nx, float ny,
                               EyeClip.Rect pupil, float pupilFront) {
        double[] covered = EyeClip.onSegment(a, b, pupil);
        if (covered == null) {
            wall(spot, buffer, a, b, from, WHITE_U, WHITE_V, WHITE_W, WHITE_H, scale, front, back, nx, ny);
            return;
        }
        EyeClip.Point c0 = EyeClip.along(a, b, covered[0]);
        EyeClip.Point c1 = EyeClip.along(a, b, covered[1]);
        if (covered[0] > 1.0E-6) {
            wall(spot, buffer, a, c0, from, WHITE_U, WHITE_V, WHITE_W, WHITE_H, scale, front, back, nx, ny);
        }
        wall(spot, buffer, c0, c1, pupil, PUPIL_U, PUPIL_V, PUPIL_TW, PUPIL_TH, scale, pupilFront, back, nx, ny);
        if (covered[1] < 0.999999) {
            wall(spot, buffer, c1, b, from, WHITE_U, WHITE_V, WHITE_W, WHITE_H, scale, front, back, nx, ny);
        }
    }

    private void wall(MatrixStack.Entry spot, VertexConsumer buffer, EyeClip.Point a, EyeClip.Point b,
                      EyeClip.Rect from, float u0, float v0, float uw, float vh, double scale, float front, float back,
                      float nx, float ny) {
        if (Math.hypot(b.x() - a.x(), b.y() - a.y()) < 1.0E-6) return;
        double inward = 0.04 * Math.min(from.w(), from.h());
        EyeClip.Point aDeep = new EyeClip.Point(a.x() - nx * inward, a.y() - ny * inward);
        EyeClip.Point bDeep = new EyeClip.Point(b.x() - nx * inward, b.y() - ny * inward);
        put(spot, buffer, a, a, from, u0, v0, uw, vh, scale, front, nx, ny, 0);
        put(spot, buffer, b, b, from, u0, v0, uw, vh, scale, front, nx, ny, 0);
        put(spot, buffer, b, bDeep, from, u0, v0, uw, vh, scale, back, nx, ny, 0);
        put(spot, buffer, a, aDeep, from, u0, v0, uw, vh, scale, back, nx, ny, 0);
    }

    private static double bend(double value, double from, double to) {
        if (value < from) return from + (from - value) * 0.05;
        if (value > to) return to - (value - to) * 0.05;
        return value;
    }

    private void put(MatrixStack.Entry spot, VertexConsumer buffer, EyeClip.Point where, EyeClip.Point uvFrom,
                     EyeClip.Rect from, float u0, float v0, float uw, float vh, double scale, float z,
                     float nx, float ny, float nz) {
        float x = (float) ((where.x() - 450.0) * scale);
        float y = (float) ((where.y() - 210.0) * scale) - 4.0f - FaceState.LIFT;
        double ux = bend(uvFrom.x(), from.x(), from.right());
        double uy = bend(uvFrom.y(), from.y(), from.bottom());
        float u = (u0 + (float) ((ux - from.x()) / from.w()) * uw) / 256.0f;
        float v = (v0 + (float) ((uy - from.y()) / from.h()) * vh) / 256.0f;
        buffer.vertex(spot, x / 16.0f, y / 16.0f, z / 16.0f).color(-1).texture(u, v)
                .overlay(OverlayTexture.DEFAULT_UV).light(LIGHT).normal(spot, nx, ny, nz);
    }

    private record Step(double edge, double top, double bottom) {
    }
}
