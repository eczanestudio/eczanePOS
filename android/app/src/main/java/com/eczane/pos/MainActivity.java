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
import android.content.ContentValues;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.webkit.ValueCallback;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.Toast;
import android.util.Base64;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import com.sunmi.peripheral.printer.InnerPrinterCallback;
import com.sunmi.peripheral.printer.InnerPrinterManager;
import com.sunmi.peripheral.printer.SunmiPrinterService;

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
    /** Pencetak dalaman Sunmi (T2 dan lain-lain); null jika peranti bukan Sunmi */
    private volatile SunmiPrinterService sunmi;
    private final InnerPrinterCallback sunmiCb = new InnerPrinterCallback() {
        @Override protected void onConnected(SunmiPrinterService s) { sunmi = s; }
        @Override protected void onDisconnected() { sunmi = null; }
    };
    private SharedPreferences pref;
    private PermissionRequest mintaKamera;
    private static final int KOD_KAMERA = 41, KOD_FAIL = 42, KOD_SIMPAN = 43;
    private ValueCallback<Uri[]> pilihFail;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        pref = getSharedPreferences("eczane", MODE_PRIVATE);
        try { InnerPrinterManager.getInstance().bindService(this, sunmiCb); } catch (Throwable e) { sunmi = null; }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        utama = buatWebView(this, false);
        setContentView(utama);
        utama.loadUrl(urlUtama());
        dm = (DisplayManager) getSystemService(Context.DISPLAY_SERVICE);
        dm.registerDisplayListener(dengar, ui);
        // Skrin pelanggan dimuat selepas halaman utama siap, supaya dua WebView tidak memuat serentak (Sunmi T2 perlahan)
        ui.postDelayed(() -> { utamaSiap = true; tunjukPelanggan(); }, 15000);
        if (!modCek()) ui.postDelayed(this::semakWebView, 8000);
    }
    private boolean utamaSiap = false;

    /** WebView lama pada Android 7 sangat perlahan: cadang kemas kini sekali sahaja. */
    private void semakWebView() {
        if (pref.getBoolean("wvDitanya", false)) return;
        int v = 0;
        try { java.util.regex.Matcher m = java.util.regex.Pattern.compile("Chrome/(\\d+)").matcher(WebSettings.getDefaultUserAgent(this)); if (m.find()) v = Integer.parseInt(m.group(1)); } catch (Exception e) { return; }
        if (v == 0 || v >= 100) return;
        pref.edit().putBoolean("wvDitanya", true).apply();
        new AlertDialog.Builder(this).setTitle("Android System WebView lama (versi " + v + ")")
            .setMessage("eczanePOS berjalan di dalam WebView. Versi lama menyebabkan aplikasi perlahan atau tersekat. Kemas kini Android System WebView di Play Store.")
            .setPositiveButton("Buka Play Store", (x, y) -> {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.webview"))); }
                catch (ActivityNotFoundException e) { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=com.google.android.webview"))); }
            }).setNegativeButton("Nanti", null).show();
    }

    private String url() { return pref.getString("url", BuildConfig.URL_LALAI); }

    /** Aplikasi "Cek" membuka mod Item Check (?mod=cek). */
    private String urlUtama() { String u = url(); return BuildConfig.MOD.isEmpty() ? u : u.split("[#?]")[0] + "?mod=" + BuildConfig.MOD; }
    private boolean modCek() { return !BuildConfig.MOD.isEmpty(); }

    private String urlPelanggan() {
        // Halaman ringan (21 KB) dan bukan keseluruhan aplikasi, supaya WebView kedua tidak membebankan Sunmi T2
        String u = url().split("[#?]")[0];
        if (u.endsWith("index.html")) u = u.substring(0, u.length() - "index.html".length());
        if (!u.endsWith("/")) u = u.substring(0, u.lastIndexOf('/') + 1);
        return u + "paparan.html";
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
        w.setLayerType(View.LAYER_TYPE_HARDWARE, null);
        if (paparan) { s.setCacheMode(WebSettings.LOAD_DEFAULT); w.setVerticalScrollBarEnabled(false); }
        w.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return bukaLuar(r.getUrl().toString()); }
            @SuppressWarnings("deprecation")
            @Override public boolean shouldOverrideUrlLoading(WebView v, String u) { return bukaLuar(u); }
            @Override public void onPageFinished(WebView v, String u) { if (paparan && mesejAkhir != null) hantarKePelanggan(mesejAkhir); if (!paparan && !utamaSiap) ui.postDelayed(() -> { if (!utamaSiap) { utamaSiap = true; tunjukPelanggan(); } }, 2500); }
        });
        w.setWebChromeClient(new WebChromeClient() {
            /** Input type=file (contoh: pulihkan backup) membuka pemilih fail Android. */
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (pilihFail != null) pilihFail.onReceiveValue(null);
                pilihFail = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                try { startActivityForResult(Intent.createChooser(i, "Pilih fail"), KOD_FAIL); }
                catch (ActivityNotFoundException e) { pilihFail = null; Toast.makeText(MainActivity.this, "Tiada aplikasi pengurus fail", Toast.LENGTH_LONG).show(); return false; }
                return true;
            }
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
        /** Simpan fail teks (backup JSON, CSV) ke folder Download peranti. */
        @JavascriptInterface public boolean simpanFail(String nama, String isi, String jenis) { return tulisDownload(nama, isi, jenis); }
        /** OCR dalam peranti (ML Kit). Hasil dihantar ke window.__ocr(id, teks|null). Gambar tidak disimpan. */
        @JavascriptInterface public boolean adaOcr() { return true; }
        @JavascriptInterface public void ocr(String id, String b64) {
            try { byte[] d = Base64.decode(b64, Base64.DEFAULT); Bitmap bm = BitmapFactory.decodeByteArray(d, 0, d.length); if (bm == null) { balasOcr(id, null); return; }
                TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS).process(InputImage.fromBitmap(bm, 0))
                    .addOnSuccessListener(t -> balasOcr(id, t.getText())).addOnFailureListener(e -> balasOcr(id, null));
            } catch (Throwable e) { balasOcr(id, null); } }
        /** Ada pencetak dalaman Sunmi? */
        @JavascriptInterface public boolean adaSunmi() { return sunmi != null; }
        /** Hantar data ESC/POS (base64) terus ke pencetak dalaman Sunmi, kemudian potong kertas jika diminta. */
        @JavascriptInterface public boolean cetakSunmi(String b64, boolean potong) {
            SunmiPrinterService s = sunmi; if (s == null) return false;
            try { s.sendRAWData(Base64.decode(b64, Base64.DEFAULT), null); if (potong) s.cutPaper(null); return true; }
            catch (Throwable e) { return false; } }
        /** Buka laci tunai yang disambung ke pencetak Sunmi. */
        @JavascriptInterface public boolean laciSunmi() {
            SunmiPrinterService s = sunmi; if (s == null) return false;
            try { s.openDrawer(null); return true; } catch (Throwable e) { return false; } }
        /** Cetak halaman semasa melalui perkhidmatan cetak Android (A4, atau simpan sebagai PDF). */
        @JavascriptInterface public void cetak(String tajuk) { ui.post(() -> {
            try {
                PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                String t = tajuk == null || tajuk.isEmpty() ? "eczanePOS" : tajuk;
                pm.print(t, utama.createPrintDocumentAdapter(t), new PrintAttributes.Builder().setMediaSize(PrintAttributes.MediaSize.ISO_A4).build());
            } catch (Exception e) { Toast.makeText(MainActivity.this, "Gagal membuka cetakan", Toast.LENGTH_SHORT).show(); }
        }); }
    }

    private void balasOcr(String id, String teks) { ui.post(() -> { if (utama != null) utama.evaluateJavascript("window.__ocr&&window.__ocr(" + JSONObject.quote(id) + "," + (teks == null ? "null" : JSONObject.quote(teks)) + ")", null); }); }

    private void hantarKePelanggan(String json) {
        if (pelanggan == null || pelanggan.web == null) return;
        pelanggan.web.evaluateJavascript("window.terimaPaparan&&window.terimaPaparan(" + JSONObject.quote(json) + ")", null);
    }

    private Display cariSkrinKedua() {
        Display[] d = dm.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION);
        return d.length > 0 ? d[0] : null;
    }

    private void tunjukPelanggan() {
        if (modCek() || !utamaSiap) return;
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

    private boolean tulisDownload(String nama, String isi, String jenis) {
        String n = nama.replaceAll("[\\/:*?\"<>|]", "_");
        byte[] b = isi.getBytes(StandardCharsets.UTF_8);
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                ContentValues cv = new ContentValues();
                cv.put(MediaStore.MediaColumns.DISPLAY_NAME, n);
                cv.put(MediaStore.MediaColumns.MIME_TYPE, jenis == null || jenis.isEmpty() ? "application/octet-stream" : jenis);
                cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                if (u == null) return false;
                try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(b); }
            } else {
                if (checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
                    ui.post(() -> requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, KOD_SIMPAN));
                    ui.post(() -> Toast.makeText(this, "Benarkan akses storan, kemudian tekan butang sekali lagi.", Toast.LENGTH_LONG).show());
                    return false;
                }
                File d = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
                if (!d.exists()) d.mkdirs();
                try (FileOutputStream o = new FileOutputStream(new File(d, n))) { o.write(b); }
            }
            return true;
        } catch (Exception e) { return false; }
    }

    @Override protected void onActivityResult(int kod, int hasil, Intent data) {
        if (kod == KOD_FAIL && pilihFail != null) {
            Uri u = hasil == RESULT_OK && data != null ? data.getData() : null;
            pilihFail.onReceiveValue(u == null ? null : new Uri[]{u});
            pilihFail = null;
            return;
        }
        super.onActivityResult(kod, hasil, data);
    }

    @Override public void onRequestPermissionsResult(int kod, String[] izin, int[] hasil) {
        if (kod != KOD_KAMERA || mintaKamera == null) return;
        if (hasil.length > 0 && hasil[0] == PackageManager.PERMISSION_GRANTED) mintaKamera.grant(mintaKamera.getResources());
        else { mintaKamera.deny(); Toast.makeText(this, "Kebenaran kamera ditolak. Benarkan di Tetapan > Aplikasi > eczanePOS.", Toast.LENGTH_LONG).show(); }
        mintaKamera = null;
    }

    @Override public void onBackPressed() { if (utama.canGoBack()) utama.goBack(); }
    @Override protected void onResume() { super.onResume(); utama.onResume(); tunjukPelanggan(); }
    /** Jeda WebView bila aplikasi di latar belakang supaya CPU dan memori dibebaskan. */
    @Override protected void onPause() { utama.onPause(); super.onPause(); }
    @Override public void onTrimMemory(int tahap) {
        super.onTrimMemory(tahap);
        if (tahap >= TRIM_MEMORY_RUNNING_LOW) { utama.freeMemory(); if (pelanggan != null && pelanggan.web != null) pelanggan.web.freeMemory(); }
    }
    @Override protected void onDestroy() {
        try { InnerPrinterManager.getInstance().unBindService(this, sunmiCb); } catch (Throwable e) { }
        dm.unregisterDisplayListener(dengar);
        if (pelanggan != null) pelanggan.dismiss();
        utama.destroy();
        super.onDestroy();
    }
}
