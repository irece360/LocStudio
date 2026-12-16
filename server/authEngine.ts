import crypto from 'crypto';
import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';
import type { Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.resolve(__dirname, '..', 'locstudio.db');

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    username_lower TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    auth_provider TEXT NOT NULL DEFAULT 'credentials',
    google_email TEXT,
    spreadsheet_id TEXT,
    spreadsheet_url TEXT,
    created_at TEXT NOT NULL,
    last_login_at TEXT
  );

  CREATE TABLE IF NOT EXISTS login_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    username TEXT NOT NULL,
    email TEXT NOT NULL,
    method TEXT NOT NULL,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS password_resets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    username TEXT NOT NULL,
    email TEXT NOT NULL,
    code_hash TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    attempts INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    used_at TEXT
  );
`);

// Safe migration if database already existed without role column
try {
  const cols = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === 'role')) {
    db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'");
  }
} catch (migrationErr) {
  console.warn('Aviso na migração da coluna role:', migrationErr);
}

const DEFAULT_ADMIN_EMAILS = ['vjpacheco@faifaculdade.com.br'];

export function getAdminEmailSet(): Set<string> {
  const envEmails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return new Set([...DEFAULT_ADMIN_EMAILS, ...envEmails]);
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return getAdminEmailSet().has(email.trim().toLowerCase());
}

function getOrCreateSigningSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 32) {
    return envSecret;
  }

  const serverApiKey = process.env.GEMINI_API_KEY?.trim();
  if (serverApiKey && serverApiKey.length >= 16) {
    return crypto
      .createHmac('sha256', serverApiKey)
      .update('locstudio-ai-signing-secret-v1')
      .digest('hex');
  }

  const row = db
    .prepare('SELECT value FROM app_meta WHERE key = ?')
    .get('session_signing_secret') as { value: string } | undefined;

  if (row?.value) {
    return row.value;
  }

  const generated = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)').run(
    'session_signing_secret',
    generated
  );
  return generated;
}

const SIGNING_SECRET = getOrCreateSigningSecret();

export const SESSION_COOKIE_NAME = 'locstudio_session';
export const GUEST_USAGE_COOKIE_NAME = 'locstudio_guest_usage';
export const GUEST_GENERATION_LIMIT = 2;

const usedCaptchaNonces = new Map<string, number>();

function pruneExpiredCaptchas() {
  const now = Date.now();
  for (const [nonce, expiresAt] of usedCaptchaNonces.entries()) {
    if (expiresAt < now) {
      usedCaptchaNonces.delete(nonce);
    }
  }
}

export interface StoredUser {
  id: string;
  username: string;
  username_lower: string;
  email: string;
  password_hash: string;
  role: string;
  auth_provider: string;
  google_email: string | null;
  spreadsheet_id: string | null;
  spreadsheet_url: string | null;
  created_at: string;
  last_login_at: string | null;
}

export interface PublicUser {
  id: string;
  username: string;
  email: string;
  role: 'admin' | 'user';
  isAdmin: boolean;
  authProvider: string;
  googleEmail: string | null;
  spreadsheetId: string | null;
  spreadsheetUrl: string | null;
  createdAt: string;
  lastLoginAt: string | null;
}

export function isUserAdmin(user: StoredUser | null | undefined): boolean {
  if (!user) return false;
  return user.role === 'admin' || isAdminEmail(user.email);
}

export function toPublicUser(user: StoredUser): PublicUser {
  const admin = isUserAdmin(user);
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    role: admin ? 'admin' : 'user',
    isAdmin: admin,
    authProvider: user.auth_provider,
    googleEmail: user.google_email,
    spreadsheetId: user.spreadsheet_id,
    spreadsheetUrl: user.spreadsheet_url,
    createdAt: user.created_at,
    lastLoginAt: user.last_login_at,
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !password) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const [algo, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  try {
    let actualBuf: Buffer;
    if (algo === 'scrypt') {
      actualBuf = crypto.scryptSync(password, salt, 64);
    } else if (algo === 'pbkdf2') {
      actualBuf = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256');
    } else {
      return false;
    }

    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (actualBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(actualBuf, expectedBuf);
  } catch {
    return false;
  }
}

const RECOVERY_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRecoveryCode(): string {
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += RECOVERY_CODE_ALPHABET[crypto.randomInt(0, RECOVERY_CODE_ALPHABET.length)];
  }
  return code;
}

export function hashRecoveryCode(code: string): string {
  const normalized = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return crypto.createHmac('sha256', SIGNING_SECRET).update(`reset:${normalized}`).digest('hex');
}

export function verifyRecoveryCode(code: string, expectedHash: string | null | undefined): boolean {
  if (!code || !expectedHash) return false;
  const normalized = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (normalized.length !== 8) return false;

  try {
    const candidateHex = hashRecoveryCode(normalized);
    const a = Buffer.from(candidateHex, 'hex');
    const b = Buffer.from(expectedHash, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

function signPayload(payloadObj: object): string {
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SIGNING_SECRET).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifySignedPayload<T>(token: string | undefined | null): T | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payloadB64 = token.slice(0, dotIdx);
  const sigB64 = token.slice(dotIdx + 1);
  if (!payloadB64 || !sigB64) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', SIGNING_SECRET)
      .update(payloadB64)
      .digest('base64url');

    const a = Buffer.from(sigB64, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }

    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as T & {
      exp?: number;
    };
    if (typeof parsed.exp === 'number' && Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const result: Record<string, string> = {};
  if (!header) return result;

  for (const part of header.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim().toLowerCase() === 'https') {
    return true;
  }
  const origin = req.headers.origin;
  if (typeof origin === 'string' && origin.toLowerCase().startsWith('https://')) {
    return true;
  }
  return false;
}

export function setCookieHeader(
  req: Request,
  res: Response,
  name: string,
  value: string,
  maxAgeSeconds: number
) {
  const secure = isHttpsRequest(req);
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (secure) {
    parts.push('SameSite=None', 'Secure', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.append('Set-Cookie', parts.join('; '));
}

export function clearCookieHeader(req: Request, res: Response, name: string) {
  setCookieHeader(req, res, name, '', 0);
}

export function setSessionCookie(req: Request, res: Response, userId: string) {
  const oneYearMs = 365 * 24 * 60 * 60 * 1000;
  const token = signPayload({
    uid: userId,
    iat: Date.now(),
    exp: Date.now() + oneYearMs,
  });
  setCookieHeader(req, res, SESSION_COOKIE_NAME, token, 365 * 24 * 60 * 60);
}

export function getAuthenticatedUserFromRequest(req: Request): StoredUser | null {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE_NAME];
  const payload = verifySignedPayload<{ uid: string }>(token);
  if (!payload?.uid) return null;

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.uid) as
    | StoredUser
    | undefined;
  return user || null;
}

export function getGuestGenerationsUsed(req: Request): number {
  const cookies = parseCookies(req);
  const token = cookies[GUEST_USAGE_COOKIE_NAME];
  const payload = verifySignedPayload<{ used: number }>(token);
  if (!payload || typeof payload.used !== 'number' || payload.used < 0) {
    return 0;
  }
  return Math.min(GUEST_GENERATION_LIMIT, Math.floor(payload.used));
}

export function setGuestGenerationsUsedCookie(req: Request, res: Response, used: number) {
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  const clamped = Math.max(0, Math.min(GUEST_GENERATION_LIMIT, Math.floor(used)));
  const token = signPayload({
    used: clamped,
    exp: Date.now() + thirtyDaysMs,
  });
  setCookieHeader(req, res, GUEST_USAGE_COOKIE_NAME, token, 30 * 24 * 60 * 60);
}

export interface CaptchaChallengeResponse {
  captchaToken: string;
  chars: Array<{
    char: string;
    x: number;
    y: number;
    rotate: number;
    color: string;
  }>;
  lines: Array<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    color: string;
  }>;
  dots: Array<{
    cx: number;
    cy: number;
    r: number;
    color: string;
  }>;
}

const CAPTCHA_ALPHABET = 'ACDEFHJKMNPRTWXY3479';
const CAPTCHA_COLORS = ['#312e81', '#4338ca', '#1e40af', '#6d28d9', '#0f172a'];

export function createCaptchaChallenge(): CaptchaChallengeResponse {
  pruneExpiredCaptchas();

  let code = '';
  for (let i = 0; i < 5; i++) {
    const idx = crypto.randomInt(0, CAPTCHA_ALPHABET.length);
    code += CAPTCHA_ALPHABET[idx];
  }

  const nonce = crypto.randomBytes(12).toString('hex');
  const exp = Date.now() + 10 * 60 * 1000; // 10 minutes
  const answerHash = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(`${nonce}:${code}`)
    .digest('hex');

  const captchaToken = signPayload({ nonce, answerHash, exp });

  const chars = code.split('').map((char, index) => ({
    char,
    x: 22 + index * 34 + crypto.randomInt(-2, 3),
    y: 34 + crypto.randomInt(-3, 4),
    rotate: crypto.randomInt(-10, 11),
    color: CAPTCHA_COLORS[crypto.randomInt(0, CAPTCHA_COLORS.length)],
  }));

  const lines = Array.from({ length: 3 }, () => ({
    x1: crypto.randomInt(4, 30),
    y1: crypto.randomInt(8, 44),
    x2: crypto.randomInt(148, 176),
    y2: crypto.randomInt(8, 44),
    color: CAPTCHA_COLORS[crypto.randomInt(0, CAPTCHA_COLORS.length)],
  }));

  const dots = Array.from({ length: 12 }, () => ({
    cx: crypto.randomInt(8, 172),
    cy: crypto.randomInt(8, 44),
    r: crypto.randomInt(1, 2),
    color: CAPTCHA_COLORS[crypto.randomInt(0, CAPTCHA_COLORS.length)],
  }));

  return { captchaToken, chars, lines, dots };
}

export function verifyCaptchaChallenge(
  captchaInput: string | undefined,
  captchaToken: string | undefined
): { valid: boolean; reason?: string } {
  pruneExpiredCaptchas();

  if (!captchaInput || !captchaToken) {
    return { valid: false, reason: 'Preencha o código CAPTCHA para continuar.' };
  }

  const normalized = captchaInput.trim().toUpperCase().replace(/\s+/g, '');
  if (normalized.length !== 5) {
    return { valid: false, reason: 'O código CAPTCHA deve conter 5 caracteres.' };
  }

  const payload = verifySignedPayload<{ nonce: string; answerHash: string; exp: number }>(
    captchaToken
  );
  if (!payload?.nonce || !payload?.answerHash) {
    return { valid: false, reason: 'CAPTCHA expirado. Atualize o código e tente novamente.' };
  }

  if (usedCaptchaNonces.has(payload.nonce)) {
    return { valid: false, reason: 'Este CAPTCHA já foi utilizado. Gere um novo código.' };
  }

  const candidateHash = crypto
    .createHmac('sha256', SIGNING_SECRET)
    .update(`${payload.nonce}:${normalized}`)
    .digest('hex');

  const a = Buffer.from(candidateHash, 'hex');
  const b = Buffer.from(payload.answerHash, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: 'Código CAPTCHA incorreto. Tente novamente.' };
  }

  usedCaptchaNonces.set(payload.nonce, payload.exp);
  return { valid: true };
}

function normalizeHostValue(hostValue: string, protocol?: string): string {
  const lower = hostValue.trim().toLowerCase();
  if (!lower) return '';
  if (protocol === 'https:' && lower.endsWith(':443')) {
    return lower.slice(0, -4);
  }
  if (protocol === 'http:' && lower.endsWith(':80')) {
    return lower.slice(0, -3);
  }
  return lower;
}

export function validateSameOriginRequest(req: Request): boolean {
  const customHeader = req.headers['x-requested-with'];
  if (customHeader !== 'LocStudioAI') {
    return false;
  }

  const origin = req.headers.origin;
  if (!origin) {
    return true;
  }

  try {
    const originUrl = new URL(origin);
    const originHost = normalizeHostValue(originUrl.host, originUrl.protocol);
    if (!originHost) return false;

    const allowedHosts = new Set<string>();

    const forwardedHostHeader = req.headers['x-forwarded-host'];
    if (typeof forwardedHostHeader === 'string') {
      for (const h of forwardedHostHeader.split(',')) {
        const normalized = normalizeHostValue(h, originUrl.protocol);
        if (normalized) allowedHosts.add(normalized);
      }
    }

    if (typeof req.headers.host === 'string') {
      const normalized = normalizeHostValue(req.headers.host, originUrl.protocol);
      if (normalized) allowedHosts.add(normalized);
      if (normalized.startsWith('localhost:')) {
        allowedHosts.add(normalized.replace(/^localhost:/, '127.0.0.1:'));
      } else if (normalized.startsWith('127.0.0.1:')) {
        allowedHosts.add(normalized.replace(/^127\.0\.0\.1:/, 'localhost:'));
      }
    }

    const ngAllowed = process.env.NG_ALLOWED_HOSTS;
    if (ngAllowed) {
      for (const h of ngAllowed.split(',')) {
        const normalized = normalizeHostValue(h, originUrl.protocol);
        if (normalized) allowedHosts.add(normalized);
      }
    }

    const appUrl = process.env.APP_URL;
    if (appUrl) {
      try {
        const parsedAppUrl = new URL(appUrl);
        const appHost = normalizeHostValue(parsedAppUrl.host, parsedAppUrl.protocol);
        if (appHost) {
          allowedHosts.add(appHost);
          if (appHost.startsWith('ais-dev-')) {
            allowedHosts.add(`ais-pre-${appHost.slice('ais-dev-'.length)}`);
          } else if (appHost.startsWith('ais-pre-')) {
            allowedHosts.add(`ais-dev-${appHost.slice('ais-pre-'.length)}`);
          }
        }
      } catch {
        // Ignore invalid APP_URL
      }
    }

    return allowedHosts.has(originHost);
  } catch {
    return false;
  }
}

export function getSavedSpreadsheetMeta(): { spreadsheetId: string | null; spreadsheetUrl: string | null } {
  const idRow = db
    .prepare('SELECT value FROM app_meta WHERE key = ?')
    .get('default_spreadsheet_id') as { value: string } | undefined;
  const urlRow = db
    .prepare('SELECT value FROM app_meta WHERE key = ?')
    .get('default_spreadsheet_url') as { value: string } | undefined;
  return {
    spreadsheetId: idRow?.value || null,
    spreadsheetUrl: urlRow?.value || null,
  };
}

export function saveDefaultSpreadsheetMeta(spreadsheetId: string, spreadsheetUrl: string) {
  db.prepare('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)').run(
    'default_spreadsheet_id',
    spreadsheetId
  );
  db.prepare('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)').run(
    'default_spreadsheet_url',
    spreadsheetUrl
  );
}

export function recordLoginEvent(params: {
  userId: string | null;
  username: string;
  email: string;
  method: string;
  status: string;
}) {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO login_logs (id, user_id, username, email, method, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(id, params.userId, params.username, params.email, params.method, params.status, createdAt);
  return { id, createdAt };
}
