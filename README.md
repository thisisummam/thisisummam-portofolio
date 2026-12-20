# Portfolio Khairul Ummam a.k.a. thisisummam

Website portofolio statis interaktif bergaya pencarian ("Wikipedia of Khairul Ummam") yang menampilkan biodata, latar belakang pendidikan, keahlian, karya (Roblox, Website, YouTube, Instagram Reels, Public Speaking), pengalaman organisasi & freelance, sertifikat, sosial media, serta kontak dalam satu halaman.

## Preview Website

<h3>Homepage</h3>
<img src="./assets/home.jpg" alt="Homepage" width="100%" />

<h3>Suggestions Dropdown</h3>
<img src="./assets/suggest.jpg" alt="Suggestions Dropdown" width="100%" />

<h3>Results List</h3>
<img src="./assets/results-list.jpg" alt="Results List" width="100%" />

<h3>Result View</h3>
<img src="./assets/result-view.jpg" alt="Result View" width="100%" />

## Fitur Utama

- **Pencarian & Filter Cepat:** Kolom pencarian dengan dropdown saran otomatis dan chip kategori (`Overall`, `Profil`, `Keahlian`, `Roblox`, `Video`, `Pendidikan`, `Kontak`).
- **Tampilan Mode Gelap / Terang:** Tombol pengubah tema yang menyimpan preferensi pengguna di `localStorage` (`thisisummam-theme`).
- **Halaman Detail & Ringkasan Lengkap:** Navigasi antara tampilan beranda (search), hasil pencarian (`results`), dan detail entri (`detail`), termasuk tampilan ringkasan `Overall`.
- **Efek Suara Interaktif:**
  - `click.mp3` — suara klik pada interaksi di halaman.
  - `whoosh.mp3` — suara transisi saat search bar berpindah antara posisi beranda dan atas.
  - `appear.mp3` — suara saat kursor diarahkan ke foto profil (`.hero-avatar`).

## Struktur Folder (Siap Deploy di Vercel)

Pastikan semua file berada langsung di root folder dengan nama bersih (bukan hasil *Save Page As* berekstensi `.download`):

```text
thisisummam-portofolio/
├── index.html
├── style.css
├── portfolio.js
├── script.js
├── profile.jpg
├── favicon.svg        # opsional (ikon tab browser)
├── click.mp3          # opsional (efek suara klik)
├── whoosh.mp3         # opsional (efek suara transisi search bar)
├── appear.mp3         # opsional (efek suara hover foto profil)
└── README.md
```

## Cara Menjalankan di Lokal

1. Pastikan file `index.html`, `style.css`, `portfolio.js`, `script.js`, dan `profile.jpg` berada di folder yang sama (dan path di `index.html` sudah diarahkan ke `./style.css`, `./portfolio.js`, `./script.js`, `./profile.jpg`).
2. Tambahkan file audio (`click.mp3`, `whoosh.mp3`, `appear.mp3`) di root folder agar efek suara berjalan.
3. Buka dengan server lokal (misalnya ekstensi **Live Server** di VS Code atau `npx serve .`).

## Deployment ke Vercel

1. Push seluruh file yang sudah dirapikan ke repositori GitHub.
2. Buka dashboard Vercel, lalu klik **Add New → Project** dan pilih repositori ini.
3. Gunakan pengaturan default untuk proyek statis:
   - **Framework Preset:** `Other`
   - **Build Command:** *(kosongkan)*
   - **Output Directory:** `.` *(atau kosongkan)*
4. Klik **Deploy**.

## Teknologi

- HTML5
- CSS3
- Vanilla JavaScript

## Kontak

- GitHub: [github.com/Ummam19](https://www.google.com/search?q=https%3A%2F%2Fgithub.com%2FUmmam19)
- Instagram: [@thisisummam](https://www.google.com/search?q=https%3A%2F%2Fwww.instagram.com%2Fthisisummam)
- YouTube: [@thisisummam](https://www.google.com/search?q=https%3A%2F%2Fwww.youtube.com%2F%40thisisummam)
- TikTok: [@thisisummam](https://www.google.com/search?q=https%3A%2F%2Fwww.tiktok.com%2F%40thisisummam)
