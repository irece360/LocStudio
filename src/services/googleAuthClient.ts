import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.file',
];

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({ prompt: 'select_account' });

// Strictly cached in memory — NEVER persisted in localStorage or sessionStorage
let cachedAccessToken: string | null = null;
let cachedGoogleEmail: string | null = null;
let isSigningIn = false;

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

export interface GuestUsage {
  used: number;
  limit: number;
}

export interface CaptchaChallenge {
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

export interface AuthSessionState {
  user: PublicUser | null;
  guestUsage: GuestUsage;
  spreadsheet: {
    spreadsheetId: string | null;
    spreadsheetUrl: string | null;
  };
  captcha?: CaptchaChallenge;
}

export interface AuthActionResult {
  user: PublicUser;
  syncedToSheets?: boolean;
  recognizedFromSheets?: boolean;
  spreadsheetId?: string | null;
  spreadsheetUrl?: string | null;
}

export function initGoogleAuthListener(
  onGoogleStateChange: (connected: boolean, email: string | null) => void
) {
  return onAuthStateChanged(auth, (firebaseUser: User | null) => {
    if (firebaseUser) {
      cachedGoogleEmail = firebaseUser.email || cachedGoogleEmail;
      onGoogleStateChange(Boolean(cachedAccessToken), cachedGoogleEmail);
    } else if (!isSigningIn) {
      cachedAccessToken = null;
      cachedGoogleEmail = null;
      onGoogleStateChange(false, null);
    }
  });
}

export function getCachedGoogleToken(): string | null {
  return cachedAccessToken;
}

export function getCachedGoogleEmail(): string | null {
  return cachedGoogleEmail;
}

export function clearCachedGoogleToken() {
  cachedAccessToken = null;
}

export async function connectGoogleWorkspace(): Promise<{
  firebaseUser: User;
  accessToken: string;
  email: string | null;
}> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Não foi possível obter a autorização do Google Sheets.');
    }
    cachedAccessToken = credential.accessToken;
    cachedGoogleEmail = result.user.email || null;
    return {
      firebaseUser: result.user,
      accessToken: cachedAccessToken,
      email: cachedGoogleEmail,
    };
  } finally {
    isSigningIn = false;
  }
}

export async function signOutGoogleWorkspace(): Promise<void> {
  cachedAccessToken = null;
  cachedGoogleEmail = null;
  await auth.signOut().catch(() => {});
}

type ApiClientError = Error & {
  code?: string;
  status?: number;
  isBackendMissing?: boolean;
};

const ADMIN_EMAIL = 'vjpacheco@faifaculdade.com.br';
const STATIC_CAPTCHA_ALPHABET = 'ACDEFHJKMNPRTWXY3479';
const STATIC_CAPTCHA_COLORS = ['#312e81', '#4338ca', '#1e40af', '#6d28d9', '#0f172a'];
const staticCaptchaStore = new Map<string, { expected: string; exp: number }>();

function randomInt(min: number, maxExclusive: number): number {
  const buf = new Uint32Array(1);
  window.crypto.getRandomValues(buf);
  return min + (buf[0] % (maxExclusive - min));
}

function createStaticCaptchaChallenge(): CaptchaChallenge {
  const now = Date.now();
  for (const [key, entry] of staticCaptchaStore.entries()) {
    if (entry.exp < now) staticCaptchaStore.delete(key);
  }

  let code = '';
  for (let i = 0; i < 5; i++) {
    code += STATIC_CAPTCHA_ALPHABET[randomInt(0, STATIC_CAPTCHA_ALPHABET.length)];
  }

  const nonceBytes = new Uint8Array(12);
  window.crypto.getRandomValues(nonceBytes);
  const nonceHex = Array.from(nonceBytes, (b) => b.toString(16).padStart(2, '0')).join('');
  const captchaToken = `static.${nonceHex}`;
  staticCaptchaStore.set(captchaToken, {
    expected: code,
    exp: now + 10 * 60 * 1000,
  });

  const chars = code.split('').map((char, index) => ({
    char,
    x: 22 + index * 34 + randomInt(-2, 3),
    y: 34 + randomInt(-3, 4),
    rotate: randomInt(-10, 11),
    color: STATIC_CAPTCHA_COLORS[randomInt(0, STATIC_CAPTCHA_COLORS.length)],
  }));

  const lines = Array.from({ length: 3 }, () => ({
    x1: randomInt(4, 30),
    y1: randomInt(8, 44),
    x2: randomInt(148, 176),
    y2: randomInt(8, 44),
    color: STATIC_CAPTCHA_COLORS[randomInt(0, STATIC_CAPTCHA_COLORS.length)],
  }));

  const dots = Array.from({ length: 12 }, () => ({
    cx: randomInt(8, 172),
    cy: randomInt(8, 44),
    r: randomInt(1, 2),
    color: STATIC_CAPTCHA_COLORS[randomInt(0, STATIC_CAPTCHA_COLORS.length)],
  }));

  return { captchaToken, chars, lines, dots };
}

function verifyStaticCaptchaChallenge(captchaInput: string, captchaToken: string): void {
  const entry = staticCaptchaStore.get(captchaToken);
  if (!entry || Date.now() > entry.exp) {
    staticCaptchaStore.delete(captchaToken);
    throw new Error('CAPTCHA expirado. Atualize o código e tente novamente.');
  }
  const normalized = captchaInput.trim().toUpperCase().replace(/\s+/g, '');
  if (normalized.length !== 5 || normalized !== entry.expected) {
    throw new Error('Código CAPTCHA incorreto. Tente novamente.');
  }
  staticCaptchaStore.delete(captchaToken);
}

function firebaseUserToPublicUser(fbUser: User, explicitUsername?: string): PublicUser {
  const email = (fbUser.email || '').toLowerCase();
  const isAdmin = email === ADMIN_EMAIL;
  const fallbackUsername =
    explicitUsername ||
    fbUser.displayName ||
    (email ? email.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '') : 'usuario');

  return {
    id: fbUser.uid,
    username: fallbackUsername || 'usuario',
    email,
    role: isAdmin ? 'admin' : 'user',
    isAdmin,
    authProvider: fbUser.providerData?.[0]?.providerId === 'google.com' ? 'google' : 'firebase',
    googleEmail: fbUser.providerData?.[0]?.providerId === 'google.com' ? email : null,
    spreadsheetId: null,
    spreadsheetUrl: null,
    createdAt: fbUser.metadata?.creationTime || new Date().toISOString(),
    lastLoginAt: fbUser.metadata?.lastSignInTime || new Date().toISOString(),
  };
}

function mapFirebaseAuthError(err: any, fallbackMsg: string): Error {
  const code = err?.code || '';
  if (code === 'auth/email-already-in-use') {
    return new Error('Este e-mail já está cadastrado.');
  }
  if (code === 'auth/invalid-email') {
    return new Error('Informe um endereço de e-mail válido.');
  }
  if (code === 'auth/weak-password') {
    return new Error('A senha deve conter pelo menos 6 caracteres.');
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return new Error('E-mail ou senha inválidos.');
  }
  if (code === 'auth/too-many-requests') {
    return new Error('Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.');
  }
  if (code === 'auth/operation-not-allowed') {
    return new Error(
      'Login por e-mail/senha ainda não ativado no Firebase. Use "Sign in with Google" ou ative o provedor E-mail/Senha no Firebase.'
    );
  }
  return new Error(err?.message || fallbackMsg);
}

async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
  googleToken?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'LocStudioAI',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const effectiveToken = googleToken ?? cachedAccessToken;
  if (effectiveToken) {
    headers['Authorization'] = `Bearer ${effectiveToken}`;
  }

  const res = await fetch(url, {
    ...options,
    credentials: 'include',
    headers,
  });

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const isAuthBridgeRedirect =
    res.url.includes('__cookie_check') || res.url.includes('aistudio.google.com');

  if (!isAuthBridgeRedirect && (res.status === 404 || res.status === 405 || contentType.includes('text/html'))) {
    const err = new Error(`Servidor backend indisponível (HTTP ${res.status}).`) as ApiClientError;
    err.status = res.status;
    err.isBackendMissing = true;
    throw err;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (data?.code === 'GOOGLE_TOKEN_EXPIRED') {
      cachedAccessToken = null;
    }
    const err = new Error(data?.error || `Erro HTTP ${res.status}`) as ApiClientError;
    err.code = data?.code;
    err.status = res.status;
    throw err;
  }

  return data as T;
}

export async function fetchSessionMe(): Promise<AuthSessionState> {
  try {
    return await apiRequest<AuthSessionState>('/api/auth/me', { method: 'GET' });
  } catch (err: any) {
    if (err?.isBackendMissing) {
      await auth.authStateReady().catch(() => {});
      const user = auth.currentUser ? firebaseUserToPublicUser(auth.currentUser) : null;
      return {
        user,
        guestUsage: { used: 0, limit: 2 },
        spreadsheet: { spreadsheetId: null, spreadsheetUrl: null },
        captcha: user ? undefined : createStaticCaptchaChallenge(),
      };
    }
    throw err;
  }
}

function isValidCaptchaPayload(challenge: unknown): challenge is CaptchaChallenge {
  if (!challenge || typeof challenge !== 'object') return false;
  const c = challenge as CaptchaChallenge;
  return (
    typeof c.captchaToken === 'string' &&
    c.captchaToken.length > 0 &&
    Array.isArray(c.chars) &&
    c.chars.length > 0 &&
    Array.isArray(c.lines) &&
    Array.isArray(c.dots)
  );
}

export async function fetchCaptchaChallenge(): Promise<CaptchaChallenge> {
  const ts = Date.now();
  const attempts: Array<{ url: string; init: RequestInit }> = [
    {
      url: `/api/auth/challenge?_=${ts}`,
      init: {
        method: 'GET',
        cache: 'no-store',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      },
    },
    {
      url: `./api/auth/challenge?_=${ts}`,
      init: {
        method: 'GET',
        cache: 'no-store',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      },
    },
    {
      url: `/api/auth/captcha?_=${ts}`,
      init: {
        method: 'GET',
        cache: 'no-store',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      },
    },
    {
      url: '/api/auth/challenge',
      init: {
        method: 'POST',
        cache: 'no-store',
        credentials: 'same-origin',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: '{}',
      },
    },
  ];

  let sawAuthBridgeRedirect = false;
  let sawStaticMissing = false;
  let lastReason = 'Não foi possível carregar o CAPTCHA.';

  for (const attempt of attempts) {
    try {
      const res = await fetch(attempt.url, attempt.init);
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      const isAuthBridgeRedirect =
        res.url.includes('__cookie_check') || res.url.includes('aistudio.google.com');

      if (isAuthBridgeRedirect) {
        sawAuthBridgeRedirect = true;
        lastReason =
          'A sessão da página bloqueou a verificação automática. Se estiver em uma janela incorporada, abra o app em uma nova aba.';
        continue;
      }

      if (res.status === 404 || res.status === 405 || contentType.includes('text/html')) {
        sawStaticMissing = true;
        continue;
      }

      if (!res.ok) {
        lastReason = `Erro ao carregar CAPTCHA (HTTP ${res.status}).`;
        continue;
      }

      const challenge = await res.json();
      if (isValidCaptchaPayload(challenge)) {
        return challenge;
      }
      lastReason = 'Resposta inválida ao carregar CAPTCHA.';
    } catch {
      lastReason =
        'Falha de conexão ao carregar CAPTCHA. Se estiver usando janela incorporada, tente abrir em uma nova aba.';
    }
  }

  // In static builds (e.g., GitHub Pages without Node/Express backend), API endpoints return 404/405/HTML.
  if (sawStaticMissing && !sawAuthBridgeRedirect) {
    return createStaticCaptchaChallenge();
  }

  throw new Error(lastReason);
}

export async function registerAccount(params: {
  username: string;
  email: string;
  password: string;
  captchaInput: string;
  captchaToken: string;
  googleToken?: string | null;
  spreadsheetId?: string | null;
}): Promise<AuthActionResult> {
  if (params.captchaToken.startsWith('static.')) {
    verifyStaticCaptchaChallenge(params.captchaInput, params.captchaToken);
    try {
      const cred = await createUserWithEmailAndPassword(auth, params.email, params.password);
      await updateProfile(cred.user, { displayName: params.username }).catch(() => {});
      return {
        user: firebaseUserToPublicUser(cred.user, params.username),
        syncedToSheets: false,
      };
    } catch (fbErr: any) {
      throw mapFirebaseAuthError(fbErr, 'Não foi possível concluir o cadastro.');
    }
  }

  try {
    return await apiRequest<AuthActionResult>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify({
          username: params.username,
          email: params.email,
          password: params.password,
          captchaInput: params.captchaInput,
          captchaToken: params.captchaToken,
          spreadsheetId: params.spreadsheetId || undefined,
        }),
      },
      params.googleToken
    );
  } catch (err: any) {
    if (err?.isBackendMissing) {
      try {
        const cred = await createUserWithEmailAndPassword(auth, params.email, params.password);
        await updateProfile(cred.user, { displayName: params.username }).catch(() => {});
        return {
          user: firebaseUserToPublicUser(cred.user, params.username),
          syncedToSheets: false,
        };
      } catch (fbErr: any) {
        throw mapFirebaseAuthError(fbErr, 'Não foi possível concluir o cadastro.');
      }
    }
    throw err;
  }
}

export async function loginAccount(params: {
  identifier: string;
  password: string;
  googleToken?: string | null;
  spreadsheetId?: string | null;
}): Promise<AuthActionResult> {
  try {
    return await apiRequest<AuthActionResult>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({
          identifier: params.identifier,
          password: params.password,
          spreadsheetId: params.spreadsheetId || undefined,
        }),
      },
      params.googleToken
    );
  } catch (err: any) {
    if (err?.isBackendMissing) {
      const trimmed = params.identifier.trim().toLowerCase();
      if (!trimmed.includes('@')) {
        throw new Error('No modo estático, informe o e-mail cadastrado para entrar.');
      }
      try {
        const cred = await signInWithEmailAndPassword(auth, trimmed, params.password);
        return {
          user: firebaseUserToPublicUser(cred.user),
          syncedToSheets: false,
        };
      } catch (fbErr: any) {
        throw mapFirebaseAuthError(fbErr, 'E-mail ou senha inválidos.');
      }
    }
    throw err;
  }
}

export async function loginWithGoogleAccount(params: {
  googleToken: string;
  captchaInput?: string;
  captchaToken?: string;
}): Promise<AuthActionResult> {
  if (params.captchaToken?.startsWith('static.') && params.captchaInput) {
    verifyStaticCaptchaChallenge(params.captchaInput, params.captchaToken);
  }

  try {
    return await apiRequest<AuthActionResult>(
      '/api/auth/google-signin',
      {
        method: 'POST',
        body: JSON.stringify({
          captchaInput: params.captchaInput,
          captchaToken: params.captchaToken,
        }),
      },
      params.googleToken
    );
  } catch (err: any) {
    if (err?.isBackendMissing && auth.currentUser) {
      return {
        user: firebaseUserToPublicUser(auth.currentUser),
        syncedToSheets: false,
      };
    }
    throw err;
  }
}

export async function syncSessionToGoogleSheets(googleToken: string): Promise<AuthActionResult> {
  return apiRequest<AuthActionResult>(
    '/api/auth/google-sync',
    {
      method: 'POST',
      body: JSON.stringify({}),
    },
    googleToken
  );
}

export async function logoutAccount(): Promise<void> {
  try {
    await apiRequest<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  } catch (err: any) {
    if (!err?.isBackendMissing) {
      throw err;
    }
  }
  await signOutGoogleWorkspace();
}

export interface AdminLoginLog {
  id: string;
  userId: string | null;
  username: string;
  email: string;
  method: string;
  status: string;
  createdAt: string;
}

export interface AdminPasswordResetItem {
  id: string;
  userId: string;
  username: string;
  email: string;
  status: string;
  expiresAt: string;
  createdAt: string;
}

export interface AdminOverviewData {
  stats: {
    totalUsers: number;
    adminUsers: number;
    totalLogins: number;
    successfulLogins: number;
    failedLogins: number;
  };
  users: PublicUser[];
  logs: AdminLoginLog[];
  passwordResets?: AdminPasswordResetItem[];
  spreadsheet: {
    spreadsheetId: string | null;
    spreadsheetUrl: string | null;
  };
  sheetPreview: {
    connected: boolean;
    sheetUsersCount: number;
    sheetLoginsCount: number;
  };
}

export async function fetchAdminOverview(): Promise<AdminOverviewData> {
  return apiRequest<AdminOverviewData>('/api/admin/overview', { method: 'GET' });
}

export async function updateUserRole(
  userId: string,
  role: 'admin' | 'user'
): Promise<{ user: PublicUser }> {
  return apiRequest<{ user: PublicUser }>(`/api/admin/users/${encodeURIComponent(userId)}/role`, {
    method: 'POST',
    body: JSON.stringify({ role }),
  });
}

export async function deleteUserAccount(userId: string): Promise<{ ok: boolean; deletedId: string }> {
  return apiRequest<{ ok: boolean; deletedId: string }>(
    `/api/admin/users/${encodeURIComponent(userId)}`,
    {
      method: 'DELETE',
    }
  );
}

export async function setAdminCredentials(params: {
  username: string;
  newPassword: string;
}): Promise<{ user: PublicUser }> {
  return apiRequest<{ user: PublicUser }>('/api/admin/set-password', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function issueUserRecoveryCode(userId: string): Promise<{
  code: string;
  expiresAt: string;
  userId: string;
  username: string;
  email: string;
}> {
  return apiRequest(`/api/admin/users/${encodeURIComponent(userId)}/recovery-code`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function resetPasswordWithGoogle(params: {
  identifier: string;
  newPassword: string;
  googleToken: string;
}): Promise<AuthActionResult> {
  try {
    return await apiRequest<AuthActionResult>(
      '/api/auth/reset-password-google',
      {
        method: 'POST',
        body: JSON.stringify({
          identifier: params.identifier,
          newPassword: params.newPassword,
        }),
      },
      params.googleToken
    );
  } catch (err: any) {
    if (err?.isBackendMissing) {
      const trimmed = params.identifier.trim().toLowerCase();
      if (!trimmed.includes('@')) {
        throw new Error('No modo estático, informe seu e-mail para redefinir a senha.');
      }
      await sendPasswordResetEmail(auth, trimmed);
      throw new Error('Enviamos um link de redefinição de senha para o seu e-mail!');
    }
    throw err;
  }
}

export async function requestPasswordResetCode(params: {
  identifier: string;
}): Promise<{ ok: boolean; message: string }> {
  try {
    return await apiRequest('/api/auth/forgot-password/request', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  } catch (err: any) {
    if (err?.isBackendMissing) {
      const trimmed = params.identifier.trim().toLowerCase();
      if (!trimmed.includes('@')) {
        throw new Error('No modo estático, informe o e-mail cadastrado para receber o link de redefinição.');
      }
      await sendPasswordResetEmail(auth, trimmed);
      return {
        ok: true,
        message: 'Enviamos um link de redefinição de senha para o seu e-mail!',
      };
    }
    throw err;
  }
}

export async function confirmPasswordResetWithCode(params: {
  identifier: string;
  code: string;
  newPassword: string;
}): Promise<AuthActionResult> {
  return apiRequest<AuthActionResult>('/api/auth/forgot-password/confirm', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function syncAllUsersToSheets(googleToken: string): Promise<{
  addedUsers: number;
  totalUsers: number;
  spreadsheetId: string;
  spreadsheetUrl: string;
}> {
  return apiRequest(
    '/api/admin/sync-all-sheets',
    {
      method: 'POST',
      body: JSON.stringify({}),
    },
    googleToken
  );
}

export async function setupGoogleSpreadsheet(
  googleToken: string,
  spreadsheetUrlOrId?: string
): Promise<{
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
}> {
  return apiRequest(
    '/api/sheets/setup',
    {
      method: 'POST',
      body: JSON.stringify({
        spreadsheetUrlOrId: spreadsheetUrlOrId?.trim() || undefined,
      }),
    },
    googleToken
  );
}
