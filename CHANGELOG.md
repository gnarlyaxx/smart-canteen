# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [v1.2.0] - 2026-12-07
### Added
- Conditional GET `If-None-Match` → `304 Not Modified` pada `GET /api/v1/menus/:id` beserta skenario demo di halaman `/api-lab`.
- Header `Location` pada respons `201 Created` untuk `POST /api/v1/stalls`, `POST /api/v1/menus`, dan `POST /api/v1/orders`.
- Repository Integration Test (`src/menus/menus.repository.int-spec.ts`) beserta skrip `npm run test:int` untuk melengkapi piramida pengujian (Unit + Integration + E2E).
- Artefak Postman Collection & Local Environment (`postman/`) untuk Newman CLI serta pipeline GitHub Actions CI (`.github/workflows/ci.yml`).

## [v1.1.0] - 2026-12-07
### Added
- Aplikasi web klien Smart Canteen (Vite + React + TypeScript) di folder `web/` mencakup halaman Kasir & Katalog Menu (`/`), Kelola Stan (`/stalls`), Antrean Dapur (`/orders`), Laboratorium Uji Kontrak API (`/api-lab`), dan Riwayat Versi (`/changelog`).
- Panel HTTP Activity Inspector di antarmuka web untuk memantau method, URI, status code, header `ETag`/`Cache-Control`, serta payload RFC 9457 Problem Details secara langsung.
- Parameter query pencarian nama menu (`?search=`) pada `GET /api/v1/menus` dan skrip seed data kantin (`npm run seed`).
- Header `Cache-Control: private, max-age=30` pada endpoint `GET` menu serta berkas `.env.example`.

### Changed
- Mengaktifkan CORS terkontrol dengan `exposedHeaders` (`ETag`, `Cache-Control`) di `src/common/setup-app.ts`.
- Memperketat `PUT /api/v1/menus/:id` menggunakan `CreateMenuDto` agar semantik *full replacement* berbeda tegas dari `PATCH`.
- Menyertakan relasi `menu` pada setiap item pesanan di `GET /api/v1/orders` dan `GET /api/v1/orders/:id`.

### Fixed
- Menambahkan validasi status `is_available` menu di dalam transaksi `POST /api/v1/orders` agar menu nonaktif memicu rollback.
- Menyembunyikan pesan error internal pada status `500` dan memetakan konflik hapus *foreign key* ke `409 Conflict` pada `ProblemDetailsExceptionFilter`.

## [v1.0.1] - 2026-11-08
### Fixed
- Mengaktifkan `synchronize: true` secara default pada konfigurasi TypeORM di `src/app.module.ts` dan `.env` serta menambahkan klausa `IF NOT EXISTS` pada file migration agar tabel `stalls`, `menus`, `orders`, dan `order_items` otomatis terbentuk di PostgreSQL tanpa error 500.

## [v1.0.0] - 2026-11-08
### Added
- Konfigurasi global prefix `/api`, URI Versioning `/api/v1/...`, global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`), dan `ProblemDetailsExceptionFilter` sesuai standar RFC 7807 / RFC 9457.
- Entitas TypeORM (`Stall`, `Menu`, `Order`, `OrderItem`) beserta constraint database (`PRIMARY KEY`, `FOREIGN KEY`, `UNIQUE`, `NOT NULL`, `@VersionColumn`) dan file migration PostgreSQL (`1730000000000-InitialSmartCanteenSchema.ts`).
- Modul `Stalls` (`/api/v1/stalls`), `Menus` (`/api/v1/menus` dengan filtering, offset pagination, tie-breaker sorting `id:asc`, serta `ETag` / `If-Match` optimistic locking), dan `Orders` (`/api/v1/orders` dengan transaksi atomik `QueryRunner`).
- Konfigurasi Swagger UI pada `/api/docs` dan auto-export spesifikasi OpenAPI 3.0 ke `openapi.yaml`.
- Unit Test (`menus.service.spec.ts`, `orders.service.spec.ts`) dan E2E Test (`test/app.e2e-spec.ts`) mencakup 4 skenario pengujian kontrak API.
