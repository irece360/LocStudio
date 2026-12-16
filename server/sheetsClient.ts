export interface SheetUserRow {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  provider: string;
  createdAt: string;
}

export interface SheetLoginRow {
  id: string;
  username: string;
  email: string;
  timestamp: string;
  method: string;
  status: string;
}

export interface SpreadsheetInfo {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
}

const SPREADSHEET_TITLE = 'LocStudio AI - Usuários e Logins';
const USERS_TAB = 'Cadastros';
const LOGINS_TAB = 'Logins';

const USERS_HEADERS = ['ID', 'Nome de Usuário', 'E-mail', 'Hash da Senha', 'Provedor', 'Criado Em'];
const LOGINS_HEADERS = ['ID', 'Nome de Usuário', 'E-mail', 'Data e Hora', 'Método', 'Status'];

export function extractSpreadsheetId(input: string | null | undefined): string | null {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{10,128})/);
  if (urlMatch?.[1]) return urlMatch[1];
  if (/^[a-zA-Z0-9_-]{10,128}$/.test(trimmed)) return trimmed;
  return null;
}

async function parseGoogleError(res: Response): Promise<string> {
  const text = await res.text().catch(() => '');
  try {
    const json = JSON.parse(text);
    if (json?.error?.message) return String(json.error.message);
  } catch {
    // ignore JSON parse error
  }
  return text || `HTTP ${res.status}`;
}

async function googleFetch(url: string, accessToken: string, init: RequestInit = {}): Promise<Response> {
  return fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
}

async function ensureTabsAndHeaders(
  accessToken: string,
  spreadsheetId: string,
  existingTabs: string[]
): Promise<void> {
  const missingTabs: string[] = [];
  if (!existingTabs.includes(USERS_TAB)) missingTabs.push(USERS_TAB);
  if (!existingTabs.includes(LOGINS_TAB)) missingTabs.push(LOGINS_TAB);

  if (missingTabs.length > 0) {
    const addRes = await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      accessToken,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: missingTabs.map((title) => ({
            addSheet: { properties: { title } },
          })),
        }),
      }
    );
    if (!addRes.ok) {
      const errText = await addRes.text().catch(() => '');
      throw new Error(`Falha ao criar abas na planilha (${addRes.status}): ${errText}`);
    }
  }

  // Ensure headers exist in A1:F1 of both tabs
  const checkHeader = async (tab: string, headers: string[]) => {
    const range = encodeURIComponent(`${tab}!A1:F1`);
    const res = await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}`,
      accessToken
    );
    if (!res.ok) return;
    const data = await res.json();
    const firstRow = data?.values?.[0];
    if (!Array.isArray(firstRow) || firstRow.length === 0) {
      await googleFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}?valueInputOption=USER_ENTERED`,
        accessToken,
        {
          method: 'PUT',
          body: JSON.stringify({ values: [headers] }),
        }
      );
    }
  };

  await checkHeader(USERS_TAB, USERS_HEADERS);
  await checkHeader(LOGINS_TAB, LOGINS_HEADERS);
}

export async function findOrCreateSpreadsheet(
  accessToken: string,
  preferredSpreadsheetIdOrUrl?: string | null,
  requireExplicitMatch?: boolean
): Promise<SpreadsheetInfo> {
  const preferredSpreadsheetId = extractSpreadsheetId(preferredSpreadsheetIdOrUrl);

  if (requireExplicitMatch && preferredSpreadsheetIdOrUrl && !preferredSpreadsheetId) {
    throw new Error('Link ou ID da planilha do Google Sheets inválido.');
  }

  // 1. Check preferred ID if provided
  if (preferredSpreadsheetId) {
    const metaRes = await googleFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(preferredSpreadsheetId)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title`,
      accessToken
    );
    if (metaRes.status === 401) {
      throw new Error('GOOGLE_TOKEN_EXPIRED');
    }
    if (metaRes.ok) {
      const meta = await metaRes.json();
      const tabs = (meta.sheets || []).map((s: any) => s?.properties?.title).filter(Boolean);
      await ensureTabsAndHeaders(accessToken, meta.spreadsheetId, tabs);
      return {
        spreadsheetId: meta.spreadsheetId,
        spreadsheetUrl: meta.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${meta.spreadsheetId}`,
        title: meta.properties?.title || SPREADSHEET_TITLE,
      };
    }
    if (requireExplicitMatch) {
      const detail = await parseGoogleError(metaRes);
      throw new Error(`Não foi possível acessar a planilha informada (${metaRes.status}): ${detail}`);
    }
  }

  // 2. Search Google Drive (drive.file scope sees app-created files)
  const query = `name = '${SPREADSHEET_TITLE}' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`;
  const searchRes = await googleFetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name,webViewLink)&pageSize=5`,
    accessToken
  );

  if (searchRes.status === 401) {
    throw new Error('GOOGLE_TOKEN_EXPIRED');
  }

  if (searchRes.ok) {
    const searchData = await searchRes.json();
    const match = searchData?.files?.[0];
    if (match?.id) {
      const metaRes = await googleFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(match.id)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title`,
        accessToken
      );
      if (metaRes.ok) {
        const meta = await metaRes.json();
        const tabs = (meta.sheets || []).map((s: any) => s?.properties?.title).filter(Boolean);
        await ensureTabsAndHeaders(accessToken, meta.spreadsheetId, tabs);
        return {
          spreadsheetId: meta.spreadsheetId,
          spreadsheetUrl: meta.spreadsheetUrl || match.webViewLink || `https://docs.google.com/spreadsheets/d/${meta.spreadsheetId}`,
          title: meta.properties?.title || SPREADSHEET_TITLE,
        };
      }
    }
  }

  // 3. Create new spreadsheet with Cadastros & Logins tabs
  const createRes = await googleFetch('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title: SPREADSHEET_TITLE },
      sheets: [
        { properties: { title: USERS_TAB } },
        { properties: { title: LOGINS_TAB } },
      ],
    }),
  });

  if (createRes.status === 401) {
    throw new Error('GOOGLE_TOKEN_EXPIRED');
  }

  if (!createRes.ok) {
    const errBody = await parseGoogleError(createRes);
    throw new Error(`Não foi possível criar a planilha no Google Sheets (${createRes.status}): ${errBody}`);
  }

  const created = await createRes.json();
  const spreadsheetId = created.spreadsheetId as string;
  await ensureTabsAndHeaders(accessToken, spreadsheetId, [USERS_TAB, LOGINS_TAB]);

  return {
    spreadsheetId,
    spreadsheetUrl: created.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}`,
    title: SPREADSHEET_TITLE,
  };
}

export async function readSheetUsers(
  accessToken: string,
  spreadsheetId: string
): Promise<SheetUserRow[]> {
  const range = encodeURIComponent(`${USERS_TAB}!A2:F`);
  const res = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}`,
    accessToken
  );

  if (res.status === 401) {
    throw new Error('GOOGLE_TOKEN_EXPIRED');
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Erro ao ler usuários do Google Sheets (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const rows: string[][] = Array.isArray(data?.values) ? data.values : [];
  return rows
    .filter((row) => Array.isArray(row) && row.length >= 3 && row[1] && row[2])
    .map((row) => ({
      id: String(row[0] || ''),
      username: String(row[1] || '').trim(),
      email: String(row[2] || '').trim().toLowerCase(),
      passwordHash: String(row[3] || ''),
      provider: String(row[4] || 'credentials'),
      createdAt: String(row[5] || ''),
    }));
}

export async function appendSheetUser(
  accessToken: string,
  spreadsheetId: string,
  user: SheetUserRow
): Promise<void> {
  const range = encodeURIComponent(`${USERS_TAB}!A:F`);
  const res = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [[user.id, user.username, user.email, user.passwordHash, user.provider, user.createdAt]],
      }),
    }
  );

  if (res.status === 401) {
    throw new Error('GOOGLE_TOKEN_EXPIRED');
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Erro ao salvar cadastro no Google Sheets (${res.status}): ${errText}`);
  }
}

export async function updateSheetUserPasswordHash(
  accessToken: string,
  spreadsheetId: string,
  email: string,
  newPasswordHash: string
): Promise<boolean> {
  const range = encodeURIComponent(`${USERS_TAB}!A2:F`);
  const res = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}`,
    accessToken
  );

  if (res.status === 401) {
    throw new Error('GOOGLE_TOKEN_EXPIRED');
  }
  if (!res.ok) {
    return false;
  }

  const data = await res.json();
  const rows: string[][] = Array.isArray(data?.values) ? data.values : [];
  const normalizedTarget = email.trim().toLowerCase();
  const matchIdx = rows.findIndex(
    (row) => Array.isArray(row) && String(row[2] || '').trim().toLowerCase() === normalizedTarget
  );
  if (matchIdx === -1) {
    return false;
  }

  const sheetRowNumber = matchIdx + 2;
  const cellRange = encodeURIComponent(`${USERS_TAB}!D${sheetRowNumber}`);
  const updateRes = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${cellRange}?valueInputOption=RAW`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({ values: [[newPasswordHash]] }),
    }
  );
  return updateRes.ok;
}

export async function appendSheetLogin(
  accessToken: string,
  spreadsheetId: string,
  loginRow: SheetLoginRow
): Promise<void> {
  const range = encodeURIComponent(`${LOGINS_TAB}!A:F`);
  const res = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [[
          loginRow.id,
          loginRow.username,
          loginRow.email,
          loginRow.timestamp,
          loginRow.method,
          loginRow.status,
        ]],
      }),
    }
  );

  if (res.status === 401) {
    throw new Error('GOOGLE_TOKEN_EXPIRED');
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Erro ao registrar login no Google Sheets (${res.status}): ${errText}`);
  }
}

export async function readSheetLogins(
  accessToken: string,
  spreadsheetId: string
): Promise<SheetLoginRow[]> {
  const range = encodeURIComponent(`${LOGINS_TAB}!A2:F`);
  const res = await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}`,
    accessToken
  );

  if (res.status === 401) {
    throw new Error('GOOGLE_TOKEN_EXPIRED');
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Erro ao ler logins do Google Sheets (${res.status}): ${errText}`);
  }

  const data = await res.json();
  const rows: string[][] = Array.isArray(data?.values) ? data.values : [];
  return rows
    .filter((row) => Array.isArray(row) && row.length >= 4 && row[1])
    .map((row) => ({
      id: String(row[0] || ''),
      username: String(row[1] || '').trim(),
      email: String(row[2] || '').trim().toLowerCase(),
      timestamp: String(row[3] || ''),
      method: String(row[4] || ''),
      status: String(row[5] || ''),
    }));
}

export async function fetchGoogleUserProfile(
  accessToken: string
): Promise<{ email: string; emailVerified: boolean; name: string; sub?: string }> {
  const res = await googleFetch('https://www.googleapis.com/oauth2/v3/userinfo', accessToken);
  if (res.status === 401) {
    throw new Error('GOOGLE_TOKEN_EXPIRED');
  }
  if (!res.ok) {
    throw new Error('Não foi possível validar sua conta Google.');
  }
  const info = await res.json();
  if (!info?.email) {
    throw new Error('E-mail da conta Google não disponível.');
  }
  return {
    email: String(info.email).trim().toLowerCase(),
    emailVerified: Boolean(info.email_verified),
    name: String(info.name || info.email.split('@')[0] || 'Usuário'),
    sub: info.sub ? String(info.sub) : undefined,
  };
}
