import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';

dotenv.config();

interface RawStudent {
  noUrut: number;
  nomorPeserta: string;
  nisn: string;
  nama: string;
  ttl: string;
  bahasaIndonesia: number;
  bahasaIndonesiaPredikat: 'Istimewa' | 'Baik' | 'Memadai' | 'Kurang';
  bahasaInggris: number;
  bahasaInggrisPredikat: 'Istimewa' | 'Baik' | 'Memadai' | 'Kurang';
  matematika: number;
  matematikaPredikat: 'Istimewa' | 'Baik' | 'Memadai' | 'Kurang';
  pilihan1Mapel: string;
  pilihan1Nilai: number;
  pilihan1Predikat: 'Istimewa' | 'Baik' | 'Memadai' | 'Kurang';
  pilihan2Mapel: string;
  pilihan2Nilai: number;
  pilihan2Predikat: 'Istimewa' | 'Baik' | 'Memadai' | 'Kurang';
  keterangan: string;
}

interface StudentWithAvg extends RawStudent {
  rataRata: number;
}

interface TokenPayload {
  sub: string;
  username: string;
  role: 'guru';
  exp: number;
}

interface ClaimedCredential {
  username: string;
  saltHex: string;
  hashHex: string;
}

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const DEFAULT_USERNAME = (process.env.TEACHER_USERNAME || 'guru').trim().toLowerCase() || 'guru';

// One-time claimed fallback credential (hashed via scrypt, kept in server memory).
// Any configured process.env.TEACHER_ACCESS_CODE always takes precedence over this.
let claimedCredential: ClaimedCredential | null = null;
let claimInProgress = false;

// Lightweight IP rate limiter for login attempts
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_ATTEMPTS = 10;
const failedAttempts = new Map<string, { count: number; resetAt: number }>();

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function isRateLimited(ip: string): boolean {
  const entry = failedAttempts.get(ip);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    failedAttempts.delete(ip);
    return false;
  }
  return entry.count >= MAX_FAILED_ATTEMPTS;
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    failedAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearFailedAttempts(ip: string): void {
  failedAttempts.delete(ip);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function safeEqualStrings(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hb = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(ha, hb);
}

function hashPasscode(passcode: string): Promise<{ saltHex: string; hashHex: string }> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16);
    crypto.scrypt(passcode, salt, 64, (err, derived) => {
      if (err) return reject(err);
      resolve({ saltHex: salt.toString('hex'), hashHex: derived.toString('hex') });
    });
  });
}

function verifyScrypt(passcode: string, saltHex: string, expectedHashHex: string): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const salt = Buffer.from(saltHex, 'hex');
    const expected = Buffer.from(expectedHashHex, 'hex');
    crypto.scrypt(passcode, salt, 64, (err, derived) => {
      if (err) return reject(err);
      if (derived.length !== expected.length) return resolve(false);
      resolve(crypto.timingSafeEqual(derived, expected));
    });
  });
}

function signToken(payload: TokenPayload): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed || parsed.role !== 'guru' || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function getEnvPasscode(): string {
  return (process.env.TEACHER_ACCESS_CODE || '').trim();
}

function getAuthStatus() {
  const envCode = getEnvPasscode();
  if (envCode.length > 0) {
    return { configured: true as const, source: 'env' as const, username: DEFAULT_USERNAME };
  }
  if (claimedCredential) {
    return {
      configured: true as const,
      source: 'claimed' as const,
      username: claimedCredential.username,
    };
  }
  return { configured: false as const, source: 'unconfigured' as const, username: DEFAULT_USERNAME };
}

function loadDataset(): { students: StudentWithAvg[]; meta: Record<string, unknown> } {
  const rawPath = path.resolve(process.cwd(), 'src', 'data', 'dkhtkaRaw.json');
  const parsed = JSON.parse(fs.readFileSync(rawPath, 'utf8')) as RawStudent[];
  const students: StudentWithAvg[] = parsed.map((row) => ({
    ...row,
    rataRata: round2(
      (row.bahasaIndonesia +
        row.bahasaInggris +
        row.matematika +
        row.pilihan1Nilai +
        row.pilihan2Nilai) /
        5
    ),
  }));

  const total = students.length;
  let sumBI = 0;
  let sumBE = 0;
  let sumMat = 0;
  let sumAvg = 0;
  let maxAvg = -Infinity;
  let minAvg = Infinity;
  const mapelSums: Record<string, { total: number; count: number }> = {};

  for (const s of students) {
    sumBI += s.bahasaIndonesia;
    sumBE += s.bahasaInggris;
    sumMat += s.matematika;
    sumAvg += s.rataRata;
    if (s.rataRata > maxAvg) maxAvg = s.rataRata;
    if (s.rataRata < minAvg) minAvg = s.rataRata;
    if (!mapelSums[s.pilihan1Mapel]) mapelSums[s.pilihan1Mapel] = { total: 0, count: 0 };
    mapelSums[s.pilihan1Mapel].total += s.pilihan1Nilai;
    mapelSums[s.pilihan1Mapel].count += 1;
    if (!mapelSums[s.pilihan2Mapel]) mapelSums[s.pilihan2Mapel] = { total: 0, count: 0 };
    mapelSums[s.pilihan2Mapel].total += s.pilihan2Nilai;
    mapelSums[s.pilihan2Mapel].count += 1;
  }

  const avgPilihanMapel: Record<string, number> = {};
  for (const [k, v] of Object.entries(mapelSums)) {
    avgPilihanMapel[k] = round2(v.total / v.count);
  }

  const sortedTotals = students
    .map((s) =>
      round2(
        s.bahasaIndonesia +
          s.bahasaInggris +
          s.matematika +
          s.pilihan1Nilai +
          s.pilihan2Nilai
      )
    )
    .sort((a, b) => b - a);

  const meta = {
    npsn: '20535465',
    namaSekolah: 'SMA NEGERI 2 PASURUAN',
    provinsi: '05 - JAWA TIMUR',
    kotaKabupaten: '07 - KOTA PASURUAN',
    kepalaSekolah: 'TRISNURINI TANTRIANINGRUM, S.Pd., M.M.',
    nipKepalaSekolah: '196703241990032001',
    totalPeserta: total,
    avgBahasaIndonesia: total ? round2(sumBI / total) : 0,
    avgBahasaInggris: total ? round2(sumBE / total) : 0,
    avgMatematika: total ? round2(sumMat / total) : 0,
    avgKeseluruhan: total ? round2(sumAvg / total) : 0,
    maxRataRata: total ? round2(maxAvg) : 0,
    minRataRata: total ? round2(minAvg) : 0,
    avgPilihanMapel,
    sortedTotals,
    printedAt: 'Rabu, 23 Desember 2026 Jam 14:38:56',
    syncedAt: 'Sumber Resmi DKHTKA PDF',
    syncedBy: 'shared_guru_server',
  };

  return { students, meta };
}

let cachedDataset: { students: StudentWithAvg[]; meta: Record<string, unknown> } | null = null;
function getDataset() {
  if (!cachedDataset) {
    cachedDataset = loadDataset();
  }
  return cachedDataset;
}

function requireGuruBearer(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi Guru tidak valid. Silakan masuk kembali.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Token sesi Guru sudah kedaluwarsa. Silakan masuk ulang.' });
    return;
  }
  (req as Request & { guruSession?: TokenPayload }).guruSession = payload;
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/guru/status', (_req: Request, res: Response) => {
    res.json(getAuthStatus());
  });

  // One-time first-run setup when TEACHER_ACCESS_CODE env secret is not set yet
  app.post('/api/guru/setup', async (req: Request, res: Response) => {
    if (getEnvPasscode().length > 0 || claimedCredential || claimInProgress) {
      res.status(409).json({
        error: 'Akun Guru bersama sudah dikonfigurasi dan tidak dapat diatur ulang dari form ini.',
      });
      return;
    }

    const body = req.body as { username?: unknown; passcode?: unknown };
    const username =
      typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
    const passcode = typeof body?.passcode === 'string' ? body.passcode.trim() : '';

    if (username.length < 3 || username.length > 40 || !/^[a-z0-9._\-]+$/.test(username)) {
      res.status(400).json({
        error: 'Username harus 3-40 karakter (huruf kecil, angka, titik, atau tanda hubung).',
      });
      return;
    }
    if (passcode.length < 6 || passcode.length > 80) {
      res.status(400).json({
        error: 'Kode akses / password minimal 6 karakter dan maksimal 80 karakter.',
      });
      return;
    }

    claimInProgress = true;
    try {
      const { saltHex, hashHex } = await hashPasscode(passcode);
      claimedCredential = { username, saltHex, hashHex };
      const payload: TokenPayload = {
        sub: `guru_shared_${username}`,
        username,
        role: 'guru',
        exp: Date.now() + TOKEN_TTL_MS,
      };
      const token = signToken(payload);
      res.status(201).json({
        token,
        user: {
          uid: payload.sub,
          email: `${username}@akun-bersama`,
          displayName: `Guru SMAN 2 Pasuruan (${username})`,
          role: 'guru',
        },
      });
    } catch {
      res.status(500).json({ error: 'Gagal menyimpan konfigurasi akun Guru.' });
    } finally {
      claimInProgress = false;
    }
  });

  app.post('/api/guru/login', async (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
      res.status(429).json({
        error: 'Terlalu banyak percobaan login gagal. Silakan tunggu 15 menit lalu coba lagi.',
      });
      return;
    }

    const status = getAuthStatus();
    if (!status.configured) {
      res.status(503).json({
        error: 'Akun Guru bersama belum diatur. Silakan buat kode akses terlebih dahulu.',
      });
      return;
    }

    const body = req.body as { username?: unknown; passcode?: unknown };
    const username =
      typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
    const passcode = typeof body?.passcode === 'string' ? body.passcode.trim() : '';

    if (!username || !passcode) {
      res.status(400).json({ error: 'Username dan kode akses wajib diisi.' });
      return;
    }

    try {
      let valid = false;
      const envCode = getEnvPasscode();
      if (envCode.length > 0) {
        valid =
          safeEqualStrings(username, DEFAULT_USERNAME) &&
          safeEqualStrings(passcode, envCode);
      } else if (claimedCredential) {
        const userOk = safeEqualStrings(username, claimedCredential.username);
        const passOk = await verifyScrypt(
          passcode,
          claimedCredential.saltHex,
          claimedCredential.hashHex
        );
        valid = userOk && passOk;
      }

      if (!valid) {
        recordFailedAttempt(ip);
        res.status(401).json({ error: 'Username atau kode akses Guru salah.' });
        return;
      }

      clearFailedAttempts(ip);
      const payload: TokenPayload = {
        sub: `guru_shared_${username}`,
        username,
        role: 'guru',
        exp: Date.now() + TOKEN_TTL_MS,
      };
      const token = signToken(payload);
      res.json({
        token,
        user: {
          uid: payload.sub,
          email: `${username}@akun-bersama`,
          displayName: `Guru SMAN 2 Pasuruan (${username})`,
          role: 'guru',
        },
      });
    } catch {
      res.status(500).json({ error: 'Gagal memverifikasi login Guru.' });
    }
  });

  app.get('/api/guru/data', requireGuruBearer, (_req: Request, res: Response) => {
    try {
      res.json(getDataset());
    } catch {
      res.status(500).json({ error: 'Gagal memuat data nilai TKA 2026.' });
    }
  });

  app.post('/api/guru/logout', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
