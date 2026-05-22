import Anthropic from '@anthropic-ai/sdk';

let client: Anthropic | null = null;

export function getAnthropic(): Anthropic {
  if (client) return client;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      'ANTHROPIC_API_KEY not set. Add it to .env to enable AI features (see .env.example).',
    );
  }
  client = new Anthropic({ apiKey });
  return client;
}

export function hasApiKey(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export const MODELS = {
  // Heavy reasoning + weekly reports
  coachingBrain: 'claude-opus-4-7',
  // Real-time caddie + historian
  caddie: 'claude-sonnet-4-6',
  historian: 'claude-sonnet-4-6',
  // Vision (multimodal)
  vision: 'claude-sonnet-4-6',
} as const;

export interface ClaudeTextRequest {
  model: string;
  system?: string;
  prompt: string;
  maxTokens?: number;
}

export async function claudeText({ model, system, prompt, maxTokens = 1024 }: ClaudeTextRequest): Promise<string> {
  const anthropic = getAnthropic();
  const response = await anthropic.messages.create({
    model,
    max_tokens: maxTokens,
    system,
    messages: [{ role: 'user', content: prompt }],
  });
  const block = response.content.find((b) => b.type === 'text');
  return block && block.type === 'text' ? block.text : '';
}
