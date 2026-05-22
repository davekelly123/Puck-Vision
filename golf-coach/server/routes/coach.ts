import { Router } from 'express';
import { claudeText, MODELS, hasApiKey } from '../services/anthropic';

export const coachRouter = Router();

coachRouter.get('/status', (_req, res) => {
  res.json({ apiKeyConfigured: hasApiKey() });
});

coachRouter.post('/ping', async (_req, res) => {
  if (!hasApiKey()) {
    return res.status(503).json({ error: 'ANTHROPIC_API_KEY not configured' });
  }
  try {
    const text = await claudeText({
      model: MODELS.caddie,
      prompt: 'Reply with exactly one short sentence confirming you are online.',
      maxTokens: 100,
    });
    res.json({ text });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});
