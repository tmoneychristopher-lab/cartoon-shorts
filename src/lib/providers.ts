import "server-only";

export type ProviderCategory = "reasoning" | "research" | "speech" | "stock" | "image" | "video";

export type ProviderInfo = {
  id: string;
  name: string;
  category: ProviderCategory;
  envVar: string;
  capabilities: string[];
  limitations: string;
  pricing: string; // indicative; real costs are recorded per call in usage_events
  signupUrl: string;
};

/**
 * Registry of provider adapters. Each adapter is independently replaceable.
 * A provider only counts as connected when its key exists in the server environment;
 * keys are never sent to the browser.
 */
export const PROVIDERS: ProviderInfo[] = [
  { id: "anthropic", name: "Anthropic Claude", category: "reasoning", envVar: "ANTHROPIC_API_KEY",
    capabilities: ["Research synthesis", "Scriptwriting", "Scene planning", "Video Director agent"],
    limitations: "Text only; relies on a research provider for live web facts.",
    pricing: "Billed per input/output token", signupUrl: "https://console.anthropic.com" },
  { id: "openai", name: "OpenAI", category: "reasoning", envVar: "OPENAI_API_KEY",
    capabilities: ["Scriptwriting", "Scene planning", "Translation", "Image generation"],
    limitations: "Alternative reasoning provider.",
    pricing: "Billed per token / per image", signupUrl: "https://platform.openai.com" },
  { id: "tavily", name: "Tavily Search", category: "research", envVar: "TAVILY_API_KEY",
    capabilities: ["Web research with source URLs"], limitations: "Returns snippets; long pages are fetched separately.",
    pricing: "Free tier, then per search credit", signupUrl: "https://tavily.com" },
  { id: "exa", name: "Exa", category: "research", envVar: "EXA_API_KEY",
    capabilities: ["Semantic web search", "Page contents"], limitations: "Alternative research provider.",
    pricing: "Per search request", signupUrl: "https://exa.ai" },
  { id: "elevenlabs", name: "ElevenLabs", category: "speech", envVar: "ELEVENLABS_API_KEY",
    capabilities: ["Narration", "Voice library", "Voice cloning (with consent)", "Word timestamps for captions", "Multilingual"],
    limitations: "Voice cloning requires rights to the voice.",
    pricing: "Per character, by plan", signupUrl: "https://elevenlabs.io" },
  { id: "pexels", name: "Pexels", category: "stock", envVar: "PEXELS_API_KEY",
    capabilities: ["Stock video", "Stock photos"], limitations: "Attribution appreciated; rate-limited.",
    pricing: "Free", signupUrl: "https://www.pexels.com/api/" },
  { id: "pixabay", name: "Pixabay", category: "stock", envVar: "PIXABAY_API_KEY",
    capabilities: ["Stock video", "Stock photos", "Music"], limitations: "Rate-limited.",
    pricing: "Free", signupUrl: "https://pixabay.com/api/docs/" },
  { id: "fal", name: "fal.ai", category: "video", envVar: "FAL_KEY",
    capabilities: ["Text-to-video", "Image-to-video", "Image generation"], limitations: "Clips are typically 5–10 s each.",
    pricing: "Per second of video / per image, varies by model", signupUrl: "https://fal.ai" },
  { id: "replicate", name: "Replicate", category: "image", envVar: "REPLICATE_API_TOKEN",
    capabilities: ["Image generation", "Image-to-video"], limitations: "Model availability varies.",
    pricing: "Per prediction / per second of compute", signupUrl: "https://replicate.com" },
];

export function providerStatus() {
  return PROVIDERS.map((p) => ({ ...p, connected: Boolean(process.env[p.envVar]?.trim()) }));
}

export function isConnected(id: string) {
  const p = PROVIDERS.find((x) => x.id === id);
  return Boolean(p && process.env[p.envVar]?.trim());
}
