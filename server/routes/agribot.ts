import { Router } from 'express';
import { getDb } from '../db.ts';
import { optionalAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { runAgriBot, SCHEDULED_LANGUAGES } from '../services/agribot.ts';

const router = Router();

router.get('/agribot/languages', (_req, res) => {
  res.json({ languages: SCHEDULED_LANGUAGES });
});

router.post('/agribot/chat', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { query, language = 'en', modePreference = 'auto' } = req.body || {};

  if (!query || String(query).trim().length < 2) {
    res.status(400).json({ error: 'Please enter a valid agricultural question.' });
    return;
  }

  try {
    const result = await runAgriBot(db, {
      userId: req.user?.id,
      query: String(query).trim(),
      language: String(language),
      modePreference: modePreference === 'simulated' ? 'simulated' : 'auto',
    });
    res.json(result);
  } catch (err: any) {
    const status = err?.status === 403 || err?.status === 400 || err?.status === 429 ? err.status : 500;
    res.status(status).json({
      error:
        err?.message ||
        'Gemini AI request failed. You can switch AgriBot to Simulated Local Engine or verify GEMINI_API_KEY in Settings > Secrets.',
    });
  }
});

router.get('/agribot/history', optionalAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (!req.user) {
    res.json({ history: [] });
    return;
  }
  const rows = db
    .prepare('SELECT * FROM ai_recommendations WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
    .all(req.user.id);
  res.json({ history: rows });
});

export default router;
