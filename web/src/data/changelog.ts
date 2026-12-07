export interface ChangelogRelease {
  version: string;
  date: string;
  summary: string;
  sections: {
    Added?: string[];
    Changed?: string[];
    Fixed?: string[];
  };
}

export const CHANGELOG_RELEASES: ChangelogRelease[] = [
  {
    version: 'v1.2.0',
    date: '2026-12-07',
    summary:
      'Penyelarasan penuh dengan Buku Ajar Pertemuan 3–7: Conditional GET 304, header Location 201, Integration Test Repository, Postman Collection, dan GitHub Actions CI.',
    sections: {
      Added: [
        'Conditional GET If-None-Match → 304 Not Modified pada GET /api/v1/menus/:id beserta demo sekali klik di halaman /api-lab.',
        'Header Location pada respons 201 Created di endpoint POST stalls, menus, dan orders.',
        'Repository Integration Test (src/menus/menus.repository.int-spec.ts) dan skrip npm run test:int untuk melengkapi Unit + Integration + E2E Test.',
        'Postman Collection + Environment di folder postman/ (siap Newman CLI) dan workflow CI GitHub Actions (.github/workflows/ci.yml).',
      ],
    },
  },
  {
    version: 'v1.1.0',
    date: '2026-12-07',
    summary:
      'Penambahan aplikasi web klien Smart Canteen (Vite + React + TypeScript) dan penyempurnaan backend untuk demo presentasi.',
    sections: {
      Added: [
        'Aplikasi web kantin kampus di folder web/ mencakup halaman Kasir & Katalog Menu (/), Kelola Stan (/stalls), Antrean Dapur (/orders), Laboratorium Uji Kontrak API (/api-lab), dan Riwayat Versi (/changelog).',
        'Panel HTTP Activity Inspector untuk memantau method, URI, status code, ETag, Cache-Control, dan payload RFC 9457 Problem Details secara langsung.',
        'Parameter query pencarian nama menu (?search=) pada GET /api/v1/menus dan skrip seed data kantin (npm run seed).',
        'Header Cache-Control: private, max-age=30 pada endpoint GET menu dan file .env.example.',
      ],
      Changed: [
        'Mengaktifkan CORS terkontrol dengan exposedHeaders ETag dan Cache-Control di setup-app.ts.',
        'Memperketat PUT /api/v1/menus/:id menggunakan CreateMenuDto agar semantik full replacement berbeda tegas dari PATCH.',
        'Menyertakan relasi menu pada setiap item pesanan di GET /api/v1/orders.',
      ],
      Fixed: [
        'Validasi status is_available menu di dalam transaksi POST /api/v1/orders agar menu nonaktif memicu rollback.',
        'Menyembunyikan pesan error internal pada status 500 dan memetakan konflik hapus foreign key ke 409 Conflict di ProblemDetailsExceptionFilter.',
      ],
    },
  },
  {
    version: 'v1.0.1',
    date: '2026-11-08',
    summary: 'Perbaikan inisialisasi skema PostgreSQL otomatis.',
    sections: {
      Fixed: [
        'Mengaktifkan synchronize secara default untuk lingkungan pengembangan lokal dan menambahkan IF NOT EXISTS pada migration awal.',
      ],
    },
  },
  {
    version: 'v1.0.0',
    date: '2026-11-08',
    summary: 'Implementasi awal Smart Canteen REST API (Pertemuan 1–7).',
    sections: {
      Added: [
        'Konfigurasi global prefix /api, URI versioning /api/v1, ValidationPipe, dan ProblemDetailsExceptionFilter (RFC 7807 / RFC 9457).',
        'Entitas PostgreSQL (Stall, Menu, Order, OrderItem), constraint database, dan file migration TypeORM.',
        'Modul Stalls, Menus (filtering, offset pagination, tie-breaker sorting, ETag & If-Match), dan Orders (transaksi QueryRunner commit/rollback).',
        'Dokumentasi Swagger UI (/api/docs), export openapi.yaml, serta Unit Test dan E2E Test otomatis.',
      ],
    },
  },
];
