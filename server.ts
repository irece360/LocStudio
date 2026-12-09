import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = parseInt(process.env.PORT || '3000', 10);

app.use(express.json({ limit: '10mb' }));

// Helper to initialize Gemini client on server
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Chave de API do Gemini não configurada (GEMINI_API_KEY). Verifique o painel Settings > Secrets.');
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

// Endpoint for Speech Generation (TTS)
app.post('/api/generate-speech', async (req, res) => {
  try {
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
    const validVoice = voiceName || 'Puck';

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

    return res.json({
      audioBase64,
      mimeType,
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
