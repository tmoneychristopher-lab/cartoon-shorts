import "server-only";
import { isConnected } from "./providers";

/** Reasoning models offered for scriptwriting; availability follows the provider's key. */
export function reasoningModels() {
  return [
    { id: "anthropic:claude-opus-5-5", label: "Claude Opus 5.5 (Anthropic)", provider: "anthropic" },
    { id: "anthropic:claude-sonnet-5-5", label: "Claude Sonnet 5.5 (Anthropic)", provider: "anthropic" },
    { id: "openai:gpt", label: "GPT (OpenAI)", provider: "openai" },
  ].map((m) => ({ id: m.id, label: m.label, connected: isConnected(m.provider) }));
}
