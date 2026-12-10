# HomeFin

HomeFin adalah kalkulator KPR berbasis klien untuk simulasi pembiayaan rumah dalam Bahasa Indonesia.

## Fitur

- Kalkulator anuitas dan fixed-to-floating
- Jadwal amortisasi bulanan dan ringkasan tahunan
- Grafik pokok, bunga, dan sisa pinjaman dengan Chart.js
- Perbandingan skenario KPR
- Estimasi biaya akuisisi yang dapat dikonfigurasi
- Kalkulator affordability
- Simulasi pelunasan dini dengan strategi tenor atau cicilan
- Riwayat simulasi lokal dengan `localStorage`
- Ekspor laporan PDF melalui jsPDF

## Teknologi

- HTML5 dan CSS3
- JavaScript ES modules
- Vite
- Chart.js
- Lucide Icons
- jsPDF dan jsPDF-AutoTable

## Menjalankan

```bash
npm install
npm run dev
```

Build produksi:

```bash
npm run build
npm run preview
```

## Pengujian

```bash
npm test
```

Test mencakup bunga nol, anuitas normal, fixed-to-floating, pelunasan dini, biaya tambahan, dan affordability.

## Rumus

Untuk bunga tahunan nominal `r`, cicilan bulanan dihitung dengan:

```text
A = P × [r(1+r)^n] / [(1+r)^n - 1]
```

Untuk bunga nol:

```text
A = P / n
```

Periode fixed-to-floating menghitung ulang cicilan menggunakan sisa pokok aktual dan sisa tenor pada awal periode baru.

## Struktur

```text
js/core/       Engine dan utilitas keuangan
js/utils/      Format dan penyimpanan
css/           Tema dan responsivitas
tests/         Pengujian engine
```

## Disclaimer

HomeFin adalah alat simulasi edukatif. Hasil bukan penawaran resmi bank, persetujuan kredit, penilaian pajak resmi, atau jaminan suku bunga. Aturan perpajakan, biaya transaksi, penalti, dan kebijakan kredit bergantung pada pihak terkait.
