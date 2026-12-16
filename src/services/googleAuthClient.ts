import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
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

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (data?.code === 'GOOGLE_TOKEN_EXPIRED') {
      cachedAccessToken = null;
    }
    const err = new Error(data?.error || `Erro HTTP ${res.status}`) as Error & {
      code?: string;
      status?: number;
    };
    err.code = data?.code;
    err.status = res.status;
    throw err;
  }

  return data as T;
}

export async function fetchSessionMe(): Promise<AuthSessionState> {
  return apiRequest<AuthSessionState>('/api/auth/me', { method: 'GET' });
}

export async function fetchCaptchaChallenge(): Promise<CaptchaChallenge> {
  const challenge = await apiRequest<CaptchaChallenge>(`/api/auth/captcha?_=${Date.now()}`, {
    method: 'GET',
    cache: 'no-store',
  });
  if (
    !challenge ||
    typeof challenge.captchaToken !== 'string' ||
    !Array.isArray(challenge.chars) ||
    challenge.chars.length === 0 ||
    !Array.isArray(challenge.lines) ||
    !Array.isArray(challenge.dots)
  ) {
    throw new Error('Resposta inválida ao carregar CAPTCHA.');
  }
  return challenge;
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
  return apiRequest<AuthActionResult>(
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
}

export async function loginAccount(params: {
  identifier: string;
  password: string;
  captchaInput: string;
  captchaToken: string;
  googleToken?: string | null;
  spreadsheetId?: string | null;
}): Promise<AuthActionResult> {
  return apiRequest<AuthActionResult>(
    '/api/auth/login',
    {
      method: 'POST',
      body: JSON.stringify({
        identifier: params.identifier,
        password: params.password,
        captchaInput: params.captchaInput,
        captchaToken: params.captchaToken,
        spreadsheetId: params.spreadsheetId || undefined,
      }),
    },
    params.googleToken
  );
}

export async function loginWithGoogleAccount(params: {
  googleToken: string;
  captchaInput?: string;
  captchaToken?: string;
}): Promise<AuthActionResult> {
  return apiRequest<AuthActionResult>(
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
  await apiRequest<{ ok: boolean }>('/api/auth/logout', {
    method: 'POST',
    body: JSON.stringify({}),
  });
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
  captchaInput: string;
  captchaToken: string;
  googleToken: string;
}): Promise<AuthActionResult> {
  return apiRequest<AuthActionResult>(
    '/api/auth/reset-password-google',
    {
      method: 'POST',
      body: JSON.stringify({
        identifier: params.identifier,
        newPassword: params.newPassword,
        captchaInput: params.captchaInput,
        captchaToken: params.captchaToken,
      }),
    },
    params.googleToken
  );
}

export async function requestPasswordResetCode(params: {
  identifier: string;
  captchaInput: string;
  captchaToken: string;
}): Promise<{ ok: boolean; message: string }> {
  return apiRequest('/api/auth/forgot-password/request', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function confirmPasswordResetWithCode(params: {
  identifier: string;
  code: string;
  newPassword: string;
  captchaInput: string;
  captchaToken: string;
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
