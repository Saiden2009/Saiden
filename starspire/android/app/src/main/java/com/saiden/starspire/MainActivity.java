package com.saiden.starspire;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.view.DisplayCutout;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

/**
 * Звёздный шпиль: игра целиком живёт в assets/index.html, активность — тонкая оболочка WebView.
 * Мост StarspireNative даёт вибрацию, резервную копию сохранения и буфер обмена.
 */
public class MainActivity extends Activity {

    private static final String START_URL = "file:///android_asset/index.html";
    private static final String PREFS = "starspire";
    private static final String KEY_SAVE = "save";

    private WebView web;
    private SharedPreferences prefs;
    private OnBackInvokedCallback backCallback;
    private final int[] insets = new int[4];
    private boolean pageReady = false;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        setupWindow();

        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#16302E"));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setHapticFeedbackEnabled(false);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setDisplayZoomControls(false);
        s.setAllowContentAccess(false);
        s.setAllowFileAccess(false); // file:///android_asset/ остаётся доступен

        web.addJavascriptInterface(new Bridge(), "StarspireNative");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // никаких переходов за пределы игры
                return !request.getUrl().toString().startsWith("file:///android_asset/");
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                pageReady = true;
                pushInsets();
            }
        });
        web.setOnApplyWindowInsetsListener((v, wi) -> {
            readInsets(wi);
            pushInsets();
            return wi;
        });

        setContentView(web);
        web.loadUrl(START_URL);

        if (Build.VERSION.SDK_INT >= 33) {
            backCallback = this::handleBack;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, backCallback);
        }
    }

    @SuppressWarnings("deprecation")
    private void setupWindow() {
        Window w = getWindow();
        w.setStatusBarColor(Color.TRANSPARENT);
        w.setNavigationBarColor(Color.TRANSPARENT);
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
        } else {
            w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = w.getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            w.setAttributes(lp);
        }
    }

    @SuppressWarnings("deprecation")
    private void readInsets(WindowInsets wi) {
        int t, r, b, l;
        if (Build.VERSION.SDK_INT >= 30) {
            android.graphics.Insets i = wi.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            t = i.top;
            r = i.right;
            b = i.bottom;
            l = i.left;
        } else {
            t = wi.getSystemWindowInsetTop();
            r = wi.getSystemWindowInsetRight();
            b = wi.getSystemWindowInsetBottom();
            l = wi.getSystemWindowInsetLeft();
            if (Build.VERSION.SDK_INT >= 28) {
                DisplayCutout c = wi.getDisplayCutout();
                if (c != null) {
                    t = Math.max(t, c.getSafeInsetTop());
                    r = Math.max(r, c.getSafeInsetRight());
                    b = Math.max(b, c.getSafeInsetBottom());
                    l = Math.max(l, c.getSafeInsetLeft());
                }
            }
        }
        float d = getResources().getDisplayMetrics().density;
        insets[0] = Math.round(t / d);
        insets[1] = Math.round(r / d);
        insets[2] = Math.round(b / d);
        insets[3] = Math.round(l / d);
    }

    private void pushInsets() {
        if (!pageReady || web == null) return;
        web.evaluateJavascript("window.SSN&&SSN.setInsets&&SSN.setInsets("
                + insets[0] + "," + insets[1] + "," + insets[2] + "," + insets[3] + ")", null);
    }

    private void js(String code) {
        if (pageReady && web != null) web.evaluateJavascript(code, null);
    }

    private void handleBack() {
        if (!pageReady || web == null) {
            moveTaskToBack(true);
            return;
        }
        web.evaluateJavascript("(window.SSN&&SSN.handleBack)?SSN.handleBack():false", value -> {
            if (!"true".equals(value)) moveTaskToBack(true);
        });
    }

    // Вызывается только на Android 12 и ниже: на 13+ при enableOnBackInvokedCallback
    // «Назад» (и жест, и кнопка) приходит в OnBackInvokedCallback из onCreate.
    @SuppressLint("GestureBackNavigation")
    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        handleBack();
    }

    @Override
    protected void onPause() {
        js("window.SSN&&SSN.pause&&SSN.pause()");
        if (web != null) {
            web.onPause();
            web.pauseTimers();
        }
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) {
            web.resumeTimers();
            web.onResume();
        }
        js("window.SSN&&SSN.resume&&SSN.resume()");
    }

    @Override
    protected void onDestroy() {
        if (Build.VERSION.SDK_INT >= 33 && backCallback != null) {
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(backCallback);
        }
        if (web != null) {
            web.removeJavascriptInterface("StarspireNative");
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    /** Методы, доступные из JavaScript как window.StarspireNative. */
    private class Bridge {
        @JavascriptInterface
        public void vibrate(int ms) {
            Vibrator v = vibrator();
            if (v == null || !v.hasVibrator()) return;
            int dur = Math.max(1, Math.min(ms, 400));
            if (Build.VERSION.SDK_INT >= 26) {
                v.vibrate(VibrationEffect.createOneShot(dur, VibrationEffect.DEFAULT_AMPLITUDE));
            } else {
                vibrateLegacy(v, dur);
            }
        }

        @SuppressWarnings("deprecation")
        private void vibrateLegacy(Vibrator v, int dur) {
            v.vibrate(dur);
        }

        @SuppressWarnings("deprecation")
        private Vibrator vibrator() {
            if (Build.VERSION.SDK_INT >= 31) {
                VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                return vm != null ? vm.getDefaultVibrator() : null;
            }
            return (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
        }

        @JavascriptInterface
        public void saveBackup(String data) {
            if (data == null || data.length() > 2_000_000) return;
            prefs.edit().putString(KEY_SAVE, data).apply();
        }

        @JavascriptInterface
        public String loadBackup() {
            return prefs.getString(KEY_SAVE, "");
        }

        @JavascriptInterface
        public void copy(String text) {
            if (text == null) return;
            runOnUiThread(() -> {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("Starspire", text));
            });
        }
    }
}
