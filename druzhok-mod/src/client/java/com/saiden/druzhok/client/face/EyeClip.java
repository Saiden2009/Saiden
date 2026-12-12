package com.saiden.druzhok.client.face;

import java.util.ArrayList;
import java.util.List;

/**
 * Геометрия глаз на «холсте» 900×420: прямоугольник глаза, обрезанный линиями век, и зрачок внутри.
 * Перенесено из мода «Мой Боря» (DoNila, с разрешения автора).
 */
public final class EyeClip {
    public static final double CANVAS_W = 900.0;
    public static final double CANVAS_H = 420.0;

    private EyeClip() {
    }

    public record Rect(double x, double y, double w, double h) {
        public double right() {
            return x + w;
        }

        public double bottom() {
            return y + h;
        }

        public double midX() {
            return x + w / 2.0;
        }

        public double midY() {
            return y + h / 2.0;
        }
    }

    public record Point(double x, double y) {
    }

    public static Rect eye(boolean left, double eyeW, double eyeH, double gap) {
        double x = left ? CANVAS_W / 2 - gap / 2.0 - eyeW : CANVAS_W / 2 + gap / 2.0;
        return new Rect(x, CANVAS_H / 2 - eyeH / 2.0, eyeW, eyeH);
    }

    public static List<Point> window(Rect eye, double upShare, double upTilt, double downShare, double downTilt) {
        return window(eye, eye, upShare, upTilt, downShare, downTilt);
    }

    /** Видимая часть фигуры shape между верхним и нижним веком (веки считаются от lidsFrom). */
    public static List<Point> window(Rect shape, Rect lidsFrom, double upShare, double upTilt, double downShare, double downTilt) {
        List<Point> poly = new ArrayList<>(6);
        poly.add(new Point(shape.x(), shape.y()));
        poly.add(new Point(shape.right(), shape.y()));
        poly.add(new Point(shape.right(), shape.bottom()));
        poly.add(new Point(shape.x(), shape.bottom()));
        poly = cut(poly, lid(lidsFrom, upShare, upTilt, true));
        if (poly.size() < 3) return List.of();
        poly = cut(poly, lid(lidsFrom, 100.0 - downShare, downTilt, false));
        return poly.size() < 3 ? List.of() : poly;
    }

    public static List<Point> inside(List<Point> window, Rect r) {
        if (window.size() < 3) return List.of();
        List<Point> poly = window;
        poly = cut(poly, new double[]{1.0, 0.0, -r.x()});
        poly = cut(poly, new double[]{-1.0, 0.0, r.right()});
        poly = cut(poly, new double[]{0.0, 1.0, -r.y()});
        poly = cut(poly, new double[]{0.0, -1.0, r.bottom()});
        return poly.size() < 3 ? List.of() : poly;
    }

    public static List<Point> above(List<Point> poly, double y) {
        if (poly.size() < 3) return List.of();
        List<Point> out = cut(poly, new double[]{0.0, -1.0, y});
        return out.size() < 3 ? List.of() : out;
    }

    public static List<Point> below(List<Point> poly, double y) {
        if (poly.size() < 3) return List.of();
        List<Point> out = cut(poly, new double[]{0.0, 1.0, -y});
        return out.size() < 3 ? List.of() : out;
    }

    /** Зрачок: смещение px вбок, py вверх; outward — насколько можно заехать наружу (в «крыло»). */
    public static Rect pupil(Rect eye, double px, double py, double pw, double ph, double outward, boolean left) {
        double limit = (eye.w() - pw) / 2.0;
        double toLeft = left ? limit + Math.max(0.0, outward) : limit;
        double toRight = left ? limit : limit + Math.max(0.0, outward);
        double sx = Math.max(-toLeft, Math.min(toRight, px));
        double sy = Math.max(-eye.h(), Math.min(eye.h(), -py));
        return new Rect(eye.midX() + sx - pw / 2.0, eye.midY() + sy - ph / 2.0, pw, ph);
    }

    /** Какая доля отрезка ab лежит внутри прямоугольника: [от, до] или null. */
    public static double[] onSegment(Point a, Point b, Rect r) {
        double dx = b.x() - a.x();
        double dy = b.y() - a.y();
        double[] p = {-dx, dx, -dy, dy};
        double[] q = {a.x() - r.x(), r.right() - a.x(), a.y() - r.y(), r.bottom() - a.y()};
        double from = 0.0;
        double to = 1.0;
        for (int i = 0; i < 4; i++) {
            if (Math.abs(p[i]) < 1.0E-9) {
                if (q[i] < 0.0) return null;
                continue;
            }
            double t = q[i] / p[i];
            if (p[i] < 0.0) {
                if (t > to) return null;
                if (t > from) from = t;
            } else {
                if (t < from) return null;
                if (t < to) to = t;
            }
        }
        return to - from > 1.0E-6 ? new double[]{from, to} : null;
    }

    public static double[] band(Point a, Point b, double top, double bottom) {
        double dy = b.y() - a.y();
        if (Math.abs(dy) < 1.0E-6) {
            return a.y() > top && a.y() < bottom ? new double[]{0.0, 1.0} : new double[]{0.0, 0.0};
        }
        double t1 = (top - a.y()) / dy;
        double t2 = (bottom - a.y()) / dy;
        return new double[]{Math.max(0.0, Math.min(t1, t2)), Math.min(1.0, Math.max(t1, t2))};
    }

    public static boolean wholeOn(Point a, Point b, Rect r) {
        double[] k = onSegment(a, b, r);
        return k != null && k[0] <= 1.0E-6 && k[1] >= 0.999999;
    }

    public static Point along(Point a, Point b, double share) {
        return new Point(a.x() + (b.x() - a.x()) * share, a.y() + (b.y() - a.y()) * share);
    }

    private static double[] lid(Rect eye, double share, double tiltDeg, boolean keepBelow) {
        double mid = eye.y() + eye.h() * share / 100.0;
        double skew = Math.tan(Math.toRadians(tiltDeg)) * eye.w() / 2.0;
        double left = mid - skew;
        double right = mid + skew;
        double slope = (right - left) / eye.w();
        double[] plane = {-slope, 1.0, slope * eye.x() - left};
        if (!keepBelow) {
            plane[0] = -plane[0];
            plane[1] = -plane[1];
            plane[2] = -plane[2];
        }
        return plane;
    }

    private static List<Point> cut(List<Point> poly, double[] plane) {
        List<Point> out = new ArrayList<>(poly.size() + 2);
        for (int i = 0; i < poly.size(); i++) {
            Point a = poly.get(i);
            Point b = poly.get((i + 1) % poly.size());
            double da = plane[0] * a.x() + plane[1] * a.y() + plane[2];
            double db = plane[0] * b.x() + plane[1] * b.y() + plane[2];
            if (da >= 0.0) out.add(a);
            if ((da >= 0.0) != (db >= 0.0)) {
                double t = da / (da - db);
                out.add(new Point(a.x() + (b.x() - a.x()) * t, a.y() + (b.y() - a.y()) * t));
            }
        }
        return out;
    }
}
