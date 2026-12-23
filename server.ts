import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import {
  PIANO_MENTOR_SYSTEM_INSTRUCTION,
  SONG_SHEET_JSON_SCHEMA,
  SONG_TRANSCRIBE_SYSTEM_INSTRUCTION,
  classifyAttachmentMime,
  extractJsonFromText,
  formatPreAnalysisSummary,
  normalizeSongSheet,
  type PreAnalysisPayload,
} from './server/pianoMath.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.AI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error('AI_API_KEY is not configured yet. Please add your Gemini API key in Settings > Secrets.');
    (err as Error & { status?: number }).status = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getHttpStatus(err: unknown): number {
  const e = err as { status?: number; statusCode?: number; code?: number };
  if (typeof e?.status === 'number') return e.status;
  if (typeof e?.statusCode === 'number') return e.statusCode;
  if (typeof e?.code === 'number' && e.code >= 400 && e.code < 600) return e.code;
  const msg = err instanceof Error ? err.message : String(err);
  if (/PERMISSION_DENIED|API_KEY_INVALID/i.test(msg)) return 403;
  if (/RESOURCE_EXHAUSTED|429/i.test(msg)) return 429;
  if (/NOT_FOUND|404/i.test(msg)) return 404;
  return 500;
}

function formatPublicErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : 'Unexpected server error.';
  if (/AI_API_KEY is not configured/i.test(raw)) return raw;
  if (/API_KEY_INVALID|PERMISSION_DENIED/i.test(raw)) {
    return 'Gemini API key error. Please check your key in Settings > Secrets.';
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(raw)) {
    return 'Gemini API rate limit or quota reached. Wait briefly or check billing in Settings > Secrets.';
  }
  if (/NOT_FOUND|404/i.test(raw)) {
    return `Gemini model "${MODEL_NAME}" was not found for this endpoint.`;
  }
  return raw.slice(0, 320);
}

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      const status = getHttpStatus(err);
      const transient = status === 429 || status === 503 || status === 502 || status === 504;
      if (!transient || attempt >= maxRetries) throw err;
      const delayMs = 650 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      attempt++;
    }
  }
}

interface IncomingAttachment {
  name?: string;
  mimeType?: string;
  data?: string; // base64 without data: prefix
}

interface IncomingHistoryItem {
  role?: 'user' | 'assistant';
  text?: string;
}

function stripDataUrlPrefix(b64: string): string {
  const idx = b64.indexOf(',');
  if (b64.startsWith('data:') && idx >= 0) {
    return b64.slice(idx + 1).trim();
  }
  return b64.trim();
}

function buildInputBlocksFromAttachment(att: IncomingAttachment) {
  const name = typeof att.name === 'string' ? att.name.slice(0, 120) : 'attachment';
  const rawData = typeof att.data === 'string' ? stripDataUrlPrefix(att.data) : '';
  if (!rawData) {
    throw Object.assign(new Error(`Attachment "${name}" is empty.`), { status: 400 });
  }
  if (rawData.length > 26 * 1024 * 1024) {
    throw Object.assign(new Error(`Attachment "${name}" is too large (max ~18 MB decoded).`), { status: 413 });
  }
  const classified = classifyAttachmentMime(att.mimeType || '', name);
  if (!classified) {
    throw Object.assign(
      new Error(`Unsupported file type for "${name}". Allowed: .mp3, .m4a, .wav, .webm, .ogg, .pdf, .txt, .md, .png, .jpg, .webp.`),
      { status: 400 }
    );
  }
  if (classified.kind === 'text') {
    const decoded = Buffer.from(rawData, 'base64').toString('utf8').slice(0, 60000);
    return {
      type: 'text' as const,
      text: `[Uploaded text file: ${name}]\n${decoded}`,
    };
  }
  return {
    type: classified.kind,
    mime_type: classified.mimeType,
    data: rawData,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '35mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(process.env.AI_API_KEY?.trim()),
      model: MODEL_NAME,
    });
  });

  app.post('/api/ai/coach', async (req, res) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        message?: unknown;
        history?: IncomingHistoryItem[];
        attachments?: IncomingAttachment[];
        context?: { mode?: string; saRoot?: number; tempo?: number; voice?: string };
      };

      const message = typeof body.message === 'string' ? body.message.trim().slice(0, 6000) : '';
      const attachments = Array.isArray(body.attachments) ? body.attachments.slice(0, 4) : [];
      if (!message && attachments.length === 0) {
        res.status(400).json({ error: 'Please type a music question or attach an audio, PDF, text, or image file.' });
        return;
      }

      const ai = getGeminiClient();
      const saLabel = body.context?.saRoot === 60 ? 'Safed 1 (C4 = Sa)' : 'Kali 1 (C#4 = Sa)';
      const ctxLine = `[Studio Context: Mode=${String(body.context?.mode || 'warmup')}, Sa=${saLabel}, Tempo=${Number(body.context?.tempo) || 96} BPM, Voice=${String(body.context?.voice || 'piano')}]`;

      const historyText = Array.isArray(body.history)
        ? body.history
            .slice(-6)
            .filter((h) => h && (h.role === 'user' || h.role === 'assistant') && typeof h.text === 'string' && h.text.trim())
            .map((h) => `${h.role === 'user' ? 'Student' : 'Coach'}: ${h.text!.trim().slice(0, 1200)}`)
            .join('\n')
        : '';

      const inputBlocks: Array<Record<string, unknown>> = [];
      for (const att of attachments) {
        inputBlocks.push(buildInputBlocksFromAttachment(att));
      }

      const promptParts = [ctxLine];
      if (historyText) promptParts.push(`Recent conversation:\n${historyText}`);
      promptParts.push(
        message
          ? `Student request: ${message}`
          : 'Analyze the attached music file (audio recording, sheet music image, PDF, or Sargam notes) and provide a clear PSR-E213 practice breakdown with Western notes, Indian Sargam, and left-hand chord key combinations.'
      );
      inputBlocks.push({ type: 'text', text: promptParts.join('\n\n') });

      const interaction = await callWithRetry(() =>
        ai.interactions.create({
          model: MODEL_NAME,
          system_instruction: PIANO_MENTOR_SYSTEM_INSTRUCTION,
          input: inputBlocks as never,
          store: false,
        })
      );

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'The AI coach returned an empty response. Please try again.' });
        return;
      }

      res.json({ reply, model: MODEL_NAME });
    } catch (err) {
      const status = getHttpStatus(err);
      res.status(status).json({ error: formatPublicErrorMessage(err) });
    }
  });

  app.post('/api/ai/transcribe', async (req, res) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
        audioBase64?: unknown;
        mimeType?: unknown;
        fileName?: unknown;
        saRoot?: unknown;
        preAnalysis?: PreAnalysisPayload;
        hintText?: unknown;
      };

      const fileName = typeof body.fileName === 'string' ? body.fileName.trim().slice(0, 120) : 'uploaded-song.mp3';
      const audioBase64 = typeof body.audioBase64 === 'string' ? stripDataUrlPrefix(body.audioBase64) : '';
      if (!audioBase64) {
        res.status(400).json({ error: 'Missing audio data. Please upload an .mp3, .m4a, or .wav file.' });
        return;
      }
      if (audioBase64.length > 26 * 1024 * 1024) {
        res.status(413).json({ error: 'Audio file is too large for inline transcription (please trim to under ~18 MB / ~4 minutes).' });
        return;
      }

      const classified = classifyAttachmentMime(typeof body.mimeType === 'string' ? body.mimeType : '', fileName);
      if (!classified || classified.kind !== 'audio') {
        res.status(400).json({ error: 'Unsupported audio format. Please upload .mp3, .m4a, .wav, .ogg, or .webm.' });
        return;
      }

      const saRoot = Number(body.saRoot) === 60 ? 60 : 61;
      const saLabel = saRoot === 61 ? 'Kali 1 (C# = Sa, MIDI 61)' : 'Safed 1 (C = Sa, MIDI 60)';
      const hintText = typeof body.hintText === 'string' ? body.hintText.trim().slice(0, 500) : '';
      const preSummary = formatPreAnalysisSummary(body.preAnalysis);

      const prompt = [
        `File name: ${fileName}`,
        `Preferred Studio Tonic: ${saLabel}`,
        hintText ? `User hint: ${hintText}` : '',
        'Web Audio API Pre-Analysis (real decoded acoustic measurements):',
        preSummary,
        '',
        'Listen carefully to the attached audio track and return the complete playable Yamaha PSR-E213 song sheet as strict JSON matching the schema.',
        'Include Intro, Mukhda / Verse, Antara / Chorus, and Interlude/Outro sections as appropriate to the track length.',
        'Every bar must include rightHandNotes (note, sargam, midi, beat, duration), leftHandChord (name, keys, midi), and a short playingTip.',
      ].filter(Boolean).join('\n');

      const ai = getGeminiClient();
      const interaction = await callWithRetry(() =>
        ai.interactions.create({
          model: MODEL_NAME,
          system_instruction: SONG_TRANSCRIBE_SYSTEM_INSTRUCTION,
          input: [
            {
              type: 'audio',
              mime_type: classified.mimeType,
              data: audioBase64,
            },
            {
              type: 'text',
              text: prompt,
            },
          ] as never,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: SONG_SHEET_JSON_SCHEMA as never,
          },
          store: false,
        })
      );

      const jsonText = interaction.output_text?.trim();
      if (!jsonText) {
        res.status(502).json({ error: 'Audio transcription returned an empty response. Try a shorter or clearer clip.' });
        return;
      }

      const parsed = extractJsonFromText(jsonText);
      const sheet = normalizeSongSheet(parsed, saRoot);
      res.json({ sheet, model: MODEL_NAME });
    } catch (err) {
      const status = getHttpStatus(err);
      res.status(status).json({ error: formatPublicErrorMessage(err) });
    }
  });

  // Unknown API routes return JSON 404 rather than HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PSR-E213 Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
