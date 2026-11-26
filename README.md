# Tangkap Gizi!

Tangkap Gizi! adalah permainan edukasi gizi dari GiziLens. Gerakkan keranjang Lensy untuk menangkap makanan seperti wortel, telur, dan ikan. Setiap tangkapan menampilkan fakta singkat tentang makanan tersebut. Hindari benda dengan lingkaran merah putus-putus, seperti donat dan minuman manis.

## Menjalankan permainan

Buka `index.html` di browser, lalu pilih **Mulai main**. Game ini menggunakan HTML, CSS, dan JavaScript biasa, jadi kamu bisa langsung bermain tanpa memasang dependensi atau menjalankan proses build.

## Kontrol

| Perangkat | Cara menggerakkan Lensy |
| --- | --- |
| Layar sentuh | Geser jari ke kiri atau kanan di area permainan. |
| Mouse | Gerakkan kursor ke posisi makanan yang ingin ditangkap. |
| Keyboard | Tekan `←` dan `→`, atau `A` dan `D`. |

Saat kamu berpindah tab atau jendela, permainan otomatis masuk ke mode jeda. Pilih **Lanjut** untuk kembali bermain.

## Skor dan nyawa

Satu ronde berlangsung hingga 45 detik. Kamu memulai ronde dengan tiga nyawa dan permainan berakhir lebih awal jika nyawamu habis.

- Makanan sehat pertama bernilai 10 poin. Jika kamu terus menangkap makanan sehat, nilai per tangkapan naik menjadi 20 poin mulai tangkapan ke-5, 30 poin mulai tangkapan ke-10, dan 40 poin mulai tangkapan ke-15.
- Melewatkan makanan sehat memutus combo. Skor dan nyawamu tetap.
- Menangkap benda berlingkaran merah memutus combo dan mengurangi satu nyawa serta 20 poin. Skor terendah adalah nol.

Di akhir ronde, kamu bisa melihat skor, combo terpanjang, dan jumlah tangkapan. Browser menyimpan skor terbaik di `localStorage`.

## Mengubah permainan

- [script.js](script.js) memuat aturan dan logika permainan. Edit `HEALTHY_FOODS` atau `JUNK_FOODS` untuk mengubah daftar makanan dan fakta yang muncul. Atur durasi ronde di `ROUND_SECONDS` dan jumlah nyawa awal di `MAX_LIVES`.
- [index.html](index.html) memuat teks tombol, petunjuk, dan panel hasil. [style.css](style.css) mengatur tampilan panel dan tata letak area bermain.
- [assets/](assets/) berisi logo GiziLens dan tiga ekspresi Lensy yang digunakan selama permainan.
