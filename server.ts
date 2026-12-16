import express from 'express';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import {
  clearCookieHeader,
  createCaptchaChallenge,
  db,
  generateRecoveryCode,
  getAuthenticatedUserFromRequest,
  getGuestGenerationsUsed,
  getSavedSpreadsheetMeta,
  GUEST_GENERATION_LIMIT,
  hashPassword,
  hashRecoveryCode,
  isAdminEmail,
  isUserAdmin,
  recordLoginEvent,
  saveDefaultSpreadsheetMeta,
  SESSION_COOKIE_NAME,
  setGuestGenerationsUsedCookie,
  setSessionCookie,
  type StoredUser,
  toPublicUser,
  validateSameOriginRequest,
  verifyCaptchaChallenge,
  verifyPassword,
  verifyRecoveryCode,
} from './server/authEngine.ts';
import {
  appendSheetLogin,
  appendSheetUser,
  fetchGoogleUserProfile,
  findOrCreateSpreadsheet,
  readSheetLogins,
  readSheetUsers,
  updateSheetUserPasswordHash,
} from './server/sheetsClient.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = parseInt(process.env.PORT || '3000', 10);

app.set('trust proxy', 1);
app.use(express.json({ limit: '10mb' }));

function extractBearerToken(req: express.Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string') return null;
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token || null;
}

function isValidUsername(username: string): boolean {
  return /^[a-zA-Z0-9._-]{3,30}$/.test(username);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 150;
}

// Helper to initialize Gemini client on server
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Chave de API do Gemini não configurada. Defina a variável de ambiente GEMINI_API_KEY.');
  }

  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

// --- Auth & CAPTCHA Routes ---

app.get('/api/auth/captcha', (_req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    const challenge = createCaptchaChallenge();
    return res.json(challenge);
  } catch (err) {
    console.error('Erro ao gerar CAPTCHA:', err);
    return res.status(500).json({ error: 'Falha ao gerar CAPTCHA.' });
  }
});

app.get('/api/auth/me', (req, res) => {
  try {
    const user = getAuthenticatedUserFromRequest(req);
    const guestUsed = getGuestGenerationsUsed(req);
    const savedSheet = getSavedSpreadsheetMeta();
    return res.json({
      user: user ? toPublicUser(user) : null,
      guestUsage: {
        used: guestUsed,
        limit: GUEST_GENERATION_LIMIT,
      },
      spreadsheet: savedSheet,
    });
  } catch (err) {
    console.error('Erro em /api/auth/me:', err);
    return res.status(500).json({ error: 'Erro ao verificar sessão.' });
  }
});

app.post('/api/auth/register', async (req, res) => {
  if (!validateSameOriginRequest(req)) {
    return res.status(403).json({ error: 'Origem da requisição não autorizada.' });
  }

  try {
    const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    const captchaInput = typeof req.body?.captchaInput === 'string' ? req.body.captchaInput : '';
    const captchaToken = typeof req.body?.captchaToken === 'string' ? req.body.captchaToken : '';
    const requestedSpreadsheetId =
      typeof req.body?.spreadsheetId === 'string' ? req.body.spreadsheetId.trim() : null;

    const captchaResult = verifyCaptchaChallenge(captchaInput, captchaToken);
    if (!captchaResult.valid) {
      return res.status(400).json({ error: captchaResult.reason || 'CAPTCHA inválido.' });
    }

    if (!isValidUsername(rawUsername)) {
      return res.status(400).json({
        error: 'Nome de usuário inválido. Use de 3 a 30 caracteres (letras, números, ".", "_" ou "-").',
      });
    }

    if (!isValidEmail(rawEmail)) {
      return res.status(400).json({ error: 'Informe um endereço de e-mail válido.' });
    }

    if (rawPassword.length < 6 || rawPassword.length > 128) {
      return res.status(400).json({ error: 'A senha deve conter entre 6 e 128 caracteres.' });
    }

    const usernameLower = rawUsername.toLowerCase();

    const existingLocal = db
      .prepare('SELECT id, username_lower, email FROM users WHERE username_lower = ? OR email = ?')
      .get(usernameLower, rawEmail) as { id: string; username_lower: string; email: string } | undefined;

    if (existingLocal) {
      return res.status(409).json({
        error:
          existingLocal.email === rawEmail
            ? 'Este e-mail já está cadastrado.'
            : 'Este nome de usuário já está em uso.',
      });
    }

    const userId = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const passwordHash = hashPassword(rawPassword);

    const googleAccessToken = extractBearerToken(req);
    let syncedToSheets = false;
    let spreadsheetId: string | null = requestedSpreadsheetId || getSavedSpreadsheetMeta().spreadsheetId;
    let spreadsheetUrl: string | null = getSavedSpreadsheetMeta().spreadsheetUrl;
    let googleEmail: string | null = null;
    let googleEmailVerified = false;
    let sheetsWarning: string | null = null;

    if (googleAccessToken) {
      try {
        const googleProfile = await fetchGoogleUserProfile(googleAccessToken).catch(() => null);
        googleEmail = googleProfile?.email || null;
        googleEmailVerified = Boolean(googleProfile?.emailVerified);

        if (isAdminEmail(rawEmail) && (!googleEmailVerified || googleEmail !== rawEmail)) {
          return res.status(403).json({
            error:
              'Este e-mail é reservado ao administrador. Conecte sua conta Google correspondente ou utilize "Sign in with Google".',
          });
        }

        const sheetMeta = await findOrCreateSpreadsheet(googleAccessToken, spreadsheetId);
        spreadsheetId = sheetMeta.spreadsheetId;
        spreadsheetUrl = sheetMeta.spreadsheetUrl;
        saveDefaultSpreadsheetMeta(spreadsheetId, spreadsheetUrl);

        const sheetUsers = await readSheetUsers(googleAccessToken, spreadsheetId);
        const duplicateInSheet = sheetUsers.find(
          (u) => u.email.toLowerCase() === rawEmail || u.username.toLowerCase() === usernameLower
        );
        if (duplicateInSheet) {
          return res.status(409).json({
            error:
              duplicateInSheet.email.toLowerCase() === rawEmail
                ? 'Este e-mail já está cadastrado na planilha do Google Sheets.'
                : 'Este nome de usuário já está cadastrado na planilha do Google Sheets.',
          });
        }

        await appendSheetUser(googleAccessToken, spreadsheetId, {
          id: userId,
          username: rawUsername,
          email: rawEmail,
          passwordHash,
          provider: 'credentials',
          createdAt: nowIso,
        });

        await appendSheetLogin(googleAccessToken, spreadsheetId, {
          id: crypto.randomUUID(),
          username: rawUsername,
          email: rawEmail,
          timestamp: nowIso,
          method: 'Cadastro + Login',
          status: 'Sucesso',
        });

        syncedToSheets = true;
      } catch (sheetErr: any) {
        if (sheetErr?.message === 'GOOGLE_TOKEN_EXPIRED') {
          return res.status(401).json({
            error: 'Sua autorização do Google Sheets expirou. Clique em "Conectar Google Sheets" e tente novamente.',
            code: 'GOOGLE_TOKEN_EXPIRED',
          });
        }
        sheetsWarning = sheetErr?.message || 'Não foi possível gravar na planilha do Google Sheets.';
        return res.status(502).json({ error: sheetsWarning });
      }
    } else if (isAdminEmail(rawEmail)) {
      return res.status(403).json({
        error:
          'Este e-mail é reservado ao administrador. Utilize o botão "Sign in with Google" para autenticar sua conta administrativa.',
      });
    }

    const assignedRole =
      isAdminEmail(rawEmail) && googleEmailVerified && googleEmail === rawEmail ? 'admin' : 'user';

    db.prepare(
      `INSERT INTO users (id, username, username_lower, email, password_hash, role, auth_provider, google_email, spreadsheet_id, spreadsheet_url, created_at, last_login_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      userId,
      rawUsername,
      usernameLower,
      rawEmail,
      passwordHash,
      assignedRole,
      'credentials',
      googleEmail,
      spreadsheetId,
      spreadsheetUrl,
      nowIso,
      nowIso
    );

    recordLoginEvent({
      userId,
      username: rawUsername,
      email: rawEmail,
      method: 'Cadastro',
      status: 'Sucesso',
    });

    const createdUser = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as StoredUser;
    setSessionCookie(req, res, userId);

    return res.status(201).json({
      user: toPublicUser(createdUser),
      syncedToSheets,
      spreadsheetId,
      spreadsheetUrl,
      sheetsWarning,
    });
  } catch (err: any) {
    console.error('Erro em /api/auth/register:', err);
    return res.status(500).json({ error: err?.message || 'Erro ao realizar cadastro.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  if (!validateSameOriginRequest(req)) {
    return res.status(403).json({ error: 'Origem da requisição não autorizada.' });
  }

  try {
    const rawIdentifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    const captchaInput = typeof req.body?.captchaInput === 'string' ? req.body.captchaInput : '';
    const captchaToken = typeof req.body?.captchaToken === 'string' ? req.body.captchaToken : '';
    const requestedSpreadsheetId =
      typeof req.body?.spreadsheetId === 'string' ? req.body.spreadsheetId.trim() : null;

    const captchaResult = verifyCaptchaChallenge(captchaInput, captchaToken);
    if (!captchaResult.valid) {
      return res.status(400).json({ error: captchaResult.reason || 'CAPTCHA inválido.' });
    }

    if (!rawIdentifier || !rawPassword) {
      return res.status(400).json({ error: 'Informe nome de usuário ou e-mail e a senha.' });
    }

    const identifierLower = rawIdentifier.toLowerCase();
    let user = db
      .prepare('SELECT * FROM users WHERE username_lower = ? OR email = ?')
      .get(identifierLower, identifierLower) as StoredUser | undefined;

    const googleAccessToken = extractBearerToken(req);
    let syncedToSheets = false;
    let spreadsheetId: string | null =
      requestedSpreadsheetId || user?.spreadsheet_id || getSavedSpreadsheetMeta().spreadsheetId;
    let spreadsheetUrl: string | null =
      user?.spreadsheet_url || getSavedSpreadsheetMeta().spreadsheetUrl;
    let recognizedFromSheets = false;

    // Recognize user from Google Sheets when Google access token is available
    if (googleAccessToken) {
      try {
        const sheetMeta = await findOrCreateSpreadsheet(googleAccessToken, spreadsheetId);
        spreadsheetId = sheetMeta.spreadsheetId;
        spreadsheetUrl = sheetMeta.spreadsheetUrl;
        saveDefaultSpreadsheetMeta(spreadsheetId, spreadsheetUrl);

        const sheetUsers = await readSheetUsers(googleAccessToken, spreadsheetId);
        const sheetMatch = sheetUsers.find(
          (u) =>
            u.username.toLowerCase() === identifierLower ||
            u.email.toLowerCase() === identifierLower
        );

        if (sheetMatch) {
          recognizedFromSheets = true;
          if (!user) {
            // Hydrate local DB cache from Google Sheets user record
            const newId = sheetMatch.id || crypto.randomUUID();
            const createdAt = sheetMatch.createdAt || new Date().toISOString();
            db.prepare(
              `INSERT OR IGNORE INTO users (id, username, username_lower, email, password_hash, auth_provider, spreadsheet_id, spreadsheet_url, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
            ).run(
              newId,
              sheetMatch.username,
              sheetMatch.username.toLowerCase(),
              sheetMatch.email.toLowerCase(),
              sheetMatch.passwordHash,
              sheetMatch.provider || 'credentials',
              spreadsheetId,
              spreadsheetUrl,
              createdAt
            );
            user = db
              .prepare('SELECT * FROM users WHERE username_lower = ? OR email = ?')
              .get(identifierLower, identifierLower) as StoredUser | undefined;
          }
        }
      } catch (sheetErr: any) {
        if (sheetErr?.message === 'GOOGLE_TOKEN_EXPIRED') {
          return res.status(401).json({
            error: 'Sua autorização do Google Sheets expirou. Reconecte sua conta Google e tente novamente.',
            code: 'GOOGLE_TOKEN_EXPIRED',
          });
        }
        console.warn('Aviso ao consultar Google Sheets no login:', sheetErr?.message);
      }
    }

    if (!user || !verifyPassword(rawPassword, user.password_hash)) {
      recordLoginEvent({
        userId: user?.id || null,
        username: user?.username || rawIdentifier,
        email: user?.email || rawIdentifier,
        method: 'Senha',
        status: 'Falha',
      });
      return res.status(401).json({ error: 'Nome de usuário, e-mail ou senha inválidos.' });
    }

    const nowIso = new Date().toISOString();

    if (googleAccessToken && spreadsheetId) {
      try {
        // Ensure user is also in Cadastros sheet if previously created offline/locally
        if (!recognizedFromSheets) {
          const sheetUsers = await readSheetUsers(googleAccessToken, spreadsheetId);
          const alreadyInSheet = sheetUsers.some(
            (u) =>
              u.email.toLowerCase() === user!.email.toLowerCase() ||
              u.username.toLowerCase() === user!.username_lower
          );
          if (!alreadyInSheet) {
            await appendSheetUser(googleAccessToken, spreadsheetId, {
              id: user.id,
              username: user.username,
              email: user.email,
              passwordHash: user.password_hash,
              provider: user.auth_provider,
              createdAt: user.created_at,
            });
          }
        }

        await appendSheetLogin(googleAccessToken, spreadsheetId, {
          id: crypto.randomUUID(),
          username: user.username,
          email: user.email,
          timestamp: nowIso,
          method: 'Usuário/E-mail + Senha',
          status: 'Sucesso',
        });
        syncedToSheets = true;
      } catch (sheetErr: any) {
        console.warn('Não foi possível registrar login no Google Sheets:', sheetErr?.message);
      }
    }

    db.prepare(
      `UPDATE users SET last_login_at = ?, spreadsheet_id = COALESCE(?, spreadsheet_id), spreadsheet_url = COALESCE(?, spreadsheet_url) WHERE id = ?`
    ).run(nowIso, spreadsheetId, spreadsheetUrl, user.id);

    recordLoginEvent({
      userId: user.id,
      username: user.username,
      email: user.email,
      method: 'Usuário/E-mail + Senha',
      status: 'Sucesso',
    });

    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as StoredUser;
    setSessionCookie(req, res, updatedUser.id);

    return res.json({
      user: toPublicUser(updatedUser),
      syncedToSheets,
      recognizedFromSheets,
      spreadsheetId: updatedUser.spreadsheet_id,
      spreadsheetUrl: updatedUser.spreadsheet_url,
    });
  } catch (err: any) {
    console.error('Erro em /api/auth/login:', err);
    return res.status(500).json({ error: err?.message || 'Erro ao fazer login.' });
  }
});

app.post('/api/auth/google-sync', async (req, res) => {
  if (!validateSameOriginRequest(req)) {
    return res.status(403).json({ error: 'Origem da requisição não autorizada.' });
  }

  try {
    const user = getAuthenticatedUserFromRequest(req);
    if (!user) {
      return res.status(401).json({ error: 'Faça login antes de sincronizar com o Google Sheets.' });
    }

    const googleAccessToken = extractBearerToken(req);
    if (!googleAccessToken) {
      return res.status(401).json({ error: 'Token do Google Sheets não enviado.' });
    }

    const googleProfile = await fetchGoogleUserProfile(googleAccessToken);
    const sheetMeta = await findOrCreateSpreadsheet(
      googleAccessToken,
      user.spreadsheet_id || getSavedSpreadsheetMeta().spreadsheetId
    );
    saveDefaultSpreadsheetMeta(sheetMeta.spreadsheetId, sheetMeta.spreadsheetUrl);

    const sheetUsers = await readSheetUsers(googleAccessToken, sheetMeta.spreadsheetId);
    const existsInSheet = sheetUsers.some(
      (u) =>
        u.email.toLowerCase() === user.email.toLowerCase() ||
        u.username.toLowerCase() === user.username_lower
    );

    if (!existsInSheet) {
      await appendSheetUser(googleAccessToken, sheetMeta.spreadsheetId, {
        id: user.id,
        username: user.username,
        email: user.email,
        passwordHash: user.password_hash,
        provider: user.auth_provider,
        createdAt: user.created_at,
      });
    }

    const nowIso = new Date().toISOString();
    await appendSheetLogin(googleAccessToken, sheetMeta.spreadsheetId, {
      id: crypto.randomUUID(),
      username: user.username,
      email: user.email,
      timestamp: nowIso,
      method: 'Sincronização Google Sheets',
      status: 'Sucesso',
    });

    db.prepare(
      `UPDATE users SET google_email = ?, spreadsheet_id = ?, spreadsheet_url = ?, last_login_at = ? WHERE id = ?`
    ).run(googleProfile.email, sheetMeta.spreadsheetId, sheetMeta.spreadsheetUrl, nowIso, user.id);

    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as StoredUser;
    return res.json({
      user: toPublicUser(updatedUser),
      spreadsheetId: sheetMeta.spreadsheetId,
      spreadsheetUrl: sheetMeta.spreadsheetUrl,
    });
  } catch (err: any) {
    if (err?.message === 'GOOGLE_TOKEN_EXPIRED') {
      return res.status(401).json({
        error: 'Sua autorização do Google expirou. Conecte novamente.',
        code: 'GOOGLE_TOKEN_EXPIRED',
      });
    }
    console.error('Erro em /api/auth/google-sync:', err);
    return res.status(500).json({ error: err?.message || 'Erro ao sincronizar com o Google Sheets.' });
  }
});

app.post('/api/auth/google-signin', async (req, res) => {
  if (!validateSameOriginRequest(req)) {
    return res.status(403).json({ error: 'Origem da requisição não autorizada.' });
  }

  try {
    const googleAccessToken = extractBearerToken(req);
    if (!googleAccessToken) {
      return res.status(401).json({ error: 'Token de acesso Google não fornecido.' });
    }

    const captchaInput = typeof req.body?.captchaInput === 'string' ? req.body.captchaInput : '';
    const captchaToken = typeof req.body?.captchaToken === 'string' ? req.body.captchaToken : '';
    if (captchaToken) {
      const captchaResult = verifyCaptchaChallenge(captchaInput, captchaToken);
      if (!captchaResult.valid) {
        return res.status(400).json({ error: captchaResult.reason || 'CAPTCHA inválido.' });
      }
    }

    const googleProfile = await fetchGoogleUserProfile(googleAccessToken);
    const sheetMeta = await findOrCreateSpreadsheet(
      googleAccessToken,
      getSavedSpreadsheetMeta().spreadsheetId
    );
    saveDefaultSpreadsheetMeta(sheetMeta.spreadsheetId, sheetMeta.spreadsheetUrl);

    const sheetUsers = await readSheetUsers(googleAccessToken, sheetMeta.spreadsheetId);
    const sheetMatch = sheetUsers.find((u) => u.email.toLowerCase() === googleProfile.email);

    let user = db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(googleProfile.email) as StoredUser | undefined;

    const nowIso = new Date().toISOString();
    const shouldBeAdmin = googleProfile.emailVerified && isAdminEmail(googleProfile.email);

    if (!user) {
      let baseUsername =
        (sheetMatch?.username ||
          googleProfile.email
            .split('@')[0]
            .replace(/[^a-zA-Z0-9._-]/g, '')
            .slice(0, 24)) || 'usuario';
      if (baseUsername.length < 3) baseUsername = `${baseUsername}123`;

      let candidateUsername = baseUsername;
      let suffix = 1;
      while (
        db.prepare('SELECT id FROM users WHERE username_lower = ?').get(candidateUsername.toLowerCase())
      ) {
        candidateUsername = `${baseUsername.slice(0, 24)}${suffix}`;
        suffix += 1;
      }

      const newId = sheetMatch?.id || crypto.randomUUID();
      const generatedHash = sheetMatch?.passwordHash || hashPassword(crypto.randomBytes(24).toString('hex'));

      db.prepare(
        `INSERT INTO users (id, username, username_lower, email, password_hash, role, auth_provider, google_email, spreadsheet_id, spreadsheet_url, created_at, last_login_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        newId,
        candidateUsername,
        candidateUsername.toLowerCase(),
        googleProfile.email,
        generatedHash,
        shouldBeAdmin ? 'admin' : 'user',
        'google',
        googleProfile.email,
        sheetMeta.spreadsheetId,
        sheetMeta.spreadsheetUrl,
        sheetMatch?.createdAt || nowIso,
        nowIso
      );

      if (!sheetMatch) {
        await appendSheetUser(googleAccessToken, sheetMeta.spreadsheetId, {
          id: newId,
          username: candidateUsername,
          email: googleProfile.email,
          passwordHash: generatedHash,
          provider: 'google',
          createdAt: nowIso,
        });
      }

      user = db.prepare('SELECT * FROM users WHERE id = ?').get(newId) as StoredUser;
    } else {
      if (!sheetMatch) {
        await appendSheetUser(googleAccessToken, sheetMeta.spreadsheetId, {
          id: user.id,
          username: user.username,
          email: user.email,
          passwordHash: user.password_hash,
          provider: user.auth_provider,
          createdAt: user.created_at,
        });
      }

      const nextRole = shouldBeAdmin ? 'admin' : user.role || 'user';
      db.prepare(
        `UPDATE users SET role = ?, google_email = ?, spreadsheet_id = ?, spreadsheet_url = ?, last_login_at = ? WHERE id = ?`
      ).run(nextRole, googleProfile.email, sheetMeta.spreadsheetId, sheetMeta.spreadsheetUrl, nowIso, user.id);
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as StoredUser;
    }

    await appendSheetLogin(googleAccessToken, sheetMeta.spreadsheetId, {
      id: crypto.randomUUID(),
      username: user.username,
      email: user.email,
      timestamp: nowIso,
      method: 'Conta Google',
      status: 'Sucesso',
    });

    recordLoginEvent({
      userId: user.id,
      username: user.username,
      email: user.email,
      method: 'Conta Google',
      status: 'Sucesso',
    });

    setSessionCookie(req, res, user.id);

    return res.json({
      user: toPublicUser(user),
      syncedToSheets: true,
      recognizedFromSheets: Boolean(sheetMatch),
      spreadsheetId: sheetMeta.spreadsheetId,
      spreadsheetUrl: sheetMeta.spreadsheetUrl,
    });
  } catch (err: any) {
    if (err?.message === 'GOOGLE_TOKEN_EXPIRED') {
      return res.status(401).json({
        error: 'Sua autorização do Google expirou. Tente novamente.',
        code: 'GOOGLE_TOKEN_EXPIRED',
      });
    }
    console.error('Erro em /api/auth/google-signin:', err);
    return res.status(500).json({ error: err?.message || 'Erro no login com Google.' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  if (!validateSameOriginRequest(req)) {
    return res.status(403).json({ error: 'Origem da requisição não autorizada.' });
  }

  clearCookieHeader(req, res, SESSION_COOKIE_NAME);
  return res.json({ ok: true });
});

app.post('/api/auth/reset-password-google', async (req, res) => {
  if (!validateSameOriginRequest(req)) {
    return res.status(403).json({ error: 'Origem da requisição não autorizada.' });
  }

  try {
    const googleAccessToken = extractBearerToken(req);
    if (!googleAccessToken) {
      return res.status(401).json({ error: 'Conecte sua conta Google para confirmar sua identidade.' });
    }

    const rawIdentifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const captchaInput = typeof req.body?.captchaInput === 'string' ? req.body.captchaInput : '';
    const captchaToken = typeof req.body?.captchaToken === 'string' ? req.body.captchaToken : '';

    const captchaResult = verifyCaptchaChallenge(captchaInput, captchaToken);
    if (!captchaResult.valid) {
      return res.status(400).json({ error: captchaResult.reason || 'CAPTCHA inválido.' });
    }

    if (!rawIdentifier) {
      return res.status(400).json({ error: 'Informe seu nome de usuário ou e-mail.' });
    }

    if (newPassword.length < 6 || newPassword.length > 128) {
      return res.status(400).json({ error: 'A nova senha deve conter entre 6 e 128 caracteres.' });
    }

    const googleProfile = await fetchGoogleUserProfile(googleAccessToken);
    if (!googleProfile.emailVerified) {
      return res.status(403).json({ error: 'O e-mail da conta Google precisa estar verificado.' });
    }

    const identifierLower = rawIdentifier.toLowerCase();
    const user = db
      .prepare('SELECT * FROM users WHERE username_lower = ? OR email = ?')
      .get(identifierLower, identifierLower) as StoredUser | undefined;

    if (!user) {
      return res.status(404).json({
        error: 'Nenhuma conta cadastrada foi encontrada para o usuário ou e-mail informado.',
      });
    }

    const googleEmailLower = googleProfile.email.toLowerCase();
    const matchesAccountEmail =
      user.email.toLowerCase() === googleEmailLower ||
      (user.google_email && user.google_email.toLowerCase() === googleEmailLower);

    if (!matchesAccountEmail) {
      return res.status(403).json({
        error:
          'A conta Google autorizada não pertence ao e-mail desta conta. Use a conta Google cadastrada ou solicite um código ao administrador.',
      });
    }

    const newHash = hashPassword(newPassword);
    const nowIso = new Date().toISOString();

    db.prepare('UPDATE users SET password_hash = ?, google_email = COALESCE(google_email, ?), last_login_at = ? WHERE id = ?').run(
      newHash,
      googleEmailLower,
      nowIso,
      user.id
    );

    const savedSheet = getSavedSpreadsheetMeta();
    const targetSheetId = user.spreadsheet_id || savedSheet.spreadsheetId;
    let syncedToSheets = false;

    if (targetSheetId) {
      try {
        await updateSheetUserPasswordHash(googleAccessToken, targetSheetId, user.email, newHash);
        await appendSheetLogin(googleAccessToken, targetSheetId, {
          id: crypto.randomUUID(),
          username: user.username,
          email: user.email,
          timestamp: nowIso,
          method: 'Redefinição de Senha (Google)',
          status: 'Sucesso',
        });
        syncedToSheets = true;
      } catch (sheetErr: any) {
        if (sheetErr?.message === 'GOOGLE_TOKEN_EXPIRED') {
          return res.status(401).json({
            error: 'Sua autorização do Google expirou. Tente novamente.',
            code: 'GOOGLE_TOKEN_EXPIRED',
          });
        }
        console.warn('Aviso ao atualizar senha no Google Sheets:', sheetErr?.message);
      }
    }

    recordLoginEvent({
      userId: user.id,
      username: user.username,
      email: user.email,
      method: 'Redefinição de Senha (Google)',
      status: 'Sucesso',
    });

    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as StoredUser;
    setSessionCookie(req, res, updatedUser.id);

    return res.json({
      user: toPublicUser(updatedUser),
      syncedToSheets,
      spreadsheetId: updatedUser.spreadsheet_id || savedSheet.spreadsheetId,
      spreadsheetUrl: updatedUser.spreadsheet_url || savedSheet.spreadsheetUrl,
    });
  } catch (err: any) {
    if (err?.message === 'GOOGLE_TOKEN_EXPIRED') {
      return res.status(401).json({
        error: 'Sua autorização do Google expirou. Conecte novamente.',
        code: 'GOOGLE_TOKEN_EXPIRED',
      });
    }
    console.error('Erro em /api/auth/reset-password-google:', err);
    return res.status(500).json({ error: err?.message || 'Erro ao redefinir senha.' });
  }
});

app.post('/api/auth/forgot-password/request', (req, res) => {
  if (!validateSameOriginRequest(req)) {
    return res.status(403).json({ error: 'Origem da requisição não autorizada.' });
  }

  try {
    const rawIdentifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
    const captchaInput = typeof req.body?.captchaInput === 'string' ? req.body.captchaInput : '';
    const captchaToken = typeof req.body?.captchaToken === 'string' ? req.body.captchaToken : '';

    const captchaResult = verifyCaptchaChallenge(captchaInput, captchaToken);
    if (!captchaResult.valid) {
      return res.status(400).json({ error: captchaResult.reason || 'CAPTCHA inválido.' });
    }

    if (!rawIdentifier) {
      return res.status(400).json({ error: 'Informe seu nome de usuário ou e-mail.' });
    }

    const identifierLower = rawIdentifier.toLowerCase();
    const user = db
      .prepare('SELECT * FROM users WHERE username_lower = ? OR email = ?')
      .get(identifierLower, identifierLower) as StoredUser | undefined;

    if (user) {
      const nowIso = new Date().toISOString();
      const expiresIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      db.prepare("DELETE FROM password_resets WHERE user_id = ? AND status = 'pending'").run(user.id);
      db.prepare(
        `INSERT INTO password_resets (id, user_id, username, email, code_hash, status, attempts, expires_at, created_at)
         VALUES (?, ?, ?, ?, NULL, 'pending', 0, ?, ?)`
      ).run(crypto.randomUUID(), user.id, user.username, user.email, expiresIso, nowIso);
    }

    return res.json({
      ok: true,
      message:
        'Solicitação registrada! Peça ao administrador do site o código de recuperação de 8 caracteres para concluir a redefinição abaixo.',
    });
  } catch (err: any) {
    console.error('Erro em /api/auth/forgot-password/request:', err);
    return res.status(500).json({ error: 'Erro ao registrar solicitação de redefinição.' });
  }
});

app.post('/api/auth/forgot-password/confirm', (req, res) => {
  if (!validateSameOriginRequest(req)) {
    return res.status(403).json({ error: 'Origem da requisição não autorizada.' });
  }

  try {
    const rawIdentifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const captchaInput = typeof req.body?.captchaInput === 'string' ? req.body.captchaInput : '';
    const captchaToken = typeof req.body?.captchaToken === 'string' ? req.body.captchaToken : '';

    const captchaResult = verifyCaptchaChallenge(captchaInput, captchaToken);
    if (!captchaResult.valid) {
      return res.status(400).json({ error: captchaResult.reason || 'CAPTCHA inválido.' });
    }

    if (!rawIdentifier || !code) {
      return res.status(400).json({ error: 'Informe o usuário/e-mail e o código de recuperação.' });
    }

    if (newPassword.length < 6 || newPassword.length > 128) {
      return res.status(400).json({ error: 'A nova senha deve conter entre 6 e 128 caracteres.' });
    }

    const identifierLower = rawIdentifier.toLowerCase();
    const user = db
      .prepare('SELECT * FROM users WHERE username_lower = ? OR email = ?')
      .get(identifierLower, identifierLower) as StoredUser | undefined;

    if (!user) {
      return res.status(400).json({ error: 'Código de recuperação inválido ou expirado.' });
    }

    const nowIso = new Date().toISOString();
    const resetRow = db
      .prepare(
        `SELECT * FROM password_resets
         WHERE user_id = ? AND status = 'issued' AND expires_at > ?
         ORDER BY datetime(created_at) DESC
         LIMIT 1`
      )
      .get(user.id, nowIso) as
      | {
          id: string;
          code_hash: string | null;
          attempts: number;
        }
      | undefined;

    if (!resetRow || resetRow.attempts >= 5) {
      return res.status(400).json({
        error: 'Código de recuperação inválido, expirado ou bloqueado por excesso de tentativas.',
      });
    }

    db.prepare('UPDATE password_resets SET attempts = attempts + 1 WHERE id = ?').run(resetRow.id);

    if (!verifyRecoveryCode(code, resetRow.code_hash)) {
      return res.status(400).json({ error: 'Código de recuperação incorreto.' });
    }

    const newHash = hashPassword(newPassword);
    db.prepare('UPDATE users SET password_hash = ?, last_login_at = ? WHERE id = ?').run(
      newHash,
      nowIso,
      user.id
    );
    db.prepare("UPDATE password_resets SET status = 'used', used_at = ? WHERE id = ?").run(
      nowIso,
      resetRow.id
    );

    recordLoginEvent({
      userId: user.id,
      username: user.username,
      email: user.email,
      method: 'Redefinição de Senha (Código)',
      status: 'Sucesso',
    });

    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as StoredUser;
    setSessionCookie(req, res, updatedUser.id);

    const savedSheet = getSavedSpreadsheetMeta();
    return res.json({
      user: toPublicUser(updatedUser),
      syncedToSheets: false,
      spreadsheetId: updatedUser.spreadsheet_id || savedSheet.spreadsheetId,
      spreadsheetUrl: updatedUser.spreadsheet_url || savedSheet.spreadsheetUrl,
    });
  } catch (err: any) {
    console.error('Erro em /api/auth/forgot-password/confirm:', err);
    return res.status(500).json({ error: 'Erro ao redefinir senha com código.' });
  }
});

app.post('/api/sheets/setup', async (req, res) => {
  if (!validateSameOriginRequest(req)) {
    return res.status(403).json({ error: 'Origem da requisição não autorizada.' });
  }

  const googleAccessToken = extractBearerToken(req);
  if (!googleAccessToken) {
    return res.status(401).json({ error: 'Conecte sua conta Google para acessar ou criar a planilha.' });
  }

  try {
    const authUser = getAuthenticatedUserFromRequest(req);
    const customInput =
      typeof req.body?.spreadsheetUrlOrId === 'string'
        ? req.body.spreadsheetUrlOrId.trim()
        : '';

    const savedMeta = getSavedSpreadsheetMeta();
    if (customInput && savedMeta.spreadsheetId && (!authUser || !isUserAdmin(authUser))) {
      return res.status(403).json({
        error: 'Apenas o administrador pode alterar a planilha vinculada do sistema.',
      });
    }

    const sheetMeta = await findOrCreateSpreadsheet(
      googleAccessToken,
      customInput || savedMeta.spreadsheetId,
      Boolean(customInput)
    );

    saveDefaultSpreadsheetMeta(sheetMeta.spreadsheetId, sheetMeta.spreadsheetUrl);

    if (authUser) {
      db.prepare('UPDATE users SET spreadsheet_id = ?, spreadsheet_url = ? WHERE id = ?').run(
        sheetMeta.spreadsheetId,
        sheetMeta.spreadsheetUrl,
        authUser.id
      );
    }

    return res.json({
      spreadsheetId: sheetMeta.spreadsheetId,
      spreadsheetUrl: sheetMeta.spreadsheetUrl,
      title: sheetMeta.title,
    });
  } catch (err: any) {
    if (err?.message === 'GOOGLE_TOKEN_EXPIRED') {
      return res.status(401).json({
        error: 'Sua autorização do Google Sheets expirou. Conecte novamente.',
        code: 'GOOGLE_TOKEN_EXPIRED',
      });
    }
    console.error('Erro em /api/sheets/setup:', err);
    return res.status(500).json({ error: err?.message || 'Erro ao configurar planilha no Google Sheets.' });
  }
});

// --- Admin-Only Routes (Server-Side Role Enforcement) ---

function requireAdminUser(req: express.Request, res: express.Response): StoredUser | null {
  const user = getAuthenticatedUserFromRequest(req);
  if (!user) {
    res.status(401).json({ error: 'Autenticação necessária.' });
    return null;
  }
  if (!isUserAdmin(user)) {
    res.status(403).json({ error: 'Acesso restrito ao administrador do site.' });
    return null;
  }
  return user;
}

app.get('/api/admin/overview', async (req, res) => {
  const admin = requireAdminUser(req, res);
  if (!admin) return;

  try {
    const allUsers = db
      .prepare('SELECT * FROM users ORDER BY datetime(created_at) DESC')
      .all() as StoredUser[];

    const recentLogs = db
      .prepare('SELECT * FROM login_logs ORDER BY datetime(created_at) DESC LIMIT 60')
      .all() as Array<{
      id: string;
      user_id: string | null;
      username: string;
      email: string;
      method: string;
      status: string;
      created_at: string;
    }>;

    const counts = db
      .prepare(
        `SELECT
          COUNT(*) AS totalLogins,
          SUM(CASE WHEN status = 'Sucesso' THEN 1 ELSE 0 END) AS successfulLogins,
          SUM(CASE WHEN status != 'Sucesso' THEN 1 ELSE 0 END) AS failedLogins
        FROM login_logs`
      )
      .get() as { totalLogins: number; successfulLogins: number | null; failedLogins: number | null };

    const savedSheet = getSavedSpreadsheetMeta();
    const googleAccessToken = extractBearerToken(req);
    let sheetPreview: {
      connected: boolean;
      sheetUsersCount: number;
      sheetLoginsCount: number;
    } = {
      connected: false,
      sheetUsersCount: 0,
      sheetLoginsCount: 0,
    };

    if (googleAccessToken && (savedSheet.spreadsheetId || admin.spreadsheet_id)) {
      const targetSheetId = savedSheet.spreadsheetId || admin.spreadsheet_id!;
      try {
        const [sheetUsers, sheetLogins] = await Promise.all([
          readSheetUsers(googleAccessToken, targetSheetId),
          readSheetLogins(googleAccessToken, targetSheetId),
        ]);
        sheetPreview = {
          connected: true,
          sheetUsersCount: sheetUsers.length,
          sheetLoginsCount: sheetLogins.length,
        };
      } catch {
        // Ignore transient sheet read error if token expired
      }
    }

    const passwordResets = db
      .prepare(
        `SELECT id, user_id, username, email, status, expires_at, created_at
         FROM password_resets
         WHERE status IN ('pending', 'issued') AND expires_at > ?
         ORDER BY datetime(created_at) DESC
         LIMIT 25`
      )
      .all(new Date().toISOString()) as Array<{
      id: string;
      user_id: string;
      username: string;
      email: string;
      status: string;
      expires_at: string;
      created_at: string;
    }>;

    return res.json({
      stats: {
        totalUsers: allUsers.length,
        adminUsers: allUsers.filter((u) => isUserAdmin(u)).length,
        totalLogins: counts?.totalLogins || 0,
        successfulLogins: counts?.successfulLogins || 0,
        failedLogins: counts?.failedLogins || 0,
      },
      users: allUsers.map((u) => toPublicUser(u)),
      logs: recentLogs.map((l) => ({
        id: l.id,
        userId: l.user_id,
        username: l.username,
        email: l.email,
        method: l.method,
        status: l.status,
        createdAt: l.created_at,
      })),
      passwordResets: passwordResets.map((r) => ({
        id: r.id,
        userId: r.user_id,
        username: r.username,
        email: r.email,
        status: r.status,
        expiresAt: r.expires_at,
        createdAt: r.created_at,
      })),
      spreadsheet: {
        spreadsheetId: admin.spreadsheet_id || savedSheet.spreadsheetId,
        spreadsheetUrl: admin.spreadsheet_url || savedSheet.spreadsheetUrl,
      },
      sheetPreview,
    });
  } catch (err: any) {
    console.error('Erro em /api/admin/overview:', err);
    return res.status(500).json({ error: err?.message || 'Erro ao carregar painel administrativo.' });
  }
});

app.post('/api/admin/users/:id/recovery-code', (req, res) => {
  if (!validateSameOriginRequest(req)) {
    return res.status(403).json({ error: 'Origem da requisição não autorizada.' });
  }
  const admin = requireAdminUser(req, res);
  if (!admin) return;

  try {
    const targetId = String(req.params.id || '');
    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId) as StoredUser | undefined;
    if (!target) {
      return res.status(404).json({ error: 'Usuário não encontrado.' });
    }

    const code = generateRecoveryCode();
    const codeHash = hashRecoveryCode(code);
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

    db.prepare("DELETE FROM password_resets WHERE user_id = ? AND status IN ('pending', 'issued')").run(
      target.id
    );
    db.prepare(
      `INSERT INTO password_resets (id, user_id, username, email, code_hash, status, attempts, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, 'issued', 0, ?, ?)`
    ).run(crypto.randomUUID(), target.id, target.username, target.email, codeHash, expiresAt, nowIso);

    return res.json({
      code,
      expiresAt,
      userId: target.id,
      username: target.username,
      email: target.email,
    });
  } catch (err: any) {
    console.error('Erro em /api/admin/users/:id/recovery-code:', err);
    return res.status(500).json({ error: 'Erro ao gerar código de recuperação.' });
  }
});

app.post('/api/admin/users/:id/role', (req, res) => {
  if (!validateSameOriginRequest(req)) {
    return res.status(403).json({ error: 'Origem da requisição não autorizada.' });
  }
  const admin = requireAdminUser(req, res);
  if (!admin) return;

  try {
    const targetId = String(req.params.id || '');
    const nextRole = req.body?.role === 'admin' ? 'admin' : 'user';
    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId) as StoredUser | undefined;
    if (!target) {
      return res.status(404).json({ error: 'Usuário não encontrado.' });
    }
    if (target.id === admin.id && nextRole !== 'admin') {
      return res.status(400).json({ error: 'Você não pode remover seu próprio acesso de administrador.' });
    }
    if (isAdminEmail(target.email) && nextRole !== 'admin') {
      return res.status(400).json({ error: 'O e-mail principal de administrador sempre mantém acesso total.' });
    }

    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(nextRole, target.id);
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(target.id) as StoredUser;
    return res.json({ user: toPublicUser(updated) });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Erro ao atualizar papel do usuário.' });
  }
});

app.delete('/api/admin/users/:id', (req, res) => {
  if (!validateSameOriginRequest(req)) {
    return res.status(403).json({ error: 'Origem da requisição não autorizada.' });
  }
  const admin = requireAdminUser(req, res);
  if (!admin) return;

  try {
    const targetId = String(req.params.id || '');
    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId) as StoredUser | undefined;
    if (!target) {
      return res.status(404).json({ error: 'Usuário não encontrado.' });
    }
    if (target.id === admin.id || isAdminEmail(target.email)) {
      return res.status(400).json({ error: 'Não é possível excluir a conta do administrador.' });
    }

    db.prepare('DELETE FROM users WHERE id = ?').run(target.id);
    return res.json({ ok: true, deletedId: target.id });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Erro ao excluir usuário.' });
  }
});

app.post('/api/admin/set-password', (req, res) => {
  if (!validateSameOriginRequest(req)) {
    return res.status(403).json({ error: 'Origem da requisição não autorizada.' });
  }
  const admin = requireAdminUser(req, res);
  if (!admin) return;

  try {
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const nextUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : admin.username;

    if (newPassword.length < 6 || newPassword.length > 128) {
      return res.status(400).json({ error: 'A senha deve conter entre 6 e 128 caracteres.' });
    }
    if (!isValidUsername(nextUsername)) {
      return res.status(400).json({
        error: 'Nome de usuário inválido. Use 3 a 30 caracteres (letras, números, ".", "_" ou "-").',
      });
    }

    const usernameLower = nextUsername.toLowerCase();
    const conflict = db
      .prepare('SELECT id FROM users WHERE username_lower = ? AND id != ?')
      .get(usernameLower, admin.id) as { id: string } | undefined;
    if (conflict) {
      return res.status(409).json({ error: 'Este nome de usuário já está em uso por outra conta.' });
    }

    const passwordHash = hashPassword(newPassword);
    db.prepare('UPDATE users SET username = ?, username_lower = ?, password_hash = ? WHERE id = ?').run(
      nextUsername,
      usernameLower,
      passwordHash,
      admin.id
    );

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(admin.id) as StoredUser;
    return res.json({ user: toPublicUser(updated) });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Erro ao definir senha de administrador.' });
  }
});

app.post('/api/admin/sync-all-sheets', async (req, res) => {
  if (!validateSameOriginRequest(req)) {
    return res.status(403).json({ error: 'Origem da requisição não autorizada.' });
  }
  const admin = requireAdminUser(req, res);
  if (!admin) return;

  const googleAccessToken = extractBearerToken(req);
  if (!googleAccessToken) {
    return res.status(401).json({ error: 'Conecte sua conta Google para sincronizar a planilha.' });
  }

  try {
    const sheetMeta = await findOrCreateSpreadsheet(
      googleAccessToken,
      admin.spreadsheet_id || getSavedSpreadsheetMeta().spreadsheetId
    );
    saveDefaultSpreadsheetMeta(sheetMeta.spreadsheetId, sheetMeta.spreadsheetUrl);

    const allUsers = db.prepare('SELECT * FROM users ORDER BY datetime(created_at) ASC').all() as StoredUser[];
    const existingSheetUsers = await readSheetUsers(googleAccessToken, sheetMeta.spreadsheetId);
    const existingEmails = new Set(existingSheetUsers.map((u) => u.email.toLowerCase()));

    let addedUsers = 0;
    for (const u of allUsers) {
      if (!existingEmails.has(u.email.toLowerCase())) {
        await appendSheetUser(googleAccessToken, sheetMeta.spreadsheetId, {
          id: u.id,
          username: u.username,
          email: u.email,
          passwordHash: u.password_hash,
          provider: u.auth_provider,
          createdAt: u.created_at,
        });
        addedUsers += 1;
      }
    }

    await appendSheetLogin(googleAccessToken, sheetMeta.spreadsheetId, {
      id: crypto.randomUUID(),
      username: admin.username,
      email: admin.email,
      timestamp: new Date().toISOString(),
      method: 'Sincronização Admin',
      status: 'Sucesso',
    });

    db.prepare('UPDATE users SET spreadsheet_id = ?, spreadsheet_url = ? WHERE id = ?').run(
      sheetMeta.spreadsheetId,
      sheetMeta.spreadsheetUrl,
      admin.id
    );

    return res.json({
      addedUsers,
      totalUsers: allUsers.length,
      spreadsheetId: sheetMeta.spreadsheetId,
      spreadsheetUrl: sheetMeta.spreadsheetUrl,
    });
  } catch (err: any) {
    if (err?.message === 'GOOGLE_TOKEN_EXPIRED') {
      return res.status(401).json({
        error: 'Sua autorização do Google expirou. Conecte novamente.',
        code: 'GOOGLE_TOKEN_EXPIRED',
      });
    }
    return res.status(500).json({ error: err?.message || 'Erro ao sincronizar usuários com o Google Sheets.' });
  }
});

// Endpoint for Speech Generation (TTS)
app.post('/api/generate-speech', async (req, res) => {
  try {
    const authUser = getAuthenticatedUserFromRequest(req);
    const guestUsed = getGuestGenerationsUsed(req);

    if (!authUser && guestUsed >= GUEST_GENERATION_LIMIT) {
      return res.status(403).json({
        error: 'Limite de 2 gerações de áudio no modo visitante atingido. Faça login ou cadastre-se para liberar gerações ilimitadas.',
        code: 'GUEST_LIMIT_REACHED',
        guestUsage: {
          used: GUEST_GENERATION_LIMIT,
          limit: GUEST_GENERATION_LIMIT,
        },
      });
    }

    const { text, voiceName, nuancePrompt, tonePrompt, languageInstruction } = req.body;

    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Texto não fornecido para conversão em áudio.' });
    }

    const ai = getGeminiClient();

    // Standard Gemini TTS model for speech generation
    const model = 'gemini-3.8-flash-lite-tts';

    // Build style description from language, nuance and tone
    const styleParts: string[] = [];
    if (languageInstruction) {
      styleParts.push(languageInstruction);
    }
    if (nuancePrompt) {
      styleParts.push(nuancePrompt);
    }
    if (tonePrompt) {
      styleParts.push(tonePrompt);
    }
    const styleDescription = styleParts.join('. ');

    const cleanText = text.trim();
    const validVoice = voiceName || 'Kore';

    if (!authUser && validVoice !== 'Kore' && validVoice !== 'Fenrir') {
      return res.status(403).json({
        error: 'No modo visitante apenas 1 voz feminina e 1 voz masculina estão disponíveis. Faça cadastro ou login.',
      });
    }

    const partObj: { text: string; speechMetadata?: { style?: string } } = {
      text: cleanText,
    };
    if (styleDescription) {
      partObj.speechMetadata = { style: styleDescription };
    }

    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          role: 'user',
          parts: [partObj],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: validVoice },
          },
        },
      },
    });

    const candidate = response.candidates?.[0];
    const part = candidate?.content?.parts?.[0];
    const audioBase64 = part?.inlineData?.data;
    const mimeType = part?.inlineData?.mimeType || 'audio/wav';

    if (!audioBase64) {
      return res.status(502).json({
        error: 'Nenhum dado de áudio foi retornado pelo modelo Gemini.',
      });
    }

    let updatedGuestUsed = guestUsed;
    if (!authUser) {
      updatedGuestUsed = Math.min(GUEST_GENERATION_LIMIT, guestUsed + 1);
      setGuestGenerationsUsedCookie(req, res, updatedGuestUsed);
    }

    return res.json({
      audioBase64,
      mimeType,
      guestUsage: authUser
        ? null
        : {
            used: updatedGuestUsed,
            limit: GUEST_GENERATION_LIMIT,
          },
    });
  } catch (error: any) {
    console.error('Erro na rota /api/generate-speech:', error);
    const message = error?.message || 'Erro ao gerar áudio com o modelo Gemini.';
    return res.status(500).json({ error: message });
  }
});

// Start Express + Vite
async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Erro fatal ao iniciar servidor:', err);
});
