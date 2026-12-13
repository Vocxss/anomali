# NetGuard Monitor — Sistem Monitoring dan Pelaporan Anomali Infrastruktur Jaringan Komputer Berbasis Web

---

## 1. Judul Proyek & Tech Stack

**Judul Proyek:** Sistem Monitoring dan Pelaporan Anomali Infrastruktur Jaringan Komputer Berbasis Web (**NetGuard Monitor**)

### Tech Stack
| Lapisan | Teknologi |
| :--- | :--- |
| **Frontend** | Next.js `16.4.6` (App Router), React `19.3.0`, Tailwind CSS `4.3.3`, `shadcn`, Chart.js `4.6.2` (`react-chartjs-2`), Lucide React, Sonner |
| **Backend** | Python `>= 3.11`, FastAPI, Uvicorn, Pydantic v2 (`pydantic-settings`), SQLAlchemy `2.0+`, Alembic |
| **Analisis Data & Laporan** | Pandas, NumPy (perhitungan statistik *Z-Score*), ReportLab (ekspor PDF) |
| **Autentikasi & Keamanan** | PyJWT (HS256), `bcrypt` |
| **Database** | PostgreSQL `15+` (`psycopg[binary]`) |

---

## 2. Deskripsi Singkat & Permasalahan yang Diangkat

### Latar Belakang Masalah
Administrator jaringan pada lingkungan kampus maupun laboratorium membutuhkan pemantauan kondisi perangkat secara terpusat. Pencatatan status perangkat dan gangguan secara manual menyebabkan:
- Keterlambatan dalam mendeteksi lonjakan trafik abnormal (*bandwidth spike*) maupun tingginya *packet loss*.
- Kesulitan melacak akar masalah gangguan berulang karena tidak adanya histori insiden yang terstruktur.
- Ketiadaan ringkasan performa operasional yang terukur untuk evaluasi berkala (seperti rata-rata utilisasi dan *Mean Time to Resolve* / MTTR).

### Solusi
**NetGuard Monitor** adalah aplikasi web *Network Operations Center* (NOC) yang memusatkan inventaris perangkat jaringan, memproses dataset simulasi trafik sintetis (CSV), memvisualisasikan konsumsi *bandwidth* berbasis deret waktu (*time-series*), mendeteksi anomali secara otomatis dengan metode statistik **Z-Score**, menerbitkan notifikasi peringatan, mengelola siklus penanganan tiket gangguan, serta mengekspor laporan performa operasional dalam format CSV dan PDF.

---

## 3. Fitur Utama & Flowchart Sistem

### Daftar Fitur
1. **Autentikasi & Kontrol Akses Berbasis Peran (`/login`):** Login menggunakan JWT dengan pemisahan hak akses `ADMIN` dan `OPERATOR` serta dukungan ubah kata sandi.
2. **Dashboard Jaringan Terpadu (`/dashboard`):** Ringkasan KPI (total perangkat, anomali aktif, puncak utilisasi, tiket terbuka), grafik *Bandwidth Overview* (1H/24H/7D), *Live Anomaly Feed*, simulator ambang *Z-Score* interaktif, serta tabel *Device Health*.
3. **Registrasi & Monitoring Perangkat (`/devices`):** CRUD inventaris perangkat (`Router`, `Switch`, `Server`, `Access Point`), validasi IP unik, filter tipe/status, indikator utilisasi, latensi, *packet loss*, dan status (`AKTIF`, `PERINGATAN`, `TERPUTUS`).
4. **Simulasi CSV & Visualisasi Bandwidth (`/analytics`):** Unduh template CSV, unggah dataset simulasi (maks 10 MB), grafik multi-seri *Download* vs *Upload* dengan garis ambang normal dan penanda titik anomali.
5. **Identifikasi Pola Anomali Sederhana (`/analytics` & `/dashboard`):** Analisis statistik per perangkat menggunakan NumPy untuk mendeteksi `BANDWIDTH_SPIKE` ($Z\text{-score} > \text{threshold}$), `PACKET_LOSS_HIGH`, dan `UTILIZATION_HIGH`, serta konversi otomatis temuan anomali menjadi tiket gangguan.
6. **Notifikasi Gangguan Otomatis (Topbar Bell):** Penerbitan notifikasi otomatis saat anomali terdeteksi, perangkat berubah ke status `TERPUTUS`, atau tiket baru dibuat, lengkap dengan penanda status baca.
7. **Pencatatan & Manajemen Tiket Gangguan (`/incidents`):** Pembuatan tiket manual/otomatis dengan tampilan **Table** dan **Kanban Board**, pembaruan status (`TERBUKA` → `DALAM_PENANGANAN` → `SELESAI`), catatan resolusi (*Resolution Notes*), dan riwayat perubahan status.
8. **Laporan Performa & Ekspor Operasional (`/reports`):** Filter jenis laporan dan rentang tanggal, pratinjau metrik agregat dan **MTTR**, grafik batang perbandingan antarperangkat, serta ekspor ke **CSV** dan **PDF**.
9. **Pengaturan Sistem & Riwayat Dataset (`/settings`):** Konfigurasi ambang batas bawaan (*Z-Score*, utilisasi peringatan, *packet loss* kritis), manajemen riwayat dataset CSV (*Activate* / *Delete*), dan keamanan akun.

### Flowchart Alur Sistem

![Flowchart Alur Sistem NetGuard Monitor](docs/flowchart.png)

---

## 4. Daftar Peran Pengguna & Matriks RBAC

| Peran | Deskripsi | Akun Demo Sintetis |
| :--- | :--- | :--- |
| **`ADMIN`** (Administrator Jaringan) | Mengelola seluruh inventaris perangkat, mengunggah & mengelola dataset simulasi, mengonfigurasi ambang batas anomali, mengelola tiket gangguan, dan mengekspor laporan. | `admin_noc` / `admin123` |
| **`OPERATOR`** (Operator Monitoring) | Memantau dashboard dan grafik anomali, membaca notifikasi, mencatat/memperbarui penanganan tiket gangguan, dan mengekspor laporan operasional. | `operator_noc` / `operator123` |

### Matriks Hak Akses (RBAC)

| Modul / Aksi | `ADMIN` | `OPERATOR` |
| :--- | :---: | :---: |
| Login, Profil (`/api/auth/me`), Ubah Kata Sandi | Ya | Ya |
| Dashboard, Pencarian Global, Laporan & Ekspor CSV/PDF | Ya | Ya |
| Lihat Daftar Perangkat & Grafik Metrik | Ya | Ya |
| Tambah, Edit, Ubah Status, Hapus Perangkat (`/devices`) | Ya | Tidak (`403 Forbidden`) |
| Unggah CSV, Jalankan Ulang Deteksi, Aktivasi/Hapus/Reset Dataset | Ya | Tidak (`403 Forbidden`) |
| Lihat & Konversi Anomali menjadi Tiket Gangguan | Ya | Ya |
| Buat & Perbarui Status/Resolusi Tiket Gangguan (`/incidents`) | Ya | Ya |
| Hapus Tiket Gangguan | Ya | Tidak (`403 Forbidden`) |
| Lihat & Tandai Notifikasi Dibaca | Ya | Ya |
| Lihat Pengaturan Ambang Batas | Ya | Ya |
| Ubah Pengaturan Ambang Batas (`/settings`) | Ya | Tidak (`403 Forbidden`) |

---

## 5. Arsitektur Kode & Keamanan

### Arsitektur Backend (Layered FastAPI)
Backend menerapkan pemisahan tanggung jawab berlapis:
- **`app/core/`:** Konfigurasi environment berbasis Pydantic (`Settings`), koneksi engine PostgreSQL (`pool_pre_ping=True`), factory sesi `SessionLocal`, dan utilitas kriptografi (`security.py`).
- **`app/models/`:** Definisi model ORM SQLAlchemy 2.0 beserta PostgreSQL `ENUM` untuk seluruh entitas.
- **`app/schemas/`:** Validasi skema request/response Pydantic v2 (termasuk validasi alamat IP via `ipaddress` dan rentang numerik ambang batas).
- **`app/services/`:** Logika bisnis terisolasi untuk parsing CSV + kalkulasi *Z-Score* (`anomaly_detector.py`) dan penyusunan laporan CSV/PDF (`report_generator.py`).
- **`app/api/`:** Dependency injection (`get_db`, `get_current_user`, `require_admin`) dan modular route handlers di bawah prefix `/api`.

### Mekanisme Keamanan
1. **Password Hashing:** Kata sandi di-hash menggunakan `bcrypt` dengan *random salt* (`bcrypt.gensalt()`) sebelum disimpan di kolom `password_hash`.
2. **Autentikasi JWT:** Endpoint `/api/auth/login` menerbitkan token JWT bertanda tangan `HS256` (`JWT_SECRET_KEY`) dengan masa berlaku default `1440` menit (24 jam).
3. **Otorisasi RBAC:** Setiap endpoint terproteksi memvalidasi `Bearer Token` melalui `get_current_user`, sedangkan operasi sensitif (CRUD perangkat, unggah CSV, deteksi ulang, ubah pengaturan, hapus tiket) dijaga oleh `require_admin` yang mengembalikan `403 Forbidden` jika diakses oleh `OPERATOR`.
4. **CORS & Validasi Upload:** FastAPI `CORSMiddleware` membatasi origin sesuai konfigurasi `CORS_ORIGINS`. Unggahan CSV divalidasi ekstensi `.csv`, batas ukuran maksimal (`10 MB`), dan kelengkapan kolom wajib sebelum diproses.

### Arsitektur Frontend & Alur HTTP Request
- **State Autentikasi (`AuthProvider.jsx`):** Menyimpan status sesi pengguna dari `/api/auth/me` dan menyediakan `login`, `logout`, serta flag `isAdmin`.
- **Klien HTTP Terpusat (`frontend/src/lib/api.js`):**
  - Fungsi `apiRequest` secara otomatis menyisipkan header `Authorization: Bearer <token>` dari `localStorage` (`netguard_access_token`) dan `Content-Type: application/json` (kecuali saat mengirim `FormData`).
  - Jika server merespons `401 Unauthorized`, token lokal langsung dibersihkan dan pengguna diarahkan kembali ke `/login`.
  - Fungsi `apiDownload` menangani unduhan *binary stream* (CSV dan PDF) secara terautentikasi.
- **Persistent App Shell (`AppShell.jsx`):** Membungkus seluruh halaman terproteksi (`/dashboard` hingga `/settings`) dengan sidebar navigasi, *cluster filter*, pencarian global (`Ctrl+K`), dan *notification popover*.

---

## 6. Skema Database (PostgreSQL)

Skema lengkap didefinisikan pada [backend/database/schema.sql](backend/database/schema.sql) dan model ORM di `backend/app/models/`, terdiri dari **7 tipe ENUM** dan **9 tabel relasional**:

### Tipe ENUM
- `user_role_enum`: `'ADMIN'`, `'OPERATOR'`
- `device_type_enum`: `'ROUTER'`, `'SWITCH'`, `'SERVER'`, `'ACCESS_POINT'`
- `device_status_enum`: `'AKTIF'`, `'PERINGATAN'`, `'TERPUTUS'`
- `anomaly_type_enum`: `'BANDWIDTH_SPIKE'`, `'PACKET_LOSS_HIGH'`, `'UTILIZATION_HIGH'`, `'LATENCY_HIGH'`
- `incident_severity_enum`: `'KRITIS'`, `'SEDANG'`, `'RENDAH'`
- `incident_status_enum`: `'TERBUKA'`, `'DALAM_PENANGANAN'`, `'SELESAI'`
- `notification_type_enum`: `'BANDWIDTH_SPIKE'`, `'DEVICE_DOWN'`, `'PACKET_LOSS_HIGH'`, `'INCIDENT_CREATED'`

### Daftar Tabel & Relasi

| Tabel | Kolom Utama & Deskripsi | Relasi |
| :--- | :--- | :--- |
| `users` | `id`, `username` (unique), `full_name`, `email` (unique), `password_hash`, `role`, `is_active`, `created_at`, `updated_at` | Referensi ke dataset, tiket, histori, notifikasi, pengaturan |
| `devices` | `id`, `name`, `device_type`, `ip_address` (unique), `location`, `cluster_name`, `max_bandwidth_mbps` (> 0), `status`, `current_bandwidth_mbps`, `current_utilization_pct`, `latency_ms`, `packet_loss_pct`, `last_updated_at` | `1:N` ke `traffic_metrics`, `anomalies`, `incidents` (`ON DELETE CASCADE`) |
| `simulation_datasets` | `id`, `filename`, `cluster_name`, `row_count`, `file_size_bytes`, `is_active`, `uploaded_by`, `uploaded_at` | `uploaded_by` → `users.id` (`SET NULL`); `1:N` ke `traffic_metrics`, `anomalies` (`CASCADE`) |
| `traffic_metrics` | `id`, `dataset_id`, `device_id`, `recorded_at`, `download_mbps`, `upload_mbps`, `latency_ms`, `packet_loss_pct`, `utilization_pct`, `z_score`, `is_anomaly` | `dataset_id` → `simulation_datasets.id`; `device_id` → `devices.id`; ber-index `(device_id, recorded_at)` & `(dataset_id, recorded_at)` |
| `anomalies` | `id`, `code` (unique, mis. `ANM-0001`), `dataset_id`, `device_id`, `traffic_metric_id`, `anomaly_type`, `observed_value`, `threshold_value`, `z_score`, `detected_at`, `is_converted_to_incident` | `dataset_id` → `simulation_datasets.id`; `device_id` → `devices.id`; `traffic_metric_id` → `traffic_metrics.id` (`SET NULL`) |
| `incidents` | `id`, `ticket_code` (unique, mis. `INC-001`), `device_id`, `anomaly_id`, `title`, `description`, `severity`, `status`, `reported_by`, `assigned_to`, `resolution_notes`, `created_at`, `updated_at`, `resolved_at` | `device_id` → `devices.id`; `anomaly_id` → `anomalies.id` (`SET NULL`); `reported_by` / `assigned_to` → `users.id` |
| `incident_histories` | `id`, `incident_id`, `from_status`, `to_status`, `note`, `changed_by`, `changed_at` | `incident_id` → `incidents.id` (`CASCADE`); `changed_by` → `users.id` (`SET NULL`) |
| `notifications` | `id`, `user_id`, `device_id`, `anomaly_id`, `incident_id`, `notification_type`, `title`, `message`, `is_read`, `created_at` | `user_id` → `users.id` (`CASCADE`); `device_id`, `anomaly_id`, `incident_id` (`SET NULL`) |
| `system_settings` | `id`, `z_score_threshold` (`1.0–5.0`), `utilization_warning_pct` (`0–100`), `packet_loss_critical_pct` (`0–100`), `updated_by`, `updated_at` | `updated_by` → `users.id` (`SET NULL`) |

---

## 7. Struktur Folder Proyek

```text
anomali/
├── docs/
│   └── flowchart.png                       # Diagram flowchart alur sistem
├── requirements/                           # Dokumen PRD, Design System, & mockup UI referensi
├── backend/
│   ├── alembic/                            # Konfigurasi & script migrasi database Alembic
│   ├── database/
│   │   └── schema.sql                      # Skema DDL PostgreSQL lengkap (ENUM, tabel, index)
│   ├── app/
│   │   ├── api/
│   │   │   ├── deps.py                     # Dependency autentikasi JWT & otorisasi RBAC
│   │   │   ├── router.py                   # Agregasi seluruh router API (/api)
│   │   │   └── routes/                     # Endpoint per modul (auth, dashboard, devices, analytics, incidents, notifications, reports, settings)
│   │   ├── core/
│   │   │   ├── config.py                   # Konfigurasi environment (Settings)
│   │   │   ├── database.py                 # Engine SQLAlchemy, SessionLocal, Base, get_db
│   │   │   ├── security.py                 # Hashing bcrypt & generate/decode JWT
│   │   │   └── seed.py                     # Seeder akun demo, perangkat, dataset 24 jam, anomali, & tiket awal
│   │   ├── models/                         # Model ORM SQLAlchemy & Enum
│   │   ├── schemas/                        # Skema validasi Pydantic v2
│   │   ├── services/
│   │   │   ├── anomaly_detector.py         # Parsing CSV (Pandas) & deteksi Z-Score (NumPy)
│   │   │   └── report_generator.py         # Agregasi MTTR & generator file laporan CSV/PDF (ReportLab)
│   │   └── main.py                         # Entrypoint FastAPI, middleware CORS, & /health
│   ├── alembic.ini
│   ├── pyproject.toml
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── app/
    │   │   ├── globals.css                 # Token tema dark obsidian glassmorphism & efek glow
    │   │   ├── layout.js                   # Root layout, font Geist & Geist Mono, Toaster
    │   │   ├── page.js                     # Redirect root (/dashboard atau /login)
    │   │   ├── login/page.js               # Halaman autentikasi & demo akun
    │   │   └── (dashboard)/
    │   │       ├── layout.js               # Pembungkus Persistent AppShell
    │   │       ├── dashboard/page.js       # Dashboard Jaringan Terpadu
    │   │       ├── devices/page.js         # Inventaris & Monitoring Perangkat
    │   │       ├── analytics/page.js       # Unggah CSV, Grafik Bandwidth, & Deteksi Anomali
    │   │       ├── incidents/page.js       # Manajemen Tiket Gangguan (Table & Kanban)
    │   │       ├── reports/page.js         # Laporan Performa & Ekspor CSV/PDF
    │   │       └── settings/page.js        # Pengaturan Ambang Batas, Dataset, & Keamanan Akun
    │   ├── components/
    │   │   ├── charts/                     # BandwidthAreaChart.jsx, PerformanceBarChart.jsx
    │   │   ├── common/                     # StatusBadges.jsx (badge status & skeleton loader)
    │   │   ├── layout/                     # AppShell.jsx (Sidebar, Topbar, Search, Notifikasi)
    │   │   ├── modals/                     # DeviceDrawer.jsx, UploadCsvModal.jsx
    │   │   ├── providers/                  # AuthProvider.jsx
    │   │   └── ui/                         # Komponen UI dasar
    │   └── lib/
    │       ├── api.js                      # Klien fetch terautentikasi & helper download blob
    │       ├── format.js                   # Formatter Mbps, tanggal, byte, & label status
    │       └── utils.js                    # Helper utilitas kelas CSS
    ├── next.config.mjs
    └── package.json
```

---

## 8. Struktur API & Fungsinya

Seluruh endpoint berada di bawah prefix `/api` (kecuali `/health`). Dokumentasi interaktif Swagger UI tersedia di `http://localhost:8000/docs`.

### Health & Authentication (`/api/auth`)
| Method | Endpoint | Akses | Fungsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Publik | Memeriksa status kesiapan layanan API |
| `POST` | `/api/auth/login` | Publik | Verifikasi kredensial dan mengembalikan token JWT + data user |
| `GET` | `/api/auth/me` | Login | Mengambil profil pengguna yang sedang terautentikasi |
| `PUT` | `/api/auth/change-password` | Login | Memperbarui kata sandi pengguna aktif |

### Dashboard & Pencarian Global
| Method | Endpoint | Akses | Fungsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/dashboard/summary` | Login | Mengambil KPI ringkasan, seri *throughput*, *watchlist* perangkat, dan jumlah notifikasi |
| `GET` | `/api/search` | Login | Pencarian cepat perangkat (nama/IP) dan tiket gangguan (`?q=...`) |

### Perangkat Jaringan (`/api/devices`)
| Method | Endpoint | Akses | Fungsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/devices` | Login | Daftar inventaris perangkat beserta filter pencarian, tipe, status, klaster, dan jumlah per status |
| `GET` | `/api/devices/{device_id}` | Login | Detail satu perangkat berdasarkan ID |
| `POST` | `/api/devices` | `ADMIN` | Mendaftarkan perangkat baru (validasi IP unik) |
| `PUT` | `/api/devices/{device_id}` | `ADMIN` | Memperbarui data perangkat; menerbitkan notifikasi jika status berubah menjadi `TERPUTUS` |
| `PATCH` | `/api/devices/{device_id}/status` | `ADMIN` | Mengubah status perangkat secara langsung (`AKTIF` / `PERINGATAN` / `TERPUTUS`) |
| `DELETE` | `/api/devices/{device_id}` | `ADMIN` | Menghapus perangkat beserta riwayat metrik dan anomali terkait |

### Simulasi CSV, Bandwidth & Anomali (`/api/analytics`)
| Method | Endpoint | Akses | Fungsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/analytics/template` | Login | Mengunduh contoh template berkas CSV simulasi |
| `GET` | `/api/analytics/datasets` | Login | Daftar riwayat dataset simulasi yang pernah diunggah |
| `POST` | `/api/analytics/upload` | `ADMIN` | Mengunggah CSV simulasi, memproses metrik ke DB, menjalankan deteksi *Z-Score*, dan mengirim notifikasi |
| `POST` | `/api/analytics/datasets/{dataset_id}/activate` | `ADMIN` | Mengaktifkan kembali dataset simulasi tertentu dan mengevaluasi ulang anomalinya |
| `DELETE` | `/api/analytics/datasets/{dataset_id}` | `ADMIN` | Menghapus dataset simulasi beserta metrik terkait |
| `POST` | `/api/analytics/reset` | `ADMIN` | Mereset dataset aktif dan mengembalikan metrik perangkat ke kondisi awal |
| `POST` | `/api/analytics/detect` | `ADMIN` | Menjalankan ulang deteksi anomali dengan nilai `z_score_threshold` baru (opsional menyimpan ke pengaturan) |
| `GET` | `/api/analytics/bandwidth` | Login | Mengambil data deret waktu *Download/Upload*, rata-rata, standar deviasi, dan ambang normal untuk Chart.js |
| `GET` | `/api/analytics/anomalies` | Login | Daftar anomali yang terdeteksi pada dataset aktif (mendukung filter perangkat & jenis anomali) |
| `POST` | `/api/analytics/anomalies/{anomaly_id}/create-incident` | Login | Mengonversi satu temuan anomali menjadi tiket gangguan secara otomatis |

### Tiket Gangguan (`/api/incidents`)
| Method | Endpoint | Akses | Fungsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/incidents` | Login | Daftar tiket gangguan beserta ringkasan hitungan status (`terbuka`, `dalam_penanganan`, `selesai_bulan_ini`) |
| `GET` | `/api/incidents/{incident_id}` | Login | Detail tiket gangguan lengkap dengan kronologi `histories` |
| `POST` | `/api/incidents` | Login | Mencatat tiket gangguan baru dan menerbitkan notifikasi |
| `PATCH` | `/api/incidents/{incident_id}` | Login | Memperbarui status (`TERBUKA` / `DALAM_PENANGANAN` / `SELESAI`), catatan resolusi, dan histori |
| `DELETE` | `/api/incidents/{incident_id}` | `ADMIN` | Menghapus tiket gangguan |

### Notifikasi, Laporan & Pengaturan
| Method | Endpoint | Akses | Fungsi |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/notifications` | Login | Mengambil daftar notifikasi terbaru dan jumlah yang belum dibaca |
| `PATCH` | `/api/notifications/read-all` | Login | Menandai seluruh notifikasi pengguna sebagai sudah dibaca |
| `PATCH` | `/api/notifications/{notification_id}/read` | Login | Menandai satu notifikasi tertentu sebagai sudah dibaca |
| `GET` | `/api/reports/preview` | Login | Pratinjau laporan performa (rata-rata bandwidth, puncak utilisasi, total anomali, MTTR, performa per perangkat) |
| `GET` | `/api/reports/export/csv` | Login | Mengekspor laporan performa dalam format berkas `.csv` |
| `GET` | `/api/reports/export/pdf` | Login | Mengekspor laporan performa dalam format berkas `.pdf` (landscape A4) |
| `GET` | `/api/settings` | Login | Mengambil konfigurasi ambang batas sistem saat ini |
| `PUT` | `/api/settings` | `ADMIN` | Memperbarui ambang batas *Z-Score*, utilisasi peringatan, dan *packet loss* kritis |

---

## 9. Panduan Instalasi & Penggunaan

### Prasyarat
- **Python** versi `3.11` atau lebih baru
- **Node.js** versi `20+` dan **npm**
- **PostgreSQL** versi `15` atau lebih baru

### A. Persiapan Database PostgreSQL
1. Buat database baru di PostgreSQL dengan nama `netguard_db`:
   ```sql
   CREATE DATABASE netguard_db;
   ```
2. *(Opsional)* Jika ingin membuat skema tabel secara manual lewat SQL, jalankan berkas `backend/database/schema.sql`. Namun skrip `seed.py` di langkah berikutnya juga dapat membuat tabel otomatis bila belum ada.

### B. Instalasi & Menjalankan Backend (FastAPI)
1. Masuk ke folder `backend`:
   ```bash
   cd backend
   ```
2. Buat dan aktifkan virtual environment Python:
   - **Windows (PowerShell):**
     ```powershell
     python -m venv .venv
     .\.venv\Scripts\Activate.ps1
     ```
   - **macOS / Linux:**
     ```bash
     python3 -m venv .venv
     source .venv/bin/activate
     ```
3. Instal seluruh dependensi backend:
   ```bash
   pip install -r requirements.txt
   ```
4. Buat berkas `.env` di dalam folder `backend/` dan sesuaikan kredensial PostgreSQL Anda:
   ```env
   APP_NAME="NetGuard Monitor API"
   APP_ENV=development
   DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/netguard_db
   JWT_SECRET_KEY=ganti-dengan-secret-key-yang-aman
   JWT_ALGORITHM=HS256
   JWT_EXPIRE_MINUTES=1440
   CORS_ORIGINS=http://localhost:3000
   UPLOAD_MAX_SIZE_MB=10
   ```
5. Jalankan seeder untuk mengisi tabel dan data awal (akun demo, 7 perangkat sintetis, dataset 24 jam, anomali, dan 3 tiket awal):
   ```bash
   python -m app.core.seed
   ```
6. Jalankan server API FastAPI:
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```
   Backend akan aktif di `http://localhost:8000` (Swagger Docs: `http://localhost:8000/docs`).

### C. Instalasi & Menjalankan Frontend (Next.js dengan `npm`)
1. Buka terminal baru dan masuk ke folder `frontend`:
   ```bash
   cd frontend
   ```
2. Instal dependensi Node.js menggunakan `npm`:
   ```bash
   npm install
   ```
3. Buat berkas `.env.local` di dalam folder `frontend/`:
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:8000/api
   ```
4. Jalankan server pengembangan Next.js:
   ```bash
   npm run dev
   ```
   *(Untuk build produksi: jalankan `npm run build` lalu `npm run start`).*
5. Buka browser dan akses **`http://localhost:3000`**.

### D. Panduan Penggunaan Singkat
1. **Login (`/login`):** Masuk menggunakan akun demo **`admin_noc` / `admin123`** (`ADMIN`) atau **`operator_noc` / `operator123`** (`OPERATOR`).
2. **Pantau Ringkasan (`/dashboard`):** Periksa 4 kartu KPI, grafik *Bandwidth overview*, *Live anomaly feed*, dan status perangkat pada *Device health*. Gunakan dropdown *Workspace* di sidebar kiri untuk memfilter per klaster.
3. **Kelola Perangkat (`/devices`):** Gunakan tombol **Register Device** (`ADMIN`) untuk mendaftarkan perangkat beserta IP unik dan kapasitas maksimalnya. Pastikan IP perangkat sudah terdaftar sebelum mengunggah dataset simulasi CSV.
4. **Simulasi CSV & Deteksi Anomali (`/analytics`):** Unduh template melalui **Download CSV template**, unggah berkas `.csv` (`ADMIN`), lalu tinjau grafik *Bandwidth & anomaly analysis* dan tabel *Detected anomalies*. Gunakan slider **Z-Score** dan tombol **Re-run** untuk menguji sensitivitas deteksi, atau klik **Create Incident Ticket** untuk membuat tiket dari anomali.
5. **Tindak Lanjuti Gangguan (`/incidents`):** Pantau notifikasi pada ikon lonceng di kanan atas, lalu kelola tiket gangguan melalui tampilan **Table** atau **Kanban** (*Open* → *In Progress* → *Resolved*) beserta *Resolution Notes*.
6. **Ekspor Laporan (`/reports`) & Pengaturan (`/settings`):** Tinjau rata-rata *bandwidth* dan **MTTR**, unduh laporan **CSV** atau **PDF**, serta atur ambang batas bawaan sistem di halaman **Settings**.
