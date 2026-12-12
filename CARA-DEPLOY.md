# Cara memasang Lab Ekonomi OSN di Vercel

Folder ini adalah situs statis yang sudah jadi: tidak perlu build, tidak perlu
pengaturan apa pun. Isinya `index.html`, folder `assets/`, `favicon.svg`, dan
`vercel.json`.

## Cara A: lewat GitHub (tanpa terminal, disarankan)

1. Ekstrak `osn-ekonomi-web.zip`. Kamu akan mendapat folder `web`.
2. Buka github.com, login, lalu klik **New repository**. Beri nama, misalnya
   `osn-ekonomi`, pilih **Public** atau **Private**, lalu klik **Create repository**.
3. Di halaman repo yang masih kosong, klik **uploading an existing file**.
4. Buka folder `web`, pilih **semua isinya** (`index.html`, `assets`, `favicon.svg`,
   `vercel.json`, file ini), lalu seret ke halaman GitHub. Klik **Commit changes**.
   Pastikan `index.html` berada langsung di halaman utama repo, bukan di dalam
   folder `web`.
5. Buka vercel.com, login dengan akun GitHub, lalu klik **Add New… → Project**.
6. Pilih repo `osn-ekonomi`, lalu klik **Import**. Biarkan **Framework Preset** di
   **Other**, lalu klik **Deploy**.
7. Sekitar 30 detik kemudian, kamu mendapat alamat seperti
   `https://osn-ekonomi.vercel.app`.

Kalau nanti ada versi baru, cukup unggah file yang berubah ke repo GitHub yang
sama. Vercel akan memperbarui situsnya sendiri.

## Cara B: lewat terminal (butuh Node.js)

```bash
cd web
npx vercel --prod
```

Ikuti pertanyaannya: login, buat proyek baru, dan setujui pengaturan bawaan.

## Catatan

- **PDF buku tidak ikut diunggah.** Buku Mankiw dan Pindyck berhak cipta, jadi
  ruang baca membuka PDF dari perangkatmu sendiri. Cukup pilih file sekali per
  perangkat/browser; setelah itu file tersimpan di browser.
- Progres latihan, bookmark, catatan, dan halaman terakhir tersimpan di browser
  masing-masing pengguna, tidak di server.
- Peta halaman Mankiw dihitung dari PDF *Principles of Economics* (Cengage 2021,
  855 halaman). Kalau kamu memakai edisi lain, buka **Ruang baca → Daftar isi**
  lalu geser peta dengan tombol − / + sampai halamannya pas.
