package com.eczane.pos;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.Presentation;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.Manifest;
import android.hardware.display.DisplayManager;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Display;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.Toast;

import org.json.JSONObject;

/**
 * eczanePOS untuk Sunmi T2 (dan peranti Android dua skrin lain).
 * Skrin utama: sistem POS dalam WebView.
 * Skrin kedua: paparan pelanggan (?paparan=pelanggan) dalam Presentation,
 * menerima keadaan troli terus melalui jambatan JavaScript "EczaneAndroid".
 */
public class MainActivity extends Activity {
    private WebView utama;
    private SkrinPelanggan pelanggan;
    private DisplayManager dm;
    private String mesejAkhir = null;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private SharedPreferences pref;
    private PermissionRequest mintaKamera;
    private static final int KOD_KAMERA = 41;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        pref = getSharedPreferences("eczane", MODE_PRIVATE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        utama = buatWebView(this, false);
        setContentView(utama);
        utama.loadUrl(urlUtama());
        dm = (DisplayManager) getSystemService(Context.DISPLAY_SERVICE);
        dm.registerDisplayListener(dengar, ui);
        tunjukPelanggan();
    }

    private String url() { return pref.getString("url", BuildConfig.URL_LALAI); }

    /** Aplikasi "Cek" membuka mod Item Check (?mod=cek). */
    private String urlUtama() { String u = url(); return BuildConfig.MOD.isEmpty() ? u : u.split("[#?]")[0] + "?mod=" + BuildConfig.MOD; }
    private boolean modCek() { return !BuildConfig.MOD.isEmpty(); }

    private String urlPelanggan() {
        String u = url().split("[#?]")[0];
        return u + "?paparan=pelanggan";
    }

    @SuppressLint({"SetJavaScriptEnabled", "JavascriptInterface"})
    private WebView buatWebView(Context c, boolean paparan) {
        WebView w = new WebView(c);
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " EczanePOS-Android/" + BuildConfig.VERSION_NAME + (paparan ? " Paparan" : ""));
        w.setOverScrollMode(View.OVER_SCROLL_NEVER);
        w.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return bukaLuar(r.getUrl().toString()); }
            @SuppressWarnings("deprecation")
            @Override public boolean shouldOverrideUrlLoading(WebView v, String u) { return bukaLuar(u); }
            @Override public void onPageFinished(WebView v, String u) { if (paparan && mesejAkhir != null) hantarKePelanggan(mesejAkhir); }
        });
        w.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest r) {
                ui.post(() -> {
                    boolean video = false;
                    for (String x : r.getResources()) if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(x)) video = true;
                    if (video && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                        mintaKamera = r;
                        requestPermissions(new String[]{Manifest.permission.CAMERA}, KOD_KAMERA);
                    } else r.grant(r.getResources());
                });
            }
        });
        if (!paparan) w.addJavascriptInterface(new Jambatan(), "EczaneAndroid");
        return w;
    }

    /** RawBT (intent:/rawbt:), WhatsApp, tel: dan pautan luar dibuka oleh aplikasi lain. */
    private boolean bukaLuar(String u) {
        if (u.startsWith("http://") || u.startsWith("https://")) {
            Uri a = Uri.parse(u), asal = Uri.parse(url());
            if (a.getHost() != null && a.getHost().equals(asal.getHost())) return false;
        }
        try {
            Intent i = u.startsWith("intent:") ? Intent.parseUri(u, Intent.URI_INTENT_SCHEME) : new Intent(Intent.ACTION_VIEW, Uri.parse(u));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, u.contains("rawbt") ? "Aplikasi RawBT belum dipasang" : "Tiada aplikasi untuk membuka pautan ini", Toast.LENGTH_LONG).show();
        } catch (Exception e) {
            Toast.makeText(this, "Pautan tidak sah", Toast.LENGTH_SHORT).show();
        }
        return true;
    }

    /** Dipanggil dari JavaScript halaman POS. */
    class Jambatan {
        @JavascriptInterface public void paparan(String json) { mesejAkhir = json; ui.post(() -> hantarKePelanggan(json)); }
        @JavascriptInterface public boolean adaSkrinKedua() { return cariSkrinKedua() != null; }
        @JavascriptInterface public void bukaSkrinPelanggan() { ui.post(MainActivity.this::tunjukPelanggan); }
        @JavascriptInterface public void tetapanAlamat() { ui.post(MainActivity.this::dialogAlamat); }
        @JavascriptInterface public String versi() { return BuildConfig.VERSION_NAME; }
    }

    private void hantarKePelanggan(String json) {
        if (pelanggan == null || pelanggan.web == null) return;
        pelanggan.web.evaluateJavascript("window.terimaPaparan&&window.terimaPaparan(" + JSONObject.quote(json) + ")", null);
    }

    private Display cariSkrinKedua() {
        Display[] d = dm.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION);
        return d.length > 0 ? d[0] : null;
    }

    private void tunjukPelanggan() {
        if (modCek()) return;
        Display d = cariSkrinKedua();
        if (d == null) { if (pelanggan != null) { pelanggan.dismiss(); pelanggan = null; } return; }
        if (pelanggan != null && pelanggan.getDisplay().getDisplayId() == d.getDisplayId()) return;
        if (pelanggan != null) pelanggan.dismiss();
        pelanggan = new SkrinPelanggan(this, d);
        try { pelanggan.show(); } catch (WindowManager.InvalidDisplayException e) { pelanggan = null; }
    }

    private final DisplayManager.DisplayListener dengar = new DisplayManager.DisplayListener() {
        @Override public void onDisplayAdded(int id) { tunjukPelanggan(); }
        @Override public void onDisplayRemoved(int id) { tunjukPelanggan(); }
        @Override public void onDisplayChanged(int id) { }
    };

    class SkrinPelanggan extends Presentation {
        WebView web;
        SkrinPelanggan(Context c, Display d) { super(c, d); }
        @Override protected void onCreate(Bundle b) {
            super.onCreate(b);
            web = buatWebView(getContext(), true);
            setContentView(web);
            web.loadUrl(urlPelanggan());
        }
        @Override protected void onStop() { if (web != null) { web.destroy(); web = null; } super.onStop(); }
    }

    private void dialogAlamat() {
        EditText e = new EditText(this);
        e.setText(url());
        new AlertDialog.Builder(this).setTitle("Alamat sistem eczanePOS").setView(e)
            .setPositiveButton("Simpan", (x, y) -> {
                String u = e.getText().toString().trim();
                if (!u.startsWith("https://")) { Toast.makeText(this, "Alamat mesti bermula dengan https://", Toast.LENGTH_LONG).show(); return; }
                pref.edit().putString("url", u).apply();
                utama.loadUrl(urlUtama());
                if (pelanggan != null && pelanggan.web != null) pelanggan.web.loadUrl(urlPelanggan());
            })
            .setNeutralButton("Lalai", (x, y) -> { pref.edit().remove("url").apply(); utama.loadUrl(urlUtama()); })
            .setNegativeButton("Batal", null).show();
    }

    @Override public void onRequestPermissionsResult(int kod, String[] izin, int[] hasil) {
        if (kod != KOD_KAMERA || mintaKamera == null) return;
        if (hasil.length > 0 && hasil[0] == PackageManager.PERMISSION_GRANTED) mintaKamera.grant(mintaKamera.getResources());
        else { mintaKamera.deny(); Toast.makeText(this, "Kebenaran kamera ditolak. Benarkan di Tetapan > Aplikasi > eczanePOS.", Toast.LENGTH_LONG).show(); }
        mintaKamera = null;
    }

    @Override public void onBackPressed() { if (utama.canGoBack()) utama.goBack(); }
    @Override protected void onResume() { super.onResume(); tunjukPelanggan(); }
    @Override protected void onDestroy() {
        dm.unregisterDisplayListener(dengar);
        if (pelanggan != null) pelanggan.dismiss();
        utama.destroy();
        super.onDestroy();
    }
}
