package com.eczane.pos;

import android.graphics.Bitmap;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

/** OCR melalui ML Kit Google Play Services (model dimuat turun sekali oleh Play Services). */
final class Ocr {
    static final boolean ADA = true;
    interface Hasil { void terima(String teks); }
    static void baca(Bitmap bm, Hasil h) {
        TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS).process(InputImage.fromBitmap(bm, 0))
            .addOnSuccessListener(t -> h.terima(t.getText())).addOnFailureListener(e -> h.terima(null));
    }
}
