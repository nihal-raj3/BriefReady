import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { mapAiError } from './server/services/aiClient.ts';
import {
  runFullProjectAnalysis,
  runGenerateBrief,
  runGenerateTests,
  runScopeChat,
  runScopeImpactAnalysis,
  runStakeholderSimulation,
} from './server/services/requirementExtractor.ts';
import { evaluateDeterministicRisks } from './server/services/riskScorer.ts';
import {
  AnalyzeInputSchema,
  ChatInputSchema,
  GenerateBriefInputSchema,
  GenerateTestsInputSchema,
  RiskAnalysisInputSchema,
  ScopeImpactInputSchema,
  StakeholderInputSchema,
} from './server/services/schemas.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Strict request-size limit & basic security headers (no client text logged)
app.use(express.json({ limit: '64kb' }));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// 1. POST /api/analyze — Full AI Requirement Intelligence + Evidence Verification + Rule-Based Risks
app.post('/api/analyze', async (req, res) => {
  const parsed = AnalyzeInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid project request input.' });
    return;
  }
  try {
    const result = await runFullProjectAnalysis(parsed.data.requestText);
    res.json(result);
  } catch (err) {
    const { status, message } = mapAiError(err);
    res.status(status).json({ error: message });
  }
});

// 2. POST /api/risk-analysis — Transparent Deterministic Rule-Based Ambiguity & Risk Radar
app.post('/api/risk-analysis', (req, res) => {
  const parsed = RiskAnalysisInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid request text.' });
    return;
  }
  const riskReport = evaluateDeterministicRisks(parsed.data.requestText);
  res.json(riskReport);
});

// 3. POST /api/stakeholder-simulation — 4-Perspective Hypothetical Stakeholder Simulator
app.post('/api/stakeholder-simulation', async (req, res) => {
  const parsed = StakeholderInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid request text.' });
    return;
  }
  try {
    const result = await runStakeholderSimulation(parsed.data.requestText);
    res.json(result);
  } catch (err) {
    const { status, message } = mapAiError(err);
    res.status(status).json({ error: message });
  }
});

// 4. POST /api/scope-impact — Scope Change Impact Predictor
app.post('/api/scope-impact', async (req, res) => {
  const parsed = ScopeImpactInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid scope change payload.' });
    return;
  }
  try {
    const result = await runScopeImpactAnalysis(parsed.data);
    res.json(result);
  } catch (err) {
    const { status, message } = mapAiError(err);
    res.status(status).json({ error: message });
  }
});

// 5. POST /api/generate-tests — Requirement-to-Test Generator
app.post('/api/generate-tests', async (req, res) => {
  const parsed = GenerateTestsInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid requirements list.' });
    return;
  }
  try {
    const result = await runGenerateTests(parsed.data);
    res.json(result);
  } catch (err) {
    const { status, message } = mapAiError(err);
    res.status(status).json({ error: message });
  }
});

// 6. POST /api/generate-brief — Structured 10-Section Project Brief Generator
app.post('/api/generate-brief', async (req, res) => {
  const parsed = GenerateBriefInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid brief payload.' });
    return;
  }
  try {
    const result = await runGenerateBrief(parsed.data);
    res.json(result);
  } catch (err) {
    const { status, message } = mapAiError(err);
    res.status(status).json({ error: message });
  }
});

// 7. POST /api/chat — Evidence-Grounded Scope Clarification Assistant
app.post('/api/chat', async (req, res) => {
  const parsed = ChatInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid chat input.' });
    return;
  }
  try {
    const result = await runScopeChat(parsed.data);
    res.json(result);
  } catch (err) {
    const { status, message } = mapAiError(err);
    res.status(status).json({ error: message });
  }
});

// Clean JSON error handler for oversized payloads or malformed JSON
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.too.large') {
      res.status(413).json({ error: 'Request payload exceeds the 64 KB limit.' });
      return;
    }
    if (err instanceof SyntaxError) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    next(err);
  }
);

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`BriefReady server running on http://0.0.0.0:${port}`);
  });
}

startServer();
