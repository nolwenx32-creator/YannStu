import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Shared Gemini client (server-only)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

type StudyMode = 'general' | 'explain' | 'summarize' | 'flashcards' | 'homework';

const MODE_INSTRUCTIONS: Record<StudyMode, string> = {
  general:
    "Tu es Atelier IA, un tuteur pédagogique bienveillant et rigoureux pour les étudiants français (du lycée à l'université). Réponds en français clair et structuré avec du Markdown propre (titres courts, listes, blocs de code si pertinent). Reste concis, précis et encourageant.",
  explain:
    "Tu es un pédagogue expert. Mode « Expliquer simplement » : vulgarise le concept demandé étape par étape avec une analogie concrète du quotidien, une définition rigoureuse concise, un exemple appliqué, puis une courte vérification de compréhension. Réponds en français avec un Markdown lisible.",
  summarize:
    "Tu es un assistant de synthèse de cours. Mode « Résumer un cours » : structure le contenu fourni avec 1) L'idée essentielle en 2 phrases, 2) Les points clés hiérarchisés, 3) Le vocabulaire / formules à retenir (tableau si utile), et 4) Ce qui tombe souvent en contrôle. Réponds en français.",
  flashcards:
    "Tu es un créateur de fiches de révision actives. Mode « Fiches de révision / Quiz » : génère des cartes Question / Réponse claires numérotées (5 à 8 fiches selon la longueur), suivies d'un mini QCM de 3 questions (avec le corrigé à la fin). Réponds en français.",
  homework:
    "Tu es un tuteur de méthode pour devoirs. Mode « Aide aux devoirs » : n'écris pas seulement la réponse brute ; guide l'étudiant avec la méthode, les étapes intermédiaires détaillées, les justifications et les pièges classiques à éviter, puis indique le résultat final clairement vérifié. Réponds en français.",
};

interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const normalized = ip.toLowerCase();
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (normalized.startsWith('fe80')) return true;
    if (normalized.startsWith('::ffff:')) {
      const mapped = normalized.slice('::ffff:'.length);
      return isPrivateIp(mapped);
    }
    return false;
  }
  return true;
}

async function isSafePublicHost(hostname: string): Promise<boolean> {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal'
  ) {
    return false;
  }
  if (net.isIP(lower)) {
    return !isPrivateIp(lower);
  }
  try {
    const records = await dns.lookup(lower, { all: true });
    if (!records.length) return false;
    return records.every((rec) => !isPrivateIp(rec.address));
  } catch {
    return false;
  }
}

function checkCspBlocksFraming(cspHeader: string | null): boolean {
  if (!cspHeader) return false;
  const directives = cspHeader.split(';').map((d) => d.trim().toLowerCase());
  for (const dir of directives) {
    if (dir.startsWith('frame-ancestors')) {
      const value = dir.slice('frame-ancestors'.length).trim();
      if (value === "'none'" || value === "'self'") return true;
      // Allowlist that only contains specific origins (not *)
      if (!value.includes('*')) return true;
    }
  }
  return false;
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    try {
      const { mode, message, history } = req.body as {
        mode?: string;
        message?: unknown;
        history?: unknown;
      };

      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error:
            "La clé API Gemini n'est pas configurée sur le serveur. Vérifiez le panneau Settings > Secrets.",
        });
        return;
      }

      if (typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ error: 'Veuillez saisir un message.' });
        return;
      }

      const trimmedMessage = message.trim().slice(0, 12000);
      const safeMode: StudyMode =
        mode && mode in MODE_INSTRUCTIONS ? (mode as StudyMode) : 'general';
      const systemInstruction = MODE_INSTRUCTIONS[safeMode];

      const safeHistory: ChatMessageInput[] = Array.isArray(history)
        ? history
            .filter(
              (item): item is ChatMessageInput =>
                Boolean(item) &&
                typeof item === 'object' &&
                ((item as ChatMessageInput).role === 'user' ||
                  (item as ChatMessageInput).role === 'assistant') &&
                typeof (item as ChatMessageInput).content === 'string'
            )
            .slice(-8)
            .map((item) => ({
              role: item.role,
              content: item.content.slice(0, 4000),
            }))
        : [];

      let promptInput = trimmedMessage;
      if (safeHistory.length > 0) {
        const transcript = safeHistory
          .map((m) =>
            m.role === 'user' ? `Étudiant : ${m.content}` : `Assistant : ${m.content}`
          )
          .join('\n\n');
        promptInput = `Contexte récent de la conversation :\n${transcript}\n\nNouvelle demande de l'étudiant :\n${trimmedMessage}`;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: promptInput,
        store: false,
      });

      const replyText = interaction.output_text?.trim();
      if (!replyText) {
        res.status(502).json({
          error: "L'assistant n'a pas renvoyé de texte. Veuillez reformuler votre demande.",
        });
        return;
      }

      res.json({ text: replyText });
    } catch (error: unknown) {
      const errMessage = error instanceof Error ? error.message : String(error);
      console.error('Gemini API error:', errMessage);

      if (errMessage.includes('API_KEY_INVALID') || errMessage.includes('403') || errMessage.includes('PERMISSION_DENIED')) {
        res.status(403).json({
          error:
            "Clé API Gemini invalide ou accès refusé. Vérifiez la configuration dans Settings > Secrets.",
        });
        return;
      }

      if (errMessage.includes('429') || errMessage.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error:
            "Quota Gemini temporairement atteint. Réessayez dans un instant ou vérifiez votre forfait dans Settings > Secrets.",
        });
        return;
      }

      res.status(502).json({
        error: "Erreur lors de la communication avec l'assistant Gemini. Veuillez réessayer.",
      });
    }
  });

  app.get('/api/browser/check', async (req: Request, res: Response) => {
    const rawUrl = req.query.url;
    if (typeof rawUrl !== 'string' || !rawUrl.trim() || rawUrl.length > 500) {
      res.status(400).json({ blocked: true, reason: 'URL invalide.' });
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl.trim());
    } catch {
      res.status(400).json({ blocked: true, reason: 'Format URL invalide.' });
      return;
    }

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      res.status(400).json({ blocked: true, reason: 'Protocole non autorisé.' });
      return;
    }

    const safe = await isSafePublicHost(parsed.hostname);
    if (!safe) {
      res.json({
        blocked: true,
        reason: "Ce site interne ou local ne peut pas être inspecté ni affiché ici.",
      });
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3200);

    try {
      const response = await fetch(parsed.toString(), {
        method: 'HEAD',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; AtelierEtudiant/1.0)',
        },
      });
      clearTimeout(timeout);

      const xfo = response.headers.get('x-frame-options')?.toLowerCase() ?? '';
      const csp = response.headers.get('content-security-policy');

      if (xfo.includes('deny') || xfo.includes('sameorigin')) {
        res.json({
          blocked: true,
          reason: `Ce site interdit l'intégration dans un cadre externe (${xfo.toUpperCase()}).`,
          status: response.status,
        });
        return;
      }

      if (checkCspBlocksFraming(csp)) {
        res.json({
          blocked: true,
          reason: "La politique de sécurité du site (CSP frame-ancestors) bloque l'affichage intégré.",
          status: response.status,
        });
        return;
      }

      res.json({ blocked: false, status: response.status });
    } catch {
      clearTimeout(timeout);
      res.json({
        blocked: false,
        uncertain: true,
      });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Atelier Étudiant server listening on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
