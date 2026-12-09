const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Lê e extrai texto limpo de arquivos .txt, .doc e .docx no navegador.
 */
export async function extractTextFromFile(file: File): Promise<string> {
  if (file.size === 0) {
    throw new Error('O arquivo selecionado está vazio.');
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error('O arquivo excede o limite máximo de 10 MB.');
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (!['txt', 'doc', 'docx'].includes(ext)) {
    throw new Error('Formato não suportado. Selecione um arquivo .txt, .doc ou .docx.');
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  // 1. Verifica assinatura ZIP (DOCX padrão)
  const isZip =
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04;

  if (isZip || ext === 'docx') {
    if (!isZip) {
      // Pode ser um arquivo texto/RTF salvo com extensão .docx
      const fallback = tryParseNonBinaryDocument(bytes);
      if (fallback !== null) return normalizeExtractedText(fallback);
      throw new Error('O arquivo .docx não possui uma estrutura Word válida.');
    }

    const mammothModule = await import('mammoth');
    const mammoth = mammothModule.default ?? mammothModule;
    const result = await mammoth.extractRawText({ arrayBuffer: buffer });
    const cleaned = normalizeExtractedText(result.value || '');
    if (!cleaned) {
      throw new Error('Não foi possível encontrar texto legível neste arquivo .docx.');
    }
    return cleaned;
  }

  // 2. Verifica assinatura OLE2 Compound File (DOC binário clássico Word 97-2003)
  const isOle2 =
    bytes.length >= 8 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0 &&
    bytes[4] === 0xa1 &&
    bytes[5] === 0xb1 &&
    bytes[6] === 0x1a &&
    bytes[7] === 0xe1;

  if (isOle2) {
    const docText = extractTextFromLegacyDoc(bytes);
    const cleaned = normalizeExtractedText(docText);
    if (!cleaned) {
      throw new Error('Não foi possível extrair texto legível deste arquivo .doc.');
    }
    return cleaned;
  }

  // 3. Verifica se um arquivo .doc é na verdade RTF, HTML ou texto simples
  if (ext === 'doc') {
    const nonBinary = tryParseNonBinaryDocument(bytes);
    if (nonBinary !== null) {
      const cleaned = normalizeExtractedText(nonBinary);
      if (!cleaned) {
        throw new Error('O arquivo .doc não contém texto legível.');
      }
      return cleaned;
    }
  }

  // 4. Arquivo .txt padrão (com detecção de BOM / UTF-8 / Latin-1)
  const plain = decodePlainText(bytes);
  const cleaned = normalizeExtractedText(plain);
  if (!cleaned) {
    throw new Error('O arquivo de texto não possui conteúdo legível.');
  }
  return cleaned;
}

function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function decodePlainText(bytes: Uint8Array): string {
  // UTF-8 BOM
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(bytes.subarray(3));
  }
  // UTF-16 LE BOM
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  }
  // UTF-16 BE BOM
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(bytes.subarray(2));
  }

  const utf8 = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  // Se houver caracteres de substituição UTF-8, tenta Windows-1252 / ISO-8859-1
  if (utf8.includes('\uFFFD')) {
    try {
      return new TextDecoder('windows-1252').decode(bytes);
    } catch {
      return new TextDecoder('iso-8859-1').decode(bytes);
    }
  }
  return utf8;
}

function tryParseNonBinaryDocument(bytes: Uint8Array): string | null {
  const head = new TextDecoder('ascii', { fatal: false }).decode(bytes.subarray(0, 512)).trimStart();
  if (head.startsWith('{\\rtf')) {
    return parseRtfToPlainText(decodePlainText(bytes));
  }
  if (/^<!doctype\s+html|^<html/i.test(head)) {
    const html = decodePlainText(bytes);
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    return doc.body?.textContent || '';
  }
  // Verifica se é texto imprimível (sem muitos bytes nulos ou de controle)
  let controlCount = 0;
  const sampleLen = Math.min(bytes.length, 1024);
  for (let i = 0; i < sampleLen; i++) {
    const b = bytes[i];
    if (b < 32 && b !== 9 && b !== 10 && b !== 13) {
      controlCount++;
    }
  }
  if (sampleLen > 0 && controlCount / sampleLen < 0.05) {
    return decodePlainText(bytes);
  }
  return null;
}

function parseRtfToPlainText(rtf: string): string {
  // Remove grupos de cabeçalho/estilo/fontes comuns do RTF
  let output = '';
  let depth = 0;
  let skipDepth = -1;
  let i = 0;

  const skipDestinations = new Set([
    'fonttbl',
    'colortbl',
    'stylesheet',
    'info',
    'pict',
    'object',
    'header',
    'footer',
    'headerl',
    'headerr',
    'headerf',
    'footerl',
    'footerr',
    'footerf',
    'footnote',
    'xe',
    'tc',
    'rxe',
    'bkmkstart',
    'bkmkend',
    'listtable',
    'listoverridetable',
    'revtbl',
    'rsidtbl',
    'generator',
    'xmlnstbl',
    'themedata',
    'colorschememapping',
    'latentstyles',
    'datastore',
  ]);

  let ucSkip = 1;
  const ucStack: number[] = [];

  while (i < rtf.length) {
    const ch = rtf[i];

    if (ch === '{') {
      depth++;
      ucStack.push(ucSkip);
      i++;
      continue;
    }

    if (ch === '}') {
      if (skipDepth === depth) {
        skipDepth = -1;
      }
      depth = Math.max(0, depth - 1);
      ucSkip = ucStack.pop() ?? 1;
      i++;
      continue;
    }

    if (ch === '\\') {
      i++;
      if (i >= rtf.length) break;
      const next = rtf[i];

      // Sequência hexadecimal \'hh (Windows-1252)
      if (next === "'") {
        const hex = rtf.slice(i + 1, i + 3);
        i += 3;
        if (skipDepth === -1 && /^[0-9a-fA-F]{2}$/.test(hex)) {
          const byte = parseInt(hex, 16);
          output += new TextDecoder('windows-1252').decode(new Uint8Array([byte]));
        }
        continue;
      }

      if (next === '*') {
        if (skipDepth === -1) skipDepth = depth;
        i++;
        continue;
      }

      if (next === '\\' || next === '{' || next === '}') {
        if (skipDepth === -1) output += next;
        i++;
        continue;
      }

      if (next === '~') {
        if (skipDepth === -1) output += ' ';
        i++;
        continue;
      }

      if (next === '\r' || next === '\n') {
        if (skipDepth === -1) output += '\n';
        i++;
        continue;
      }

      // Palavra de controle
      const match = /^([a-zA-Z]+)(-?\d+)? ?/.exec(rtf.slice(i));
      if (match) {
        const word = match[1];
        const param = match[2] ? parseInt(match[2], 10) : null;
        i += match[0].length;

        if (skipDestinations.has(word) && skipDepth === -1) {
          skipDepth = depth;
          continue;
        }

        if (word === 'uc' && param !== null) {
          ucSkip = param;
          continue;
        }

        if (word === 'u' && param !== null) {
          if (skipDepth === -1) {
            const code = param < 0 ? param + 65536 : param;
            output += String.fromCharCode(code);
          }
          // Pula caracteres substitutos após \uN
          for (let s = 0; s < ucSkip && i < rtf.length; s++) {
            if (rtf[i] === '\\' && rtf[i + 1] === "'") {
              i += 4;
            } else if (rtf[i] !== '{' && rtf[i] !== '}') {
              i++;
            }
          }
          continue;
        }

        if (skipDepth === -1) {
          if (word === 'par' || word === 'line') output += '\n';
          else if (word === 'tab') output += '\t';
          else if (word === 'emdash') output += '—';
          else if (word === 'endash') output += '–';
          else if (word === 'lquote') output += '‘';
          else if (word === 'rquote') output += '’';
          else if (word === 'ldblquote') output += '“';
          else if (word === 'rdblquote') output += '”';
        }
        continue;
      }

      i++;
      continue;
    }

    if (ch !== '\r' && ch !== '\n' && skipDepth === -1) {
      output += ch;
    }
    i++;
  }

  return output;
}

/**
 * Extrai texto de arquivos .doc (OLE2 / Word Binary Format 97-2003) via PieceTable (CLX).
 */
function extractTextFromLegacyDoc(bytes: Uint8Array): string {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  try {
    const sectorShift = view.getUint16(0x1e, true);
    const sectorSize = 1 << sectorShift;
    const firstDirSector = view.getInt32(0x30, true);

    const readSector = (sectorIndex: number): Uint8Array => {
      const offset = (sectorIndex + 1) * sectorSize;
      if (offset < 0 || offset + sectorSize > bytes.length) {
        return bytes.subarray(Math.max(0, offset), Math.min(bytes.length, offset + sectorSize));
      }
      return bytes.subarray(offset, offset + sectorSize);
    };

    // Constrói tabela FAT a partir dos setores DIFAT no cabeçalho (até 109 entradas em 0x4C)
    const fatSectors: number[] = [];
    for (let i = 0; i < 109; i++) {
      const sec = view.getInt32(0x4c + i * 4, true);
      if (sec < 0) break;
      fatSectors.push(sec);
    }

    // Caso haja setores DIFAT encadeados
    let difatSec = view.getInt32(0x44, true);
    const numDifatSectors = view.getInt32(0x48, true);
    for (let d = 0; d < numDifatSectors && difatSec >= 0; d++) {
      const secBytes = readSector(difatSec);
      const secView = new DataView(secBytes.buffer, secBytes.byteOffset, secBytes.byteLength);
      const entriesPerSec = Math.floor(sectorSize / 4) - 1;
      for (let j = 0; j < entriesPerSec; j++) {
        const s = secView.getInt32(j * 4, true);
        if (s >= 0) fatSectors.push(s);
      }
      difatSec = secView.getInt32(entriesPerSec * 4, true);
    }

    const entriesPerFat = Math.floor(sectorSize / 4);
    const fat: number[] = [];
    for (const fSec of fatSectors) {
      const secBytes = readSector(fSec);
      const secView = new DataView(secBytes.buffer, secBytes.byteOffset, secBytes.byteLength);
      for (let j = 0; j < Math.floor(secBytes.length / 4); j++) {
        fat.push(secView.getInt32(j * 4, true));
      }
    }

    const readStream = (startSector: number, size: number): Uint8Array => {
      const chunks: Uint8Array[] = [];
      let sec = startSector;
      let remaining = size;
      const visited = new Set<number>();

      while (sec >= 0 && remaining > 0 && !visited.has(sec)) {
        visited.add(sec);
        const secData = readSector(sec);
        const take = Math.min(secData.length, remaining);
        chunks.push(secData.subarray(0, take));
        remaining -= take;
        sec = sec < fat.length ? fat[sec] : -2;
      }

      const out = new Uint8Array(chunks.reduce((acc, c) => acc + c.length, 0));
      let pos = 0;
      for (const c of chunks) {
        out.set(c, pos);
        pos += c.length;
      }
      return out;
    };

    const readDirectoryChain = (startSector: number): Uint8Array => {
      const chunks: Uint8Array[] = [];
      let sec = startSector;
      const visited = new Set<number>();
      while (sec >= 0 && !visited.has(sec) && visited.size < 2000) {
        visited.add(sec);
        chunks.push(readSector(sec));
        sec = sec < fat.length ? fat[sec] : -2;
      }
      const out = new Uint8Array(chunks.reduce((acc, c) => acc + c.length, 0));
      let pos = 0;
      for (const c of chunks) {
        out.set(c, pos);
        pos += c.length;
      }
      return out;
    };

    const dirBytes = readDirectoryChain(firstDirSector);
    const dirView = new DataView(dirBytes.buffer, dirBytes.byteOffset, dirBytes.byteLength);

    interface DirEntry {
      name: string;
      startSector: number;
      size: number;
      type: number;
    }

    const entries: DirEntry[] = [];
    for (let off = 0; off + 128 <= dirBytes.length; off += 128) {
      const nameLen = dirView.getUint16(off + 0x40, true);
      const type = dirBytes[off + 0x42];
      if (type === 0 || nameLen < 2 || nameLen > 64) continue;
      const name = new TextDecoder('utf-16le').decode(
        dirBytes.subarray(off, off + nameLen - 2)
      );
      const startSector = dirView.getInt32(off + 0x74, true);
      const size = dirView.getUint32(off + 0x78, true);
      entries.push({ name, startSector, size, type });
    }

    const rootEntry = entries.find((e) => e.type === 5);
    const wordDocEntry = entries.find((e) => e.name === 'WordDocument');
    if (!wordDocEntry) {
      return fallbackExtractReadableDocText(bytes);
    }

    const miniSectorCutoff = view.getUint32(0x38, true) || 4096;
    const miniFatStart = view.getInt32(0x3c, true);
    const miniStreamBytes =
      rootEntry && rootEntry.startSector >= 0
        ? readStream(rootEntry.startSector, rootEntry.size)
        : new Uint8Array(0);

    const miniFat: number[] = [];
    if (miniFatStart >= 0) {
      const mfBytes = readDirectoryChain(miniFatStart);
      const mfView = new DataView(mfBytes.buffer, mfBytes.byteOffset, mfBytes.byteLength);
      for (let j = 0; j < Math.floor(mfBytes.length / 4); j++) {
        miniFat.push(mfView.getInt32(j * 4, true));
      }
    }

    const getEntryBytes = (entry: DirEntry): Uint8Array => {
      if (entry.size < miniSectorCutoff && entry.type !== 5 && miniStreamBytes.length > 0) {
        const out = new Uint8Array(entry.size);
        let sec = entry.startSector;
        let pos = 0;
        const visited = new Set<number>();
        while (sec >= 0 && pos < entry.size && !visited.has(sec)) {
          visited.add(sec);
          const off = sec * 64;
          const take = Math.min(64, entry.size - pos, Math.max(0, miniStreamBytes.length - off));
          if (take <= 0) break;
          out.set(miniStreamBytes.subarray(off, off + take), pos);
          pos += take;
          sec = sec < miniFat.length ? miniFat[sec] : -2;
        }
        return out;
      }
      return readStream(entry.startSector, entry.size);
    };

    const wordDoc = getEntryBytes(wordDocEntry);
    if (wordDoc.length < 0x1aa) {
      return fallbackExtractReadableDocText(bytes);
    }

    const wordView = new DataView(wordDoc.buffer, wordDoc.byteOffset, wordDoc.byteLength);
    const flags = wordView.getUint16(0x0a, true);
    const use1Table = (flags & 0x0200) !== 0;
    const tableName = use1Table ? '1Table' : '0Table';
    const tableEntry = entries.find((e) => e.name === tableName);

    if (tableEntry) {
      const tableBytes = getEntryBytes(tableEntry);
      const fcClx = wordView.getUint32(0x01a2, true);
      const lcbClx = wordView.getUint32(0x01a6, true);

      if (lcbClx > 0 && fcClx + lcbClx <= tableBytes.length) {
        const clx = tableBytes.subarray(fcClx, fcClx + lcbClx);
        const clxView = new DataView(clx.buffer, clx.byteOffset, clx.byteLength);
        let pos = 0;

        // Pula blocos Prc (0x01) até achar Pcdt (0x02)
        while (pos < clx.length && clx[pos] === 0x01) {
          if (pos + 3 > clx.length) break;
          const cbGrpprl = clxView.getUint16(pos + 1, true);
          pos += 3 + cbGrpprl;
        }

        if (pos + 5 <= clx.length && clx[pos] === 0x02) {
          const lcb = clxView.getUint32(pos + 1, true);
          const pcdtStart = pos + 5;
          const nPieces = Math.floor((lcb - 4) / 12);

          if (nPieces > 0 && pcdtStart + (nPieces + 1) * 4 + nPieces * 8 <= clx.length) {
            const cps: number[] = [];
            for (let p = 0; p <= nPieces; p++) {
              cps.push(clxView.getUint32(pcdtStart + p * 4, true));
            }

            const pcdArrayStart = pcdtStart + (nPieces + 1) * 4;
            let textOut = '';

            for (let p = 0; p < nPieces; p++) {
              const charCount = cps[p + 1] - cps[p];
              if (charCount <= 0) continue;

              const pcdOffset = pcdArrayStart + p * 8;
              const fcRaw = clxView.getUint32(pcdOffset + 2, true);
              const isCompressed = (fcRaw & 0x40000000) !== 0;
              const fcOffset = fcRaw & 0x3fffffff;

              if (isCompressed) {
                const start = Math.floor(fcOffset / 2);
                const end = Math.min(wordDoc.length, start + charCount);
                if (start < end) {
                  textOut += new TextDecoder('windows-1252').decode(wordDoc.subarray(start, end));
                }
              } else {
                const start = fcOffset;
                const end = Math.min(wordDoc.length, start + charCount * 2);
                if (start < end) {
                  textOut += new TextDecoder('utf-16le').decode(wordDoc.subarray(start, end));
                }
              }
            }

            const cleaned = cleanWordControlChars(textOut);
            if (cleaned.trim()) {
              return cleaned;
            }
          }
        }
      }
    }

    // Fallback usando ccpText do FIB (Word 6/95 ou documentos simples)
    const fcMin = wordView.getUint32(0x18, true);
    const fcMac = wordView.getUint32(0x1c, true);
    if (fcMac > fcMin && fcMac <= wordDoc.length) {
      const raw = new TextDecoder('windows-1252').decode(wordDoc.subarray(fcMin, fcMac));
      const cleaned = cleanWordControlChars(raw);
      if (cleaned.trim()) return cleaned;
    }

    return fallbackExtractReadableDocText(wordDoc);
  } catch {
    return fallbackExtractReadableDocText(bytes);
  }
}

function cleanWordControlChars(raw: string): string {
  let out = '';
  let inField = false;

  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (code === 0x13) {
      // Início de campo (ex: HYPERLINK, PAGE)
      inField = true;
      continue;
    }
    if (code === 0x14) {
      // Separador: o texto visível do campo vem a seguir
      inField = false;
      continue;
    }
    if (code === 0x15) {
      inField = false;
      continue;
    }
    if (inField) continue;

    if (code === 0x0d || code === 0x0b) {
      out += '\n';
    } else if (code === 0x07) {
      // Marcador de célula/linha de tabela
      out += '\t';
    } else if (code === 0x09 || code >= 0x20) {
      out += raw[i];
    }
  }

  return out;
}

function fallbackExtractReadableDocText(bytes: Uint8Array): string {
  const decoded = new TextDecoder('windows-1252').decode(bytes);
  const matches = decoded.match(/[A-Za-zÀ-ÿ0-9.,;:!?()'"\-\s]{16,}/g);
  return matches ? matches.join('\n') : '';
}
