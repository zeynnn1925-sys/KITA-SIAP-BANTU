# KITA SIAP BANTU — Phase 5X Authentication Source Code Audit (Stage A)

**Status Stage A:** Audit & Dokumentasi Selesai (Belum Ada Perubahan Kode Autentikasi)  
**Target Upgrade:** Better Auth Stable (`1.7.30`) + `@better-auth/passkey` (`1.7.30`) + `twoFactor` (TOTP & Recovery Codes) — Hybrid Authentication System  
**Identitas Pemilik / Admin Utama:** `zeynnn1925@gmail.com`  
**Prinsip Audit:** Seluruh temuan di bawah diverifikasi langsung dari source code, konfigurasi runtime, database preview (`/app/applet/3000/ksb_ops.sqlite`), dan pipeline test/CI saat ini.

---

## Ringkasan Eksekutif

Sistem autentikasi admin KITA SIAP BANTU saat ini mengimplementasikan dua mekanisme paralel di `server/auth.ts` dan `server.ts`:
1. **Legacy Single Passcode (`admin_passcode_hash` di `app_settings` atau env `KSB_ADMIN_PASSCODE`)** yang otomatis bertindak sebagai actor `legacy-owner` dengan role `owner`.
2. **Phase 4 Multi-Operator RBAC (`operator_users`)** berbasis `username` + password (`scryptSync`), 6 role RBAC, 15 granular permissions (`server/security/rbacPolicy.ts`), serta `session_version` revocation di `admin_sessions`.

Walaupun fondasi session hashing SHA-256, `HttpOnly` cookie, `SameSite` hardening, CSRF `Origin`/`X-Requested-With`, serta RBAC 6 role sudah kuat, terdapat **celah keamanan dan kesiapan arsitektural** yang wajib diselesaikan pada migrasi ke Better Auth:
- Tidak ada primary identity berbasis **Email** (`operator_users` hanya memiliki `username`).
- Tidak ada **MFA (TOTP + recovery codes)** maupun **Passkey/WebAuthn** (termasuk proteksi wajib agar Passkey tidak menonaktifkan/membypass kebijakan MFA).
- Endpoint `/api/admin/auth/login` membocorkan status akun nonaktif (`'Akun operator dinonaktifkan oleh administrator.'` vs `'Username atau password salah.'`) sehingga rentan account enumeration.
- Rate limiter (`AuthLockoutLimiter`) masih **in-memory `Map`** — tidak bertahan saat restart dan tidak terbagi antar instance Cloud Run.
- Database live preview `3000/ksb_ops.sqlite` berada pada skema migrasi `001–008` (`operator_users` belum ada karena `KSB_ENABLE_PHASE4_MIGRATIONS` tidak aktif dan `isProtectedLivePreviewPath()` memblokir migrasi otomatis pada folder `3000/`).
- Pipeline CI (`.github/workflows/ci.yml`) dan `Dockerfile` menjalankan `npm ci`, namun file `package-lock.json` belum tersedia di workspace (hanya `bun.lock`).

---

## Audit Komponen 1–12

### 1. Current Login and Logout Implementation
- **File Path & Relevant Functions:**
  - `server.ts`: `adminRouter.get('/auth/status')` (L1395–1413), `adminRouter.post('/auth/login')` (L1448–1531), `adminRouter.post('/auth/logout')` (L1536–1545), `adminRouter.post('/auth/change-password')` (L1547–1573).
  - `server/auth.ts`: `loginAdminWithPasscode()` (L460–505), `loginOperatorWithCredentials()` (L819–902), `logoutAdminSession()` (L559–573), `changeAdminPasscode()` (L507–557).
  - `src/store/useOpsStore.ts`: `fetchAuthStatus()` (L344–372), `loginAdmin()` (L522–560), `logoutAdmin()` (L562–577), `changeAdminPasscode()` (L579–600).
  - `src/components/AdminAuthScreen.tsx` (L33–355) & `src/components/SettingsView.tsx` (L990–1093).
- **Current Behavior:**
  - `POST /api/admin/auth/login` menerima `{ username, password, remember }` (jika `username` diisi → `loginOperatorWithCredentials`) atau `{ passcode, remember }` (`loginAdminWithPasscode`).
  - Frontend (`AdminAuthScreen.tsx` & `useOpsStore.ts`) saat ini **hanya mengirim `{ passcode, remember }`** dan belum mendukung input Email+Password, alur verifikasi TOTP/Recovery Code, maupun Passkey/WebAuthn.
  - `POST /api/admin/auth/logout` menghapus row `admin_sessions` (berdasarkan hash cookie, atau semua baris jika token kosong) dan menghapus cookie `ksb_admin_session`.
- **Security Risk:**
  1. **Account Enumeration (`server/auth.ts` L864–866 & `server.ts` L1528):** `loginOperatorWithCredentials` melempar `'Akun operator dinonaktifkan oleh administrator.'` untuk user yang valid tetapi nonaktif (berbeda dengan `'Username atau password salah.'`), sementara user role `technician` menerima HTTP `403` berbeda dari `401`, dan catch-block default di `server.ts` L1528 mengembalikan `'Passcode salah'` untuk error selain `AdminBootstrapAuthError`. Penyerang dapat melakukan enumerasi username valid vs nonaktif vs teknisi.
  2. **Legacy Single Shared Credential Risk:** Passcode tunggal (`KSB_ADMIN_PASSCODE` / `admin_passcode_hash`) langsung memberi akses penuh `owner` tanpa MFA maupun identitas email individual.
  3. **No Reauthentication Before Password/MFA Changes:** `changeAdminPasscode` hanya tersedia untuk legacy DB passcode dan tidak mendukung akun operator individual atau alur reauthentication Better Auth.
- **Recommended Correction:**
  - Gunakan Better Auth `emailAndPassword` (`enabled: true`, `disableSignUp: true`) + plugin `twoFactor` + `@better-auth/passkey` pada mount `/api/auth/*` dan tetap sediakan adapter/endpoint status terintegrasi `/api/admin/auth/status` untuk UI.
  - Standarkan seluruh respon kegagalan login (email salah, password salah, akun nonaktif, akun technician, atau user belum terdaftar) ke pesan generik tunggal dan status HTTP `401` (`'Email atau kata sandi tidak valid.'`), sambil tetap mencatat detail sebenarnya di server audit/Sentinel log.
  - Pertahankan dukungan transisi terkendali untuk login env/legacy passcode hanya jika diaktifkan secara eksplisit selama masa migrasi atau setelah admin utama ter-provision di Better Auth, lalu nonaktifkan secara bertahap sesuai Migration Plan.
- **Compatibility Impact:**
  - `tests/integration/phase4RbacAuth.test.ts` dan `tests/integration/securityHardening2B.test.ts` menguji `/api/admin/auth/login`, `/api/admin/auth/status`, dan `/api/admin/auth/logout`. Wrapper endpoint atau adapter test wajib menjaga kompatibilitas kontrak selama fase transisi sampai test suite diperbarui untuk Hybrid Auth.
- **Required Tests:**
  - Login Email+Password valid & invalid (pesan error generik identik untuk email tidak ada, password salah, akun nonaktif, dan role `technician`).
  - Logout membersihkan session di Better Auth table & cookie `ksb_admin_session` / Better Auth session cookie, serta sesi tidak dapat dipakai ulang.

---

### 2. Existing Administrator Account and Account Bootstrap
- **File Path & Relevant Functions:**
  - `server/auth.ts`: `isEnvPasscodeActive()` (L144–146), `hasStoredAdminHash()` (L148–150), `isAdminSetupNeeded()` (L152–155), `requiresBootstrapTokenForSetup()` (L157–165), `claimInitialAdminPasscode()` (L379–458), `createOperatorUserTx()` (L941–1033).
  - `server/security/startupConfig.ts`: `assertProductionSecurityConfig()` (L33–81).
  - `server.ts`: `adminRouter.post('/auth/setup')` (L1415–1446).
  - Preview SQLite DB (`/app/applet/3000/ksb_ops.sqlite`): inspeksi read-only menunjukkan `app_settings` kosong (`[]`) dan tabel `operator_users` belum ada di DB preview.
- **Current Behavior:**
  - Jika `KSB_ADMIN_PASSCODE` tidak disetel dan `admin_passcode_hash` kosong dan belum ada operator aktif, `getAuthStatusSummary` mengembalikan `needsSetup: true` sehingga UI menampilkan form setup awal (`POST /api/admin/auth/setup`) yang diproteksi `KSB_ADMIN_BOOTSTRAP_TOKEN` di mode produksi.
  - Belum ada akun admin dengan identitas email `zeynnn1925@gmail.com` pada `ba_user` / `operator_users`.
- **Security Risk:**
  1. **Public Bootstrap Exposure if Misconfigured:** Meskipun di produksi membutuhkan `KSB_ADMIN_BOOTSTRAP_TOKEN`, di lingkungan non-prod atau saat token bocor endpoint `/auth/setup` mengizinkan klaim akun `owner` tanpa verifikasi email atau MFA.
  2. **No Public Registration Guard on Better Auth:** Tanpa `disableSignUp: true` dan middleware block eksplisit, endpoint bawaan Better Auth (`/api/auth/sign-up/email`) akan membuka registrasi publik.
- **Recommended Correction:**
  - Konfigurasikan Better Auth dengan `emailAndPassword: { enabled: true, disableSignUp: true }` **dan** pasang middleware Express fail-closed sebelum `toNodeHandler(auth)` yang menolak semua request ke `/api/auth/sign-up/*` dengan `403`.
  - Sediakan provisioning CLI/bootstrap admin terotorisasi (seperti `KSB_BOOTSTRAP_ADMIN_EMAIL=zeynnn1925@gmail.com` dengan initial password one-time / `KSB_ADMIN_BOOTSTRAP_TOKEN` atau CLI script aman) agar hanya admin pre-provisioned yang dapat dibuat, dan tetap jaga `operator_users` sinkron sebagai anchor RBAC.
- **Compatibility Impact:**
  - `/api/admin/auth/setup` di `tests/integration/securityHardening2B.test.ts` perlu tetap terdefinisi/teruji atau dimigrasikan secara eksplisit agar perilaku production startup guard (`validateAdminProductionStartup`) tetap fail-fast.
- **Required Tests:**
  - Penolakan `POST /api/auth/sign-up/email` (`403`/`404`).
  - Bootstrap pre-provisioned admin `zeynnn1925@gmail.com` dengan role `owner` berhasil tanpa membuka registrasi publik.
  - Production startup fail-fast menolak boot jika `BETTER_AUTH_SECRET` / `KSB_SESSION_SECRET` < 32 karakter atau tidak ada admin aktif maupun bootstrap secret yang valid.

---

### 3. Password Hashing and Verification
- **File Path & Relevant Functions:**
  - `server/auth.ts`: `hashPasscode()` (L110–114), `verifyPasscodeHash()` (L116–129), `verifyEnvPasscode()` (L131–142), `loginOperatorWithCredentials()` (L835, L861).
- **Current Behavior:**
  - Password/passcode di-hash menggunakan Node `crypto.scryptSync(plain, saltHex16Bytes, 64)` dengan format penyimpanan string `<32-hex-salt>:<128-hex-derived-key>`.
  - `loginOperatorWithCredentials()` dan `claimInitialAdminPasscode()` memanggil `.trim()` pada password (`String(password ?? '').trim()`).
  - Verifikasi menggunakan `crypto.timingSafeEqual`.
- **Security Risk:**
  1. **Format Hash Tidak Kompatibel dengan Better Auth:** Better Auth secara default memakai `@noble/hashes/scrypt` (atau `password.hash`/`password.verify` kustom). String `<32-hex-salt>:<128-hex-key>` dari Node `crypto.scryptSync` (dengan parameter N=16384, r=8, p=1 namun encoding hex salt 16-char vs 32-char) dapat memicu ketidakcocokan verifikasi bila disalin langsung tanpa verifikasi format/wrapper atau kontrol migrasi hash.
  2. **Password Trimming Mutation:** `.trim()` pada password secara diam-diam mengubah input password asli user, yang tidak sesuai praktik terbaik NIST SP 800-63B dan berbeda dengan Better Auth.
  3. **Password Policy Minimal:** Saat ini hanya memvalidasi panjang `8–128` karakter tanpa kebijakan minimum yang konsisten pada skema akun admin produksi.
- **Recommended Correction:**
  - Gunakan password hashing bawaan Better Auth (`scrypt` bawaan Better Auth) untuk seluruh akun baru (`account.password`).
  - Untuk akun legacy `operator_users` yang sudah ada: jalankan strategi **Controlled Hash Migration / Verification**:
    - Opsi 1 (Transparent Upgrade on Verified Legacy Login): jika user `operator_users` belum memiliki `ba_account` atau masih berformat legacy `salt:hex`, verifikasi sekali via `verifyPasscodeHash` pada server, lalu **langsung re-hash menggunakan Better Auth password hasher** ke `ba_account` (atau tandai `mustResetPassword` jika hash korup/invalid).
    - Opsi 2 (Controlled Reset): akun yang tidak dapat dimigrasi otomatis diwajibkan reset terkontrol oleh `owner` / CLI bootstrap.
  - Hentikan pemanggilan `.trim()` pada field `password` di Better Auth.
- **Compatibility Impact:**
  - Hash lama di `operator_users.password_hash` tidak hilang; tetap terbaca sebagai fallback read-only satu kali saat migrasi terkontrol atau saat dual-verify sebelum dihapus.
- **Required Tests:**
  - Verifikasi password baru menggunakan Better Auth hashing (`scrypt`), penolakan password salah dalam constant-time, penolakan password < 8 / > 128 karakter, dan uji migrasi/re-hash terkontrol dari format legacy `salt:hex` ke akun Better Auth tanpa merusak role/userId.

---

### 4. Session Creation, Validation, Expiry, and Revocation
- **File Path & Relevant Functions:**
  - `server/auth.ts`: `PERSISTENT_SESSION_TTL_MS` (24 jam, L18), `BROWSER_SESSION_TTL_MS` (12 jam, L19), `issueServerAdminSession()` (L185–226), `resolveAuthenticatedAdminActor()` (L228–325), `updateOperatorRoleTx()` (L1035–1121), `setOperatorActiveTx()` (L1123–1214), `revokeOperatorSessionsTx()` (L1216–1278).
  - `server/db/database.ts`: tabel `admin_sessions` (L355–361).
  - `server/db/migrations/phase4SqliteMigrations.ts`: penambahan kolom `operator_user_id`, `role_snapshot`, `session_version` (L65–84).
- **Current Behavior:**
  - Session token 32-byte random `base64url` disimpan sebagai `sha256Hex(token)` di `admin_sessions`.
  - Validasi setiap request admin mengecek `expires_at > nowISO`, lalu membaca `operator_users` untuk memastikan `is_active === 1` dan `session_version` cocok.
  - Perubahan role, deaktivasi akun, atau `revoke-sessions` menaikkan `session_version` dan menghapus row `admin_sessions`.
- **Security Risk:**
  1. **Tidak Ada Session Binding Metadata / Active Session List UI:** Tabel `admin_sessions` tidak menyimpan `ip_address`, `user_agent`, atau `amr` (Authentication Methods Reference — misal apakah MFA sudah terverifikasi).
  2. **Tidak Ada Tracking MFA Verification State pada Session Saat Passkey/Password Dipakai:** Tanpa klaim/state terverifikasi MFA pada session, endpoint sensitif atau login via metode alternatif berisiko menganggap session sudah memenuhi syarat MFA padahal MFA belum diverifikasi.
  3. **Absolute vs Idle Expiry & Session Rotation on Privilege/Auth Upgrade:** Saat user menyelesaikan verifikasi TOTP/Passkey atau mengubah password, session lama wajib dirotasi/direvokasi (`revokeOtherSessions`).
- **Recommended Correction:**
  - Pindahkan pengelolaan session cookie & tabel session inti ke Better Auth (`ba_session`: `token`, `expiresAt`, `ipAddress`, `userAgent`, `userId`) + kolom/tabel extension `ksb_session_assurance` (atau custom field session) yang mencatat `mfaVerifiedAt`, `authMethod` (`password+totp` / `passkey+totp` / `passkey`), dan `sessionVersionSnapshot`.
  - Sinkronkan `revokeOperatorSessionsTx`, `updateOperatorRoleTx`, dan `setOperatorActiveTx` untuk **secara atomik menghapus baris di `ba_session`** milik user terkait DAN menaikkan `operator_users.session_version`, sehingga pencabutan sesi langsung efektif seketika di seluruh request (`resolveAuthenticatedAdminActor`).
  - Terapkan rotasi/pencabutan sesi lama saat perubahan password, perubahan konfigurasi MFA, regenerasi recovery codes, atau revokasi passkey.
- **Compatibility Impact:**
  - `requireAdminAuth` di `server.ts` wajib membaca session Better Auth melalui `auth.api.getSession({ headers })` **lalu** memvalidasi status `operator_users` (`is_active`, `role`, `session_version`) dan status **MFA policy compliance** sebelum mengisi `req.adminActor`.
- **Required Tests:**
  - Session expiry (cookie/session kedaluwarsa ditolak `401`).
  - Immediate revocation saat `revoke-sessions`, perubahan role, atau deaktivasi akun diuji terhadap sesi Better Auth aktif.
  - Pencabutan sesi lain saat ganti password / regenerasi recovery code.

---

### 5. Cookie Configuration and CSRF Protection
- **File Path & Relevant Functions:**
  - `server.ts`: `ADMIN_SESSION_COOKIE = 'ksb_admin_session'` (L177), `buildAdminCookieFlags()` (L449–457), `setAdminSessionCookie()` (L459–471), `clearAdminSessionCookie()` (L473–479), `isSameOriginMutationAllowed()` (L481–532), `requireAdminAuth()` (L538–593).
- **Current Behavior:**
  - Di produksi (`IS_PROD = true`): cookie HTTPS memakai `; HttpOnly; Secure; SameSite=Strict` dan mengabaikan header spoof `Sec-Fetch-Site` / `X-KSB-Embedded`.
  - Di non-prod HTTPS (AI Studio preview iFrame): memakai `; HttpOnly; Secure; SameSite=None; Partitioned`.
  - Mutasi pada `/api/admin/*` (di bawah `requireAdminAuth`) memeriksa `isSameOriginMutationAllowed(req)` (validasi `Origin` / `Referer` + `X-Requested-With: KSB-CRM`).
- **Security Risk:**
  1. **Pre-Auth Routes Tidak Melewati `isSameOriginMutationAllowed`:** `POST /api/admin/auth/login` dan `POST /api/admin/auth/setup` didaftarkan **sebelum** `adminRouter.use(requireAdminAuth)` sehingga tidak melewati cek CSRF custom (`Origin`/`X-Requested-With`). Login CSRF (memaksa browser admin login ke akun penyerang) belum terblokir di `/auth/login`.
  2. **Ketidaksinkronan Cookie Flags Better Auth di Preview iFrame vs Production:** Secara default Better Auth menggunakan `SameSite=Lax`. Di dalam AI Studio Preview (`<iframe>`), `SameSite=Lax` akan ditolak browser untuk request cookie lintas-frame kecuali menggunakan `SameSite=None; Secure; Partitioned` saat non-prod HTTPS, sementara di produksi wajib `SameSite=Strict; Secure; HttpOnly`!
  3. **Passkey Origin & RP ID Validation:** WebAuthn wajib mencocokkan `rpID` dan `origin` secara ketat terhadap domain yang terkonfigurasi (`BETTER_AUTH_URL` / `PUBLIC_BASE_URL`) dan menolak origin asing.
- **Recommended Correction:**
  - Konfigurasikan Better Auth `advanced`:
    - `useSecureCookies`: aktif di production/HTTPS.
    - `defaultCookieAttributes`: `{ httpOnly: true, secure: true/dynamic, sameSite: IS_PROD ? 'strict' : 'none', partitioned: !IS_PROD }`, dengan prefix cookie spesifik KSB (mis. `ksb_auth`).
    - `trustedOrigins`: daftar strict origin yang diizinkan (`BETTER_AUTH_URL`, `PUBLIC_BASE_URL`, dan saat `!IS_PROD` origin preview lokal yang valid — **tidak pernah wildcard `*`**).
  - Pasang guard `isSameOriginMutationAllowed` (validasi `Origin`/`Referer`) pada seluruh mutasi `/api/auth/*` (POST/PATCH/DELETE) sebelum diteruskan ke `toNodeHandler(auth)` agar terlindung dari Login-CSRF dan 2FA/Passkey-CSRF.
- **Compatibility Impact:**
  - Test `securityHardening2B.test.ts` yang memverifikasi `SameSite=Strict; Secure; HttpOnly` di prod HTTPS dan `SameSite=None; Secure; Partitioned` di dev HTTPS serta penolakan cross-origin `Origin`/`Referer` tetap harus lulus 100%.
- **Required Tests:**
  - Verifikasi atribut cookie Better Auth (`HttpOnly`, `Secure`, `SameSite=Strict` di prod, `SameSite=None; Partitioned` di preview HTTPS).
  - Penolakan mutasi `/api/auth/*` dan `/api/admin/*` dari `Origin` atau `Referer` lintas-domain (`403`).
  - Penolakan callback/registration WebAuthn dari untrusted origin.

---

### 6. Login Rate Limiting and Trusted Proxy Configuration
- **File Path & Relevant Functions:**
  - `server/security/rateLimiter.ts`: `SlidingWindowRateLimiter` (L7–73), `AuthLockoutLimiter` (L87–191).
  - `server/security/startupConfig.ts`: `resolveTrustProxyConfig()` (L3–21).
  - `server.ts`: `adminLoginLockouts`, `adminSetupLockouts`, `adminChangePassLockouts` (L231–248), `getClientIp()` (L418–420), `isHttpsRequest()` (L422–428), login lockout check (L1449–1525).
- **Current Behavior:**
  - `resolveTrustProxyConfig()` default `1` (1 hop GFE/Cloud Run) saat runtime dan `false` saat `VITEST`/`test`.
  - `AuthLockoutLimiter` memblokir IP selama 15 menit setelah 5 kegagalan dalam window 1 menit, menggunakan `Map` di memori proses Node.js (`maxEntries = 10_000`).
  - `isHttpsRequest(req)` memeriksa `req.secure || fwdProto === 'https'` langsung dari header `x-forwarded-proto`.
- **Security Risk:**
  1. **In-Memory Rate Limit Tidak Shared Antar Instance Cloud Run:** Pada multi-instance Cloud Run, penyerang dapat mencoba `5 × N` kali percobaan brute force di `N` container sebelum terkunci, dan state lockout hilang saat instance scale-down/restart.
  2. **Keying Hanya Berdasarkan IP (`getClientIp(req)`):** Penyerang dengan botnet multi-IP dapat menebak password 1 email tanpa memicu IP lockout, dan sebaliknya 1 IP kantor/NAT yang gagal dapat mengunci semua admin lain.
  3. **Spoofing `x-forwarded-proto` Saat `trustProxy = false`:** `isHttpsRequest` di `server.ts` L423–427 membaca `req.header('x-forwarded-proto')` secara manual meskipun `trustProxy` diset `false` (Express sudah mengatur `req.protocol` / `req.secure` berdasarkan `trust proxy`; membaca header mentah saat untrusted proxy memberi celah downgrade/spoof logika cookie di lingkungan non-proxy).
  4. **Missing Dedicated Rate Limit pada TOTP, Recovery Code & Passkey Endpoints:** Better Auth memiliki default rate limit (`/two-factor/*` 3 req/10s), namun perlu dipastikan penyimpanan rate limit memakai **database storage** (`rateLimit.storage: 'database'`) dan terhubung ke KSB Sentinel alert!
- **Recommended Correction:**
  - Aktifkan `rateLimit: { enabled: true, storage: 'database', modelName: 'ba_rate_limit', customRules: ... }` di Better Auth agar seluruh endpoint auth (`/sign-in/email`, `/two-factor/*`, `/passkey/*`, `/change-password`) berbagi counter secara persisten di SQLite/PostgreSQL.
  - Tambahkan rate limit komposit (**IP + normalized email hash**) serta lockout logging ke `sentinel_security_alerts` (`brute_force`, `suspicious_login`).
  - Perbaiki `isHttpsRequest(req)` agar hanya mempercayai `x-forwarded-proto` jika `app.get('trust proxy')` aktif (atau gunakan `req.secure` yang sudah divalidasi Express `trust proxy`).
- **Compatibility Impact:**
  - Tabel baru `ba_rate_limit` dibutuhkan di SQLite & target Postgres (`postgresTargetSchema.ts` / migrasi Phase 5X). Test `securityHardening2B.test.ts` tetap harus memicu `429` setelah 5 kali gagal.
- **Required Tests:**
  - Brute-force lockout `429` pada login Email+Password, verifikasi TOTP (`/two-factor/verify-totp`), recovery code (`/two-factor/verify-backup-code`), dan change-password.
  - Uji persisten rate limit antar instance app (2 instance `createApp()` berbagi DB SQLite yang sama).
  - Verifikasi spoof `X-Forwarded-For` diabaikan saat `trustProxy: false` dan dihormati hanya 1 hop saat `trustProxy: 1`.

---

### 7. Existing RBAC and Permission Middleware
- **File Path & Relevant Functions:**
  - `server/security/rbacPolicy.ts`: `ALL_RBAC_ROLES` (6 role, L50–57), `ALL_RBAC_PERMISSIONS` (15 izin, L59–75), `CANDIDATE_ROLE_PERMISSIONS` (L86–124), `isOperatorSessionValid()` (L126–141), `assertAuthorized()` (L155–210), `assertRoleAssignmentAllowed()` (L226–268).
  - `server.ts`: `requireAdminAuth` (L538–593), `requirePermission()` (L595–642), `assertReqPermission()` (L644–682), `/api/admin/operators*` (L1575–1704).
- **Current Behavior:**
  - RBAC KSB memisahkan 6 role (`owner`, `administrator`, `finance`, `customer_service`, `operations`, `technician`) dengan least-privilege matrix ketat (mis. hanya `owner` & `finance` yang bisa `orders.refund_approve`; hanya `owner` yang bisa `backups.manage` atau memodifikasi role `owner`; `technician` diblokir dari panel admin dan hanya memakai `/api/tech/*`).
  - Setiap pelanggaran RBAC mencatat `RBAC_ACCESS_DENIED` di `audit_events` dan `sentinel_security_alerts` (`privilege_escalation` atau `unauthorized_access`).
- **Security Risk:**
  1. **Risiko Penggantian atau Duplikasi Role oleh Plugin Better Auth Admin:** Menggunakan `admin()` plugin Better Auth berisiko menimpa/membypass matrix 6 role & 15 izin KSB atau aturan `OWNER_PROTECTED` / `SELF_ROLE_MODIFICATION_FORBIDDEN`.
  2. **Role Sync Drift:** Jika `ba_user` memiliki kolom `role` terpisah dari `operator_users.role`, ketidaksinkronan dapat menimbulkan celah otorisasi.
  3. **Passkey/MFA Enrollment vs Role Sensitivity:** Role berkekuatan tinggi (`owner`, `administrator`, `finance`) wajib mematuhi kebijakan MFA tanpa celah bypass dari perubahan metode auth.
- **Recommended Correction:**
  - **Jangan gunakan Better Auth `admin()` plugin** untuk RBAC bisnis. Jadikan **`operator_users` + `server/security/rbacPolicy.ts` sebagai satu-satunya source of truth** otorisasi bisnis.
  - Hubungkan `ba_user.id` ↔ `operator_users.auth_user_id` (relasi 1:1 opsional/unique) dan selalu resolve `role`, `is_active`, `session_version` dari `operator_users` di `requireAdminAuth`.
  - Pertahankan 100% seluruh endpoint `/api/admin/operators*`, `assertRoleAssignmentAllowed`, dan `requirePermission`.
- **Compatibility Impact:**
  - Zero breaking change pada seluruh 15 permission, endpoint bisnis, data masking financial (`orders.view_financials`), dan Portal Teknisi (`/api/tech/*`).
- **Required Tests:**
  - Seluruh matriks `phase4RbacAuth.test.ts` (6 role, anti-escalation `PRIVILEGE_ESCALATION_BLOCKED`, `SELF_ROLE_MODIFICATION_FORBIDDEN`, `OWNER_PROTECTED`, technician portal block `401/403`, immediate revocation).

---

### 8. Audit Logging and Immutable Audit Events
- **File Path & Relevant Functions:**
  - `server/db/database.ts`: tabel `audit_events` (L129–138, 202–216) + trigger `trg_audit_events_prevent_update` & `trg_audit_events_prevent_delete` (L534–544).
  - `server/auth.ts`: `recordRbacSecurityAuditEvent()` (L788–817).
  - `server/sentinel/securityDetector.ts`: `recordSecurityAlert()` (L114–177) & `sentinelStore.ts`: `appendSentinelAuditTrail()`.
  - `server/security/logger.ts`: `redactSensitive()`.
  - `server/db/migrations/postgresTargetSchema.ts`: `audit_events` CHECK `('order', 'tariff', 'customer', 'technician', 'system', 'rbac', 'rbac_security')` (L225).
- **Current Behavior:**
  - Tabel `audit_events` bersifat append-only di tingkat engine SQLite via trigger `BEFORE UPDATE` & `BEFORE DELETE`.
  - Di SQLite `audit_events.entity_type` hanya mengizinkan `('order', 'tariff', 'customer', 'technician', 'system')`, sehingga `recordRbacSecurityAuditEvent` menulis `entity_type = 'system'`.
  - Kejadian auth dicatat sebagai `CLAIM_ADMIN_PASSCODE`, `ADMIN_LOGIN`, `CHANGE_ADMIN_PASSCODE`, `ADMIN_LOGOUT`, dan `RBAC_*`.
- **Security Risk:**
  1. **Belum Ada Audit Event Khusus MFA & Passkey:** Aktivasi TOTP, gagal verifikasi TOTP, penggunaan/regenerasi recovery code, pendaftaran passkey, autentikasi passkey, dan pencabutan passkey belum tercatat dalam `audit_events` dan `sentinel_security_alerts`.
  2. **Potensi Kebocoran Token/Secret ke Log:** Jika payload auth hook Better Auth dicatat mentah ke audit/log tanpa `redactSensitive` / `sanitizeEvidenceObject`, secret TOTP, recovery code plaintext, atau session token bisa bocor.
  3. **SQLite vs Postgres Entity Type Drift:** `postgresTargetSchema.ts` mengizinkan `'rbac'` dan `'rbac_security'`, sedangkan SQLite `audit_events` belum (semua masih pakai `'system'`).
- **Recommended Correction:**
  - Pasang Better Auth `databaseHooks` / `hooks.after` untuk memancarkan event terstruktur ke `audit_events` (`entity_type = 'system'`, tetap kompatibel dengan trigger DB-03 SQLite) dan ke `sentinel_security_alerts` (`brute_force`, `suspicious_login`, `unauthorized_access`, `csrf_session_abuse`) **setelah disanitasi** (tidak pernah mencatat password, token, secret TOTP, maupun recovery codes).
  - Tambahkan action audit: `AUTH_LOGIN_SUCCESS`, `AUTH_LOGIN_FAILED`, `AUTH_LOGOUT`, `AUTH_MFA_ENROLL_STARTED`, `AUTH_MFA_ENABLED`, `AUTH_MFA_VERIFIED`, `AUTH_MFA_FAILED`, `AUTH_MFA_RECOVERY_USED`, `AUTH_MFA_RECOVERY_REGENERATED`, `AUTH_PASSKEY_REGISTERED`, `AUTH_PASSKEY_REVOKED`, `AUTH_PASSKEY_LOGIN`, `AUTH_PASSWORD_CHANGED`.
- **Compatibility Impact:**
  - Tidak mengubah tabel atau trigger `audit_events` yang sudah ada (menjaga DB-03 tetap 100% utuh).
- **Required Tests:**
  - Verifikasi bahwa trigger `DB-03` tetap menolak `UPDATE`/`DELETE` pada `audit_events`.
  - Verifikasi setiap alur auth/MFA/passkey menghasilkan entri `audit_events` yang bebas dari secret/password/TOTP URI/recovery code plaintext.

---

### 9. Google OAuth and Google Sheets Integration
- **File Path & Relevant Functions:**
  - `src/lib/googleAuth.ts`: `SCOPES` (L12–18), `googleSignIn()` (L159–205), `getAccessToken()` (L207–214), `logout()` (L221–231).
  - `server/integrations/googleSheetsMirror.ts`: `parseServiceAccountCreds()` (L56–82), `getServiceAccountAccessToken()` (L127–181), `processSheetsQueueTick()` (sync worker).
  - `server.ts`: route `/api/admin/sheets-mirror/*`, `/api/admin/sheets/import-orders`, dan header CSP `script-src`, `connect-src`, `frame-src` untuk `accounts.google.com` & `sheets.googleapis.com` (L374, L384).
- **Current Behavior:**
  - Google OAuth di browser menggunakan Google Identity Services (`gis/client`) **secara terpisah** dari sesi login CRM Admin, menyimpan token akses Google Workspace hanya di memori JS (`cachedAccessToken`) dengan scope minimal (`openid`, `email`, `profile`, `drive.metadata.readonly`, `spreadsheets`).
  - Google Sheets Mirror di backend memakai Service Account RS256 untuk mirror satu arah ke spreadsheet target `KSB_SHEETS_SPREADSHEET_ID`.
- **Security Risk:**
  1. **Risiko Cross-Contamination Jika Better Auth Mengaktifkan `socialProviders.google`:** Jika Better Auth ikut mengkonfigurasi Google OAuth client atau memakai path/cookie yang bertabrakan dengan GIS client, atau mencoba mengubah CSP / `firebase-applet-config.json`, integrasi Google Sheets yang sudah diverifikasi bisa terganggu atau token Workspace bisa disalahartikan sebagai admin login.
  2. **Risiko Regresi CSP:** Mengubah header CSP `/admin` tanpa mempertahankan `https://accounts.google.com/gsi/client`, `https://www.googleapis.com`, dan `https://sheets.googleapis.com` akan mematahkan Google Sheets sync manual.
- **Recommended Correction:**
  - **Isolasi Total:** Jangan aktifkan `socialProviders.google` di Better Auth. Google Identity Services (`src/lib/googleAuth.ts`) dan `googleSheetsMirror.ts` **tidak boleh disentuh**, tidak mengubah scope, client ID, spreadsheet ID, maupun struktur sheet.
  - Login admin tetap eksklusif memakai Better Auth Credential (Email+Password+TOTP) dan Passkey (WebAuthn), terpisah sepenuhnya dari token Google Workspace di browser.
  - Pertahankan seluruh directive CSP Google pada route `/` dan `/admin`.
- **Compatibility Impact:**
  - Nol perubahan pada alur Google Sheets & OAuth Workspace yang sudah terverifikasi.
- **Required Tests:**
  - Test `tests/db/immutabilityAndBackupSecurity.test.ts` (uji `SCOPES` minimal) dan `tests/integration/googleSheetsMirror.test.ts` tetap lulus tanpa modifikasi.
  - Uji header CSP `/admin` tetap mengizinkan `accounts.google.com`, `googleapis.com`, dan `sheets.googleapis.com`.

---

### 10. SQLite Schema and Existing Migrations
- **File Path & Relevant Functions:**
  - `server/db/database.ts`: `MIGRATIONS` (001–008, L55–605), `getDb()` (L794–819).
  - `server/db/migrationEngine.ts`: `isProtectedLivePreviewPath()` (L37–42), `assertNotActiveLivePreviewDb()` (L44–58), `runCheckedMigrations()` (L115–245).
  - `server/db/migrations/phase3SqliteMigrations.ts`: `009–012`.
  - `server/db/migrations/phase4SqliteMigrations.ts`: `013_rbac_operator_users` (L9–108), `014_reporting_and_audit_indexes` (L33–52).
  - `server/db/migrations/postgresTargetSchema.ts`: DDL target PostgreSQL 16 (L10–437).
- **Current Behavior:**
  - `database.ts` L809–814 hanya menjalankan `bootstrapPhase4Schema(db)` apabila `KSB_ENABLE_PHASE4_MIGRATIONS === '1'` **DAN** `!isProtectedLivePreviewPath(dbPath)` (path tidak di dalam `./3000/`).
  - Pemeriksaan live DB `/app/applet/3000/ksb_ops.sqlite` membuktikan bahwa tabel saat ini adalah `001–008` + tabel sentinel? (Catatan: bahkan `operator_users` belum terbuat di `3000/ksb_ops.sqlite`).
  - `server/db/backup.ts` L573–580 memblokir key top-level sensitif (`admin_passcode_hash`, `operator_users`, `admin_sessions`) dari file backup agar kredensial tidak bocor lewat export JSON.
- **Security Risk:**
  1. **Risiko CLI `npx auth migrate` Destruktif terhadap DB Preview / Migration Checksum:** Menjalankan CLI migrasi otomatis Better Auth langsung pada SQLite bisa melewati `schema_migrations`, mengabaikan `isProtectedLivePreviewPath()`, atau tidak tercatat pada target schema Postgres (`postgresTargetSchema.ts`).
  2. **Risiko Kebocoran Kolom/Tabel Auth Baru di Backup (`server/db/backup.ts`):** `verifyBackupBundle` memeriksa key terlarang lama (`operator_users`, `admin_sessions`), tetapi belum memasukkan key tabel auth baru (`ba_user`, `ba_session`, `ba_account`, `ba_two_factor`, `ba_passkey`) ke daftar larangan kebocoran secret.
  3. **Kompatibilitas PostgreSQL 16 (Jalur A):** Jika nama tabel/kolom Better Auth dibuat berbeda antara SQLite dan Postgres, adapter Postgres (`pg`) pada fase berikutnya akan rusak.
- **Recommended Correction:**
  - Gunakan **migrasi SQL aditif deterministik yang dikelola di repo** (`015_better_auth_hybrid_schema` pada SQLite migration & DDL padanan pada `postgresTargetSchema.ts` saat user menyetujui perubahan skema Postgres) — **jangan biarkan Better Auth CLI memodifikasi DB preview `3000/` secara otomatis**.
  - Tetapkan prefix tabel eksplisit dan portabel (`ba_user`, `ba_session`, `ba_account`, `ba_verification`, `ba_two_factor`, `ba_passkey`, `ba_rate_limit`) via opsi `modelName` di konfigurasi Better Auth sehingga identik di SQLite maupun PostgreSQL 16 (`TEXT`, `INTEGER`/`BOOLEAN`, `TIMESTAMP`/`TEXT`).
  - Tambahkan tabel auth baru ke `forbiddenTopKeys` di `server/db/backup.ts` (`verifyBackupBundle`) agar secret TOTP/password hash/passkey private metadata tidak pernah terekspor ke backup JSON.
- **Compatibility Impact:**
  - Membutuhkan kejelasan mekanisme penyimpanan auth saat running di DB isolated/test/staging vs aturan proteksi `3000/` (di preview `3000/`, auth metadata tidak boleh di-reset; perubahan skema aditif hanya dilakukan sesuai aturan migrasi aman & persetujuan user sebelum menyentuh `3000/`).
- **Required Tests:**
  - Uji idempotensi migrasi `015` (precondition, postcondition, `PRAGMA integrity_check = ok`, `PRAGMA foreign_key_check` kosong).
  - Uji `verifyBackupBundle()` menolak bundle yang menyisipkan `ba_account`, `ba_two_factor`, `ba_session`, atau `passkey`.

---

### 11. Express 4 Middleware Ordering
- **File Path & Relevant Functions:**
  - `server.ts`: `createApp()` (L203–3037):
    1. L226–227: `app.disable('x-powered-by')`, `app.set('trust proxy', trustProxy)`
    2. L228: `app.use(requestCorrelationMiddleware)`
    3. L229: `app.use(express.json({ limit: '3mb' }))`
    4. L300–351: Sentinel HTTP metrics & SQLi probe filter (`detectSqlInjectionInRequest`)
    5. L354–416: Global Security Headers & route-scoped CSP
    6. L779–801: `/api/health`, `/api/ready`
    7. L806–1018: `/api/public/*`
    8. L1023–1107: `/api/webhooks/leads`
    9. L1112–1387: `/api/tech/*`
    10. L1392–2937: `/api/admin/*` (`requireAdminAuth` di L1534)
    11. L2946–3023: Unknown `/api` 404 & centralized error handler
    12. L3042–3100: Vite dev middleware / `dist` static serving & entry HTML
- **Current Behavior:**
  - `express.json({ limit: '3mb' })` dipasang secara global di L229 sebelum router mana pun.
  - Security headers dan `requestCorrelationMiddleware` dipasang di level `app`.
- **Security Risk:**
  1. **Express 4 Stream Consumption Bug dengan Better Auth:** Jika `toNodeHandler(auth)` dari `better-auth/node` dipasang **setelah** `app.use(express.json())`, Express sudah mengonsumsi body stream `req`, menyebabkan request handler Better Auth (`/api/auth/sign-in/email`, `/api/auth/two-factor/*`, `/api/auth/passkey/*`) gagal membaca body atau hang/error.
  2. **Bypass Filter Keamanan jika `/api/auth/*` Dipasang Sebelum Security Headers:** Jika `toNodeHandler(auth)` ditaruh di posisi L229 tanpa memindahkan Security Headers & Correlation ID ke atasnya, endpoint `/api/auth/*` akan kehilangan `X-Frame-Options: DENY`, `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `X-Request-Id`, dan pengecekan Origin/CSRF!
- **Recommended Correction:**
  - Susun ulang urutan middleware Express 4 di `server.ts` secara presisi:
    1. `app.disable('x-powered-by')` + `app.set('trust proxy', trustProxy)`
    2. `requestCorrelationMiddleware`
    3. Global Security Headers & route-scoped CSP + `Cache-Control: no-store` untuk `/api/auth/*`, `/api/admin/*`, `/api/tech/*` (tidak membaca `req.body`, aman dijalankan sebelum body parser)
    4. Guard khusus `/api/auth/*` (sebelum `toNodeHandler` & sebelum `express.json()`):
       - HTTP metrics & `detectSqlInjectionInRequest(req)` pada `req.query`
       - **Hard-block `/api/auth/sign-up/*`** (`403 Forbidden`)
       - **Same-Origin / CSRF Origin-Referer verification** untuk semua mutasi (`POST`, `PUT`, `PATCH`, `DELETE`) ke `/api/auth/*`
       - Rate limit / lockout pre-check
    5. `app.all('/api/auth/*', toNodeHandler(auth))` (langsung menangani stream raw request Better Auth)
    6. `app.use(express.json({ limit: '3mb' }))` (untuk semua route Express non-Better-Auth)
    7. SQLi body scanner + `/api/health`, `/api/ready`, `/api/public`, `/api/webhooks`, `/api/tech`, `/api/admin`
- **Compatibility Impact:**
  - Tidak mengubah path maupun perilaku endpoint `/api/public/*`, `/api/webhooks/*`, `/api/tech/*`, `/api/admin/*`, maupun Vite dev middleware.
- **Required Tests:**
  - Verifikasi `POST /api/auth/sign-in/email`, `POST /api/auth/two-factor/*`, dan endpoint passkey menerima payload JSON normal tanpa stream hang (`express.json()` tidak mendahului `toNodeHandler`).
  - Verifikasi response `/api/auth/*` tetap memiliki header `Cache-Control: no-store`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, dan `X-Request-Id`.

---

### 12. Existing Tests and CI Pipeline
- **File Path & Relevant Functions:**
  - `.github/workflows/ci.yml` (L1–34): Node 22, `npm ci`, `npm run lint`, `npm run build`, `npm test`.
  - `package.json`: Vite 8, TypeScript 7 (`tsc --noEmit`), Vitest 5 (26 test files, 89 tests), `scripts/build-server.mjs` (`esbuild` dengan `packages: 'external'`, `target: 'node22'`, `format: 'esm'`).
  - `Dockerfile`: multi-stage build `node:22-slim`, `COPY package.json package-lock.json ./`, `RUN npm ci`.
- **Current Behavior:**
  - Semua 26 file test (89 tests) saat ini lulus di `vitest run` (`environment: 'node'`).
  - **Temuan Kritis Repo:** File `package-lock.json` **tidak ada di root workspace** (`bun.lock` ada), padahal baik `.github/workflows/ci.yml` maupun `Dockerfile` memanggil `npm ci`.
  - `scripts/build-server.mjs` membundle `server.ts` dengan `packages: 'external'`, sehingga dependensi npm baru (`better-auth`, `@better-auth/passkey`) harus ada di `dependencies` (bukan `devDependencies`) di `package.json` agar ikut terpasang di stage runtime `Dockerfile` (`npm ci --omit=dev`).
- **Security Risk:**
  1. **CI & Docker Build Failure Risk:** Tanpa `package-lock.json` yang sinkron setelah instalasi `better-auth` dan `@better-auth/passkey`, `npm ci` di GitHub Actions dan Docker build akan gagal.
  2. **Better Auth Native/Runtime Dependency Check:** Menggunakan `better-auth` dengan `node:sqlite` (`DatabaseSync` bawaan Node 22) menghindari kompilasi native C++ `better-sqlite3` di `node:22-slim`, menjaga image produksi tetap ramping dan deterministik.
- **Recommended Correction:**
  - Setelah mendapat persetujuan menuju Stage B, instal `better-auth` dan `@better-auth/passkey` (versi stabil non-beta `1.7.30`) ke `dependencies` via `install_applet_package` agar `package.json` dan lockfile tetap valid, serta pastikan `package-lock.json` ada sebelum push ke GitHub CI / Cloud Build.
  - Pertahankan `node:sqlite` (`DatabaseSync`) sebagai driver SQLite untuk Better Auth (atau dialect wrapper ringan yang terbukti ter-kompilasi di TypeScript 7 & `node:22`).
- **Compatibility Impact:**
  - Seluruh test lama (`tests/unit/*`, `tests/integration/*`, `tests/db/*`) harus tetap hijau bersama tambahan suite uji khusus Better Auth Hybrid Auth (email/password, TOTP, recovery codes, passkey, anti-bypass MFA, rate limit, CSRF, RBAC, session revocation).
- **Required Tests:**
  - `npx tsc --noEmit` (`npm run lint`)
  - `npm run build` (`vite build` + `dist-server/server.mjs`)
  - `npm test` (`vitest run` mencakup 89 tes existing + seluruh tes Stage F auth/MFA/passkey).
