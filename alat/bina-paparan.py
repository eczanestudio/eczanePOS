#!/usr/bin/env python3
"""Bina paparan.html (skrin pelanggan ringan) daripada index.html.
Jalankan selepas mengubah skrin pelanggan dalam index.html:  python3 alat/bina-paparan.py
Hanya CSS asas, CSS skrin pelanggan dan fungsi mulaPaparan disalin, supaya WebView kedua
pada Sunmi T2 tidak perlu memuat keseluruhan aplikasi (1.7 MB)."""
import re, pathlib
akar = pathlib.Path(__file__).resolve().parent.parent
s = (akar / 'index.html').read_text(encoding='utf-8')
L = s.split('\n')
def cari(pola, mula=0):
    for i in range(mula, len(L)):
        if re.search(pola, L[i]): return i
    raise SystemExit('Tidak dijumpai: ' + pola)
# CSS asas: dari :root hingga [hidden]
a = cari(r'^:root\{'); b = cari(r'^\[hidden\]', a)
css_asas = '\n'.join(L[a:b + 1])
# CSS skrin pelanggan: dari komen "Skrin pelanggan" hingga komen blok seterusnya
c = cari(r'^/\* Skrin pelanggan \*/'); d = cari(r'^/\* Cek Item \*/', c + 1)
css_pp = '\n'.join(L[c:d])
def baris(pola):
    return L[cari(pola)]
def fungsi(pola):
    i = cari(pola); j = i
    while not L[j].startswith('}'): j += 1
    return '\n'.join(L[i:j + 1])
js = '\n'.join([
    "'use strict';",
    baris(r'^class Raw '), baris(r'^const esc = '), L[cari(r'^const esc = ') + 1], baris(r'^const h = '),
    baris(r'^const PROMO0 = '), baris(r'^const promoSkrin = '), baris(r'^const SKRINP = '),
    "const PERANTI = { get: () => { try { return JSON.parse(localStorage.getItem('ecz-peranti') || '{}'); } catch { return {}; } } };",
    "const DB = { siaran: { close() {}, postMessage() {} } };",
    fungsi(r'^function mulaPaparan\('),
    "mulaPaparan();",
])
out = f'''<!DOCTYPE html>
<!-- Dijana oleh alat/bina-paparan.py daripada index.html. Jangan ubah fail ini terus. -->
<html lang="ms">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>eczanePOS · Skrin pelanggan</title>
<style>
{css_asas}
{css_pp}
</style>
</head>
<body class="paparan">
<div id="root"></div>
<script>
{js}
</script>
</body>
</html>
'''
(akar / 'paparan.html').write_text(out, encoding='utf-8')
print('paparan.html', len(out.encode()), 'bait')
