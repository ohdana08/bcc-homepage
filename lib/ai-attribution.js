// Browser-reported attribution is a lead signal only, never proof of payment.
const providers = new Set(['chatgpt','gemini','perplexity','claude','copilot','grok','deepseek']);
const evidenceTypes = new Set(['referrer','utm','both','agent']);
export function normalizeAI(value) {
  if (!value || !providers.has(value.provider) || !evidenceTypes.has(value.evidence)) return null;
  const { provider, evidence, visit } = value;
  if (evidence === 'agent' && provider !== 'chatgpt') return null;
  const ai = { provider, evidence };
  if (typeof visit === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(visit)) {
    ai.visit = visit.toLowerCase();
  }
  return ai;
}
