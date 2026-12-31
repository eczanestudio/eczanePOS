package com.eczane.pos;

import android.graphics.Bitmap;

/** Tiada OCR dalam aplikasi ini (hanya Cek Harga). */
final class Ocr {
    static final boolean ADA = false;
    interface Hasil { void terima(String teks); }
    static void baca(Bitmap bm, Hasil h) { h.terima(null); }
}
