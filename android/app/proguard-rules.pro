# Kekalkan kaedah jambatan JavaScript
-keepclassmembers class com.eczane.pos.MainActivity$Jambatan { @android.webkit.JavascriptInterface <methods>; }
-keepattributes JavascriptInterface

# Perpustakaan pencetak Sunmi (AIDL)
-keep class com.sunmi.peripheral.printer.** { *; }
-dontwarn com.sunmi.**

# ML Kit
-dontwarn com.google.mlkit.**
