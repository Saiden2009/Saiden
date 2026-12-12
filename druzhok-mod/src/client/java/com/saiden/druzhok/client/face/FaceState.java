package com.saiden.druzhok.client.face;

import com.saiden.druzhok.entity.CompanionEntity;
import net.minecraft.client.MinecraftClient;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.util.math.MathHelper;
import net.minecraft.util.math.Vec3d;
import org.jetbrains.annotations.Nullable;

import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Живое лицо одного Дружка на клиенте: плавные веки, моргание, зрачки следят за игроком,
 * эмоция приходит вместе с репликой (как «взгляд» в репликах Бори).
 */
public final class FaceState {
    /** Постоянные лица Бори (Face.CALM): размеры глаз и зрачка на холсте 900×420. */
    public static final float EYE_W = 320.5f;
    public static final float EYE_H = 503.5f;
    public static final float GAP = 270.5f;
    public static final float PUPIL_W = 231.0f;
    public static final float PUPIL_H = 248.0f;
    public static final float SLIT_W = 28.0f;
    public static final float SLIT_H = 293.0f;
    public static final float SWEEP = 1.5f;
    public static final float SPREAD = 8.0f;
    public static final float LIFT = -0.95f;
    public static final float AHEAD = -0.83f;
    public static final float THICK = 0.89f;
    public static final float FLARE = 0.64f;
    public static final float FLARE_H = 276.5f;
    public static final float GLINT_FROM = 240.0f;
    public static final float GLINT_SIZE = 22.0f;
    public static final float GLINT_X = -0.45f;
    public static final float GLINT_Y = -0.45f;
    public static final float GLINT_SECOND = 45.0f;
    private static final float BLINK_SECONDS = 0.233f;
    private static final float BLINK_DEPTH = 96.0f;
    private static final double HEAD_PIVOT = 1.501;

    private static final Map<Integer, FaceState> STATES = new ConcurrentHashMap<>();
    private static final Random RANDOM = new Random();

    private final float[] lids = Expression.CALM.lids.clone();
    private float pupilScale = 1.0f;
    private float pupilUp;
    private float slit;
    private final float[] pupilX = new float[2];
    private final float[] pupilY = new float[2];
    private long lastNanos;
    private double blinkStart = -10;
    private double nextBlink = 1 + RANDOM.nextDouble() * 3;
    private Expression spoken = Expression.CALM;
    private double spokenUntil;
    private boolean noBlink;
    private double veinUntil;
    private boolean lookAtYou;

    private FaceState() {
    }

    public static FaceState of(int entityId) {
        return STATES.computeIfAbsent(entityId, id -> new FaceState());
    }

    public static void clear() {
        STATES.clear();
    }

    private static double now() {
        return System.nanoTime() / 1.0e9;
    }

    /** Реплика пришла с сервера: показать её «взгляд» на время реплики. */
    public static void onSpeech(int entityId, String emotion, int durationMs, boolean toYou, List<String> manners) {
        FaceState s = of(entityId);
        double t = now();
        s.spoken = Expression.byName(emotion);
        s.spokenUntil = t + Math.max(1.5, durationMs / 1000.0);
        s.noBlink = manners.contains("не моргает");
        s.lookAtYou = toYou;
        s.veinUntil = manners.contains("вена") ? t + Math.max(1.5, durationMs / 1000.0) : 0;
    }

    public boolean veinVisible() {
        return now() < veinUntil;
    }

    /** Обновить анимацию на этот кадр. Возвращает текущие значения для отрисовки. */
    public void update(CompanionEntity entity, float tickDelta, float headPitch) {
        long nanos = System.nanoTime();
        float dt = lastNanos == 0 ? 0 : Math.min(0.1f, (nanos - lastNanos) / 1.0e9f);
        lastNanos = nanos;
        double t = nanos / 1.0e9;

        boolean asleep = entity.isSleeping();
        Expression target = Expression.CALM;
        if (t < spokenUntil) {
            target = spoken;
        } else if (entity.hurtTime > 0) {
            target = Expression.SCARED;
        } else if (entity.isAttacking()) {
            target = Expression.WARY;
        } else if (entity.getHealth() < entity.getMaxHealth() * 0.3f) {
            target = Expression.SAD;
        } else if (entity.isInSittingPose() && entity.getWorld().isNight()) {
            target = Expression.SQUINT;
        }

        float lidK = 1.0f - (float) Math.exp(-dt / 0.07f);
        for (int i = 0; i < 8; i++) {
            float goal = target.lids[i];
            if (asleep && (i == 0 || i == 4)) goal = 100.0f - target.lids[i + 2];
            lids[i] += (goal - lids[i]) * lidK;
        }
        float sizeK = 1.0f - (float) Math.exp(-dt / 0.06f);
        pupilScale += (target.pupilScale - pupilScale) * sizeK;
        pupilUp += (target.pupilUp - pupilUp) * sizeK;
        slit += (target.slit - slit) * sizeK;

        // моргание: в среднем раз в 3,5 секунды
        if (!asleep && !(noBlink && t < spokenUntil) && t >= nextBlink) {
            blinkStart = t;
            nextBlink = t + Math.max(0.8, -Math.log(1.0 - RANDOM.nextDouble()) * 3.5);
        }

        // куда смотреть: на игрока рядом или вперёд, с лёгким «плаванием»
        Vec3d at = lookTarget(entity, tickDelta);
        float headYaw = MathHelper.lerpAngleDegrees(tickDelta, entity.prevHeadYaw, entity.headYaw);
        double hx = MathHelper.lerp(tickDelta, entity.prevX, entity.getX());
        double hy = MathHelper.lerp(tickDelta, entity.prevY, entity.getY()) + HEAD_PIVOT;
        double hz = MathHelper.lerp(tickDelta, entity.prevZ, entity.getZ());
        float swayX = (float) (Math.sin(t * 0.7 + entity.getId()) * 5.0 + Math.sin(t * 0.23) * 3.0);
        float swayY = (float) (Math.sin(t * 0.5 + entity.getId() * 0.3) * 2.0);
        float pupilK = 1.0f - (float) Math.exp(-dt / 0.05f);
        for (int e = 0; e < 2; e++) {
            float gx = swayX * SWEEP;
            float gy = swayY * SWEEP;
            if (at != null) {
                float[] aim = aim(hx, hy, hz, at, headYaw, headPitch, eyeSideX(e == 0), eyeSideY(e == 0));
                gx = aim[0];
                gy = aim[1];
            }
            gy += pupilUp;
            pupilX[e] += (gx - pupilX[e]) * pupilK;
            pupilY[e] += (gy - pupilY[e]) * pupilK;
        }
    }

    @Nullable
    private Vec3d lookTarget(CompanionEntity entity, float tickDelta) {
        MinecraftClient client = MinecraftClient.getInstance();
        PlayerEntity player = client.player;
        if (player == null || player.getWorld() != entity.getWorld()) return null;
        double distSq = entity.squaredDistanceTo(player);
        boolean wanted = lookAtYou && now() < spokenUntil;
        if (!wanted && distSq > 6 * 6) return null;
        return player.getLerpedPos(tickDelta).add(0, player.getStandingEyeHeight(), 0);
    }

    private static float[] aim(double hx, double hy, double hz, Vec3d at, float headYaw, float headPitch,
                               double sideX, double sideY) {
        double dx = at.x - hx;
        double dy = at.y - hy;
        double dz = at.z - hz;
        double along = Math.sqrt(dx * dx + dz * dz);
        double away = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (away < 1.0E-6) return new float[]{0, 0};
        float yaw = (float) Math.toDegrees(Math.atan2(dz, dx)) - 90.0f;
        float pitch = (float) -Math.toDegrees(Math.atan2(dy, along));
        double a = Math.toRadians(-MathHelper.wrapDegrees(yaw - headYaw));
        double b = Math.toRadians(-MathHelper.wrapDegrees(pitch - headPitch));
        double tx = away * Math.sin(a) * Math.cos(b);
        double ty = away * Math.sin(b);
        double tz = away * Math.cos(a) * Math.cos(b);
        double ex = tx - sideX;
        double ey = ty - sideY;
        float side = (float) Math.toDegrees(Math.atan2(ex, tz));
        float up = (float) Math.toDegrees(Math.atan2(ey, Math.sqrt(ex * ex + tz * tz)));
        return new float[]{side * SWEEP, up * SWEEP};
    }

    private static double scale() {
        return SPREAD / EyeClip.CANVAS_W;
    }

    private static double eyeSideX(boolean left) {
        EyeClip.Rect eye = EyeClip.eye(left, EYE_W, EYE_H, GAP);
        return (eye.midX() - 450.0) * scale() / 16.0;
    }

    private static double eyeSideY(boolean left) {
        EyeClip.Rect eye = EyeClip.eye(left, EYE_W, EYE_H, GAP);
        return -((eye.midY() - 210.0) * scale() - 4.0 - LIFT) / 16.0;
    }

    public float blinkAmount() {
        double p = (now() - blinkStart) / BLINK_SECONDS;
        if (p < 0 || p >= 1) return 0;
        return (float) (BLINK_DEPTH * Math.sin(Math.PI * p));
    }

    public float lidUp(boolean left) {
        return lids[left ? 0 : 4];
    }

    public float lidUpTilt(boolean left) {
        return lids[left ? 1 : 5];
    }

    public float lidDown(boolean left) {
        return lids[left ? 2 : 6];
    }

    public float lidDownTilt(boolean left) {
        return lids[left ? 3 : 7];
    }

    public float pupilX(boolean left) {
        return pupilX[left ? 0 : 1];
    }

    public float pupilY(boolean left) {
        return pupilY[left ? 0 : 1];
    }

    public float pupilW() {
        return (PUPIL_W + (SLIT_W - PUPIL_W) * slit) * pupilScale;
    }

    public float pupilH() {
        return (PUPIL_H + (SLIT_H - PUPIL_H) * slit) * pupilScale;
    }
}
