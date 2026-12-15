import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';

const PORT = 3000;
const ADMIN_EMAIL = 'onlinestore.info.lk@gmail.com';
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const PUBLIC_AISTUDIO_DIR = path.resolve(process.cwd(), 'public', 'assets', 'aistudio');
const MAX_FILE_SIZE_BYTES = 150 * 1024 * 1024; // 150 MB

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

interface FirebaseAppletConfig {
  apiKey?: string;
  projectId?: string;
  firestoreDatabaseId?: string;
}

function getFirebaseConfig(): FirebaseAppletConfig {
  try {
    const raw = fs.readFileSync(
      path.resolve(process.cwd(), 'firebase-applet-config.json'),
      'utf8'
    );
    return JSON.parse(raw) as FirebaseAppletConfig;
  } catch {
    return {};
  }
}

function emailToGrantId(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/[^a-zA-Z0-9_-]/g, '_');
}

async function checkFirestoreDocExists(
  projectId: string,
  databaseId: string,
  docPath: string,
  idToken: string
): Promise<{ exists: boolean; fields?: Record<string, { stringValue?: string }> }> {
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/${encodeURIComponent(databaseId)}/documents/${docPath}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!res.ok) return { exists: false };
    const json = (await res.json()) as {
      fields?: Record<string, { stringValue?: string }>;
    };
    return { exists: true, fields: json.fields };
  } catch {
    return { exists: false };
  }
}

async function verifyEditorRequest(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Invalid authorization token.' });
    return;
  }

  const fbConfig = getFirebaseConfig();
  const apiKey = fbConfig.apiKey || '';
  if (!apiKey) {
    res.status(500).json({ error: 'Firebase configuration missing on server.' });
    return;
  }

  try {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );

    if (!response.ok) {
      res.status(401).json({ error: 'Invalid or expired session token.' });
      return;
    }

    const data = (await response.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user || !user.emailVerified || !user.email) {
      res.status(403).json({ error: 'Verified account required.' });
      return;
    }

    if (user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
      next();
      return;
    }

    const projectId = fbConfig.projectId || '';
    const databaseId = fbConfig.firestoreDatabaseId || '(default)';
    if (projectId) {
      const grantId = emailToGrantId(user.email);
      const grantCheck = await checkFirestoreDocExists(
        projectId,
        databaseId,
        `access_grants/${grantId}`,
        idToken
      );
      if (
        grantCheck.exists &&
        grantCheck.fields?.email?.stringValue?.toLowerCase() === user.email.toLowerCase()
      ) {
        next();
        return;
      }

      if (user.localId) {
        const adminCheck = await checkFirestoreDocExists(
          projectId,
          databaseId,
          `admins/${user.localId}`,
          idToken
        );
        if (adminCheck.exists) {
          next();
          return;
        }
      }
    }

    res.status(403).json({
      error: 'Upload & edit access is restricted to the owner and authorized editors.',
    });
  } catch {
    res.status(500).json({ error: 'Unable to verify authentication session.' });
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.gif',
  '.mp3',
  '.wav',
  '.ogg',
  '.m4a',
  '.aac',
  '.mp4',
  '.webm',
  '.mov',
  '.m4v',
]);

const ALLOWED_MIME_PREFIXES = ['image/', 'audio/', 'video/'];

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeBase = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 48);
    const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    cb(null, `${safeBase || 'material'}-${unique}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mime = (file.mimetype || '').toLowerCase();
    const mimeAllowed =
      mime === 'application/pdf' ||
      ALLOWED_MIME_PREFIXES.some((prefix) => mime.startsWith(prefix));

    if (!ALLOWED_EXTENSIONS.has(ext) || !mimeAllowed) {
      cb(new Error('Unsupported file type. Allowed: PDF, images, audio, and video files.'));
      return;
    }
    cb(null, true);
  },
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Serve uploaded learning materials with range support for audio/video playback
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      acceptRanges: true,
      maxAge: '7d',
    })
  );

  // Force-download endpoint for all local uploaded & built-in learning files (mobile & desktop)
  app.get('/api/download', (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    const requestedName = typeof req.query.name === 'string' ? req.query.name.trim() : '';

    if (!rawUrl) {
      res.status(400).json({ error: 'Missing file URL.' });
      return;
    }

    let baseDir: string | null = null;
    let relativeSubPath = '';

    if (rawUrl.startsWith('/uploads/')) {
      baseDir = UPLOADS_DIR;
      relativeSubPath = rawUrl.slice('/uploads/'.length);
    } else if (rawUrl.startsWith('/assets/aistudio/')) {
      baseDir = PUBLIC_AISTUDIO_DIR;
      relativeSubPath = rawUrl.slice('/assets/aistudio/'.length);
    } else {
      res.status(400).json({ error: 'Invalid download path.' });
      return;
    }

    const decodedSubPath = decodeURIComponent(relativeSubPath.split('?')[0]);
    const resolvedPath = path.resolve(baseDir, decodedSubPath);

    if (!resolvedPath.startsWith(baseDir + path.sep)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    if (!fs.existsSync(resolvedPath)) {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    try {
      const stat = fs.statSync(resolvedPath);
      if (!stat.isFile()) {
        res.status(404).json({ error: 'File not found.' });
        return;
      }
    } catch {
      res.status(404).json({ error: 'File not found.' });
      return;
    }

    const fallbackName = path.basename(resolvedPath);
    const ext = path.extname(resolvedPath);
    const cleanedName = (requestedName || fallbackName)
      .replace(/[/\\?%*:|"<>]/g, '-')
      .slice(0, 140);
    const finalName =
      ext && !cleanedName.toLowerCase().endsWith(ext.toLowerCase())
        ? `${cleanedName}${ext}`
        : cleanedName;

    res.download(resolvedPath, finalName);
  });

  // Authorized editor file upload endpoint
  app.post(
    '/api/upload',
    verifyEditorRequest,
    (req: Request, res: Response) => {
      upload.single('file')(req, res, (err: unknown) => {
        if (err) {
          const message =
            err instanceof Error ? err.message : 'File upload failed.';
          res.status(400).json({ error: message });
          return;
        }
        if (!req.file) {
          res.status(400).json({ error: 'No file provided.' });
          return;
        }

        res.json({
          url: `/uploads/${req.file.filename}`,
          storedName: req.file.filename,
          fileName: req.file.originalname,
          fileSize: req.file.size,
          mimeType: req.file.mimetype,
        });
      });
    }
  );

  // Authorized editor file delete endpoint
  app.delete(
    '/api/upload/:filename',
    verifyEditorRequest,
    (req: Request, res: Response) => {
      const safeName = path.basename(req.params.filename || '');
      if (!safeName || safeName === '.' || safeName === '..') {
        res.status(400).json({ error: 'Invalid filename.' });
        return;
      }

      const targetPath = path.resolve(UPLOADS_DIR, safeName);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(403).json({ error: 'Access denied.' });
        return;
      }

      if (fs.existsSync(targetPath)) {
        try {
          fs.unlinkSync(targetPath);
        } catch {
          res.status(500).json({ error: 'Failed to delete stored file.' });
          return;
        }
      }
      res.json({ deleted: true });
    }
  );

  // Prime Ed AI Study Assistant endpoint (server-side Gemini Interactions API)
  app.post('/api/ai/ask', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'AI Tutor is not configured yet. Please check GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      question?: unknown;
      subject?: unknown;
      mode?: unknown;
      formatMode?: unknown;
      contextTitle?: unknown;
      contextLecturer?: unknown;
      contextTopic?: unknown;
      history?: unknown;
    };

    const rawQuestion = typeof body.question === 'string' ? body.question.trim() : '';
    if (!rawQuestion || rawQuestion.length > 2000) {
      res.status(400).json({ error: 'Please enter a valid question (up to 2000 characters).' });
      return;
    }

    const subject =
      typeof body.subject === 'string' &&
      ['Economics', 'Accounting', 'Business Studies', 'General'].includes(body.subject)
        ? body.subject
        : 'General';
    const mode = body.mode === 'quiz' ? 'quiz' : 'tutor';
    const formatMode =
      body.formatMode === 'marking_scheme' || body.formatMode === 'accounting_statement'
        ? body.formatMode
        : 'standard';
    const contextTitle =
      typeof body.contextTitle === 'string' ? body.contextTitle.trim().slice(0, 160) : '';
    const contextLecturer =
      typeof body.contextLecturer === 'string'
        ? body.contextLecturer.trim().slice(0, 80)
        : '';
    const contextTopic =
      typeof body.contextTopic === 'string' ? body.contextTopic.trim().slice(0, 100) : '';

    const contextBlock = contextTitle
      ? `\nCurrent study material context: "${contextTitle}"${
          contextLecturer ? ` (Lecturer: ${contextLecturer})` : ''
        }${contextTopic ? ` [Topic: ${contextTopic}]` : ''}.`
      : '';

    const formatDirective =
      formatMode === 'marking_scheme'
        ? '\nRequested output style: Format the answer strictly as an official Sri Lankan Local G.C.E. A/L Paper II Marking Scheme (Department of Examinations Sri Lanka) — use exact NIE Teacher\'s Instructional Manual wording, numbered/bulleted marking points with mark allocations (e.g. [1 mark], [2 marks]), workings, and examiner notes.'
        : formatMode === 'accounting_statement'
        ? '\nRequested output style: Present financial statements, T-accounts, or journal entries in exact Sri Lankan Local G.C.E. A/L (NIE / LKAS) presentation format using markdown tables or aligned monospace blocks with Rs. / Rs. \'000 columns and separate workings.'
        : '';

    const systemInstruction = `You are Prime Ed AI, an expert tutor strictly following the **Sri Lankan Local G.C.E. Advanced Level (A/L) Syllabus** published by the National Institute of Education (NIE), Sri Lanka (Grades 12 & 13) and examined by the Department of Examinations, Sri Lanka.
Do NOT default to Cambridge (CAIE), Edexcel, or UK GAAP conventions—always stay strictly within the Local G.C.E. A/L syllabus scope and Sri Lankan statutory rules (unless the student explicitly specifies an ACCA module).

Sri Lankan Local G.C.E. A/L Syllabus & Examination Standards:
1. General Rules:
   - Currency & Dates: Always use Sri Lankan Rupees (Rs. or Rs. '000) and Sri Lankan financial year ends (31.03.20XX or 31.12.20XX).
   - Exam Structure: Paper I (50 MCQs with 5 options numbered (1) to (5), 2 hours) & Paper II (3 hours + 10 mins reading time).
2. Local A/L Accounting (Subject Code 33 — NIE Units 1–16):
   - Use SLAS / LKAS / SLFRS (LKAS 01, 02, 07, 16, 37, SLFRS 15, SLFRS 16) and Companies Act No. 07 of 2007 (use **Stated Capital** — NEVER "par value", "authorized share capital", or "share premium").
   - Use exact NIE/LKAS 01 Statement titles: "Statement of Profit or Loss and Other Comprehensive Income" (functional classification: Distribution Expenses, Administration Expenses, Finance Cost, Other Expenses) and "Statement of Financial Position" (NEVER "Trading & Profit & Loss Account" or "Balance Sheet").
   - Teach Local A/L methods: Prime Entry Books & Ledger, Bank Reconciliation (Adjusted Cash Book + BRS), Sole Proprietorship adjustments, Non-Profit Organizations (Receipts & Payments, Income & Expenditure), Incomplete Records, Manufacturing Account, Partnership Accounts (Goodwill adjusted via Capital/Current accounts without retaining a Goodwill account), Company Accounts, LKAS 07 Cash Flows (Direct & Indirect), Accounting Ratios, Marginal vs Absorption Costing, Break-Even Analysis, and Investment Appraisal (Payback, ARR, NPV).
   - Format statements and T-accounts neatly using Markdown tables or aligned monospace code blocks (\`\`\`).
3. Local A/L Economics (Subject Code 21 — NIE Units 1–12):
   - Follow NIE Teacher's Instructional Manual (TIM) definitions and boundaries: Scarcity & PPC, Price Mechanism (Demand, Supply, Elasticities, Taxes/Subsidies/Price Controls), Consumer Behaviour (Marginal Utility / Indifference analysis), Production & Cost (Short-run Diminishing Returns, Long-run Returns to Scale), Market Structures (Perfect Competition, Monopoly, Monopolistic Competition, Oligopoly), National Income (GDP/GNI, Circular Flow, 3 Approaches), Keynesian Equilibrium & Multiplier, AD–AS Model, Money & Banking (CBSL, M1/M2/M2b, Credit Creation, OPR/SDFR/SLFR, SRR, OMO), Public Finance & Fiscal Policy, International Trade & BoP, and Sri Lankan Economic Development (CCPI, GDP growth, Debt, Unemployment).
   - Always label economic axes clearly (Price P / Quantity Q, Price Level PL / Real GDP Y) and explain shifts step-by-step.
4. Local A/L Business Studies (Subject Code 32 — NIE Units 1–14):
   - Follow NIE syllabus units: Business Environment, CSR & Ethics, Government & Business (Consumer Affairs Authority, Fiscal/Monetary impact), Entrepreneurship, Business Organizations (Sole Proprietorship, Partnership Ordinance 1890, Companies Act No. 07 of 2007, Cooperatives), Financial Institutions (CBSL, Commercial Banks, CSE), Communication & IS, International Trade (SAFTA, WTO, L/C, Bill of Lading), Management Process (Planning, Organizing, Leading, Controlling), Operations Management (EOQ, Quality, Break-Even), Marketing (STP, 4Ps/7Ps, PLC), HRM (EPF/ETF & Sri Lankan Labour Laws), Financial Management, and Business Plans.

Current focus subject: ${subject}.${contextBlock}${formatDirective}`;

    try {
      if (mode === 'quiz') {
        const quizPrompt = `Create 3 authentic Sri Lankan Local G.C.E. A/L Paper I multiple-choice questions strictly within the NIE Sri Lanka Local A/L syllabus for: ${rawQuestion} (Subject: ${subject}${
          contextTitle ? `, Lesson: ${contextTitle}` : ''
        }).
Follow Department of Examinations Sri Lanka Paper I MCQ standards:
- Each question MUST have exactly 5 options corresponding to options (1) to (5) (return option text only without "(1)" prefixes).
- Keep every question strictly inside the Sri Lankan Local A/L syllabus (e.g., use Rs. / Rs. '000, Stated Capital under Companies Act No. 07 of 2007, LKAS/SLFRS, CBSL, NIE TIM terminology).
- Set correctIndex to an integer from 0 to 4 matching the correct option.
- Give a concise Local A/L marking-scheme explanation with exact workings or syllabus unit references.`;

        const interaction = await ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: quizPrompt,
          system_instruction: systemInstruction,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                questions: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      question: { type: 'string' },
                      options: {
                        type: 'array',
                        items: { type: 'string' },
                      },
                      correctIndex: { type: 'integer' },
                      explanation: { type: 'string' },
                    },
                    required: ['question', 'options', 'correctIndex', 'explanation'],
                  },
                },
              },
              required: ['questions'],
            },
          },
        });

        const rawJson = interaction.output_text?.trim() || '{"questions":[]}';
        const parsed = JSON.parse(rawJson) as {
          questions?: Array<{
            question?: string;
            options?: string[];
            correctIndex?: number;
            explanation?: string;
          }>;
        };
        const normalizedQuestions = (parsed.questions || [])
          .filter(
            (q) =>
              typeof q.question === 'string' &&
              Array.isArray(q.options) &&
              q.options.length >= 4 &&
              typeof q.correctIndex === 'number'
          )
          .map((q) => {
            const opts = (q.options || []).slice(0, 5);
            const maxIdx = Math.max(0, opts.length - 1);
            const idx = Math.max(0, Math.min(maxIdx, Math.trunc(q.correctIndex ?? 0)));
            return {
              question: q.question || '',
              options: opts,
              correctIndex: idx,
              explanation: q.explanation || '',
            };
          });
        res.json({ mode: 'quiz', questions: normalizedQuestions });
        return;
      }

      const historyItems = Array.isArray(body.history)
        ? body.history
            .slice(-8)
            .filter(
              (item): item is { role: 'user' | 'assistant'; text: string } =>
                Boolean(item) &&
                typeof item === 'object' &&
                ((item as { role?: unknown }).role === 'user' ||
                  (item as { role?: unknown }).role === 'assistant') &&
                typeof (item as { text?: unknown }).text === 'string'
            )
        : [];

      const transcript =
        historyItems.length > 0
          ? `Recent conversation:\n${historyItems
              .map(
                (m) =>
                  `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.text.trim().slice(0, 1000)}`
              )
              .join('\n')}\n\nStudent's new question: ${rawQuestion}`
          : rawQuestion;

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: transcript,
        system_instruction: systemInstruction,
        store: false,
      });

      const answer = interaction.output_text?.trim();
      if (!answer) {
        res.status(502).json({ error: 'The AI tutor returned an empty response. Please try again.' });
        return;
      }

      res.json({ mode: 'tutor', answer });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI Tutor right now.';
      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
        res.status(403).json({
          error: 'Please check your GEMINI_API_KEY in the Settings > Secrets panel.',
        });
        return;
      }
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
        res.status(429).json({
          error: 'AI Tutor rate limit reached temporarily. Please wait a moment and try again.',
        });
        return;
      }
      res.status(500).json({ error: 'AI Tutor encountered an error. Please try again.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Prime Ed Solutions server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
