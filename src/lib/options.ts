import type { CreationMode } from "@/db/schema";

export const CREATION_MODES: { id: CreationMode; label: string; blurb: string; stage: number }[] = [
  { id: "topic", label: "Topic to video", blurb: "One line in, researched long-form video out", stage: 4 },
  { id: "brief", label: "Brief to video", blurb: "A paragraph describing angle and audience", stage: 4 },
  { id: "outline", label: "Outline to video", blurb: "Your chapter structure, expanded into narration", stage: 4 },
  { id: "script", label: "Custom script", blurb: "Your words, narrated and visualized scene by scene", stage: 4 },
  { id: "voiceover", label: "Custom voiceover", blurb: "Upload narration; visuals are matched to it", stage: 4 },
  { id: "footage", label: "Uploaded footage", blurb: "Cut and caption your own clips", stage: 4 },
  { id: "talking_head", label: "Talking head", blurb: "Your recording plus B-roll and captions", stage: 7 },
  { id: "avatar", label: "AI avatar", blurb: "A presenter avatar with motion graphics", stage: 7 },
];

export const VISUAL_STYLES = [
  "Cinematic documentary", "Historical documentary", "Finance explainer", "Educational animation",
  "Modern explainer", "News documentary", "True crime documentary", "Nature documentary", "Business documentary",
];

export const LANGUAGES = [
  "English", "Spanish", "French", "German", "Portuguese", "Italian", "Dutch", "Polish", "Hindi",
  "Arabic", "Japanese", "Korean", "Chinese", "Turkish", "Indonesian", "Swahili", "Yoruba",
];

export const FORMATS = [
  { id: "16:9", label: "Landscape 16:9", res: "1920×1080" },
  { id: "9:16", label: "Vertical 9:16", res: "1080×1920" },
  { id: "1:1", label: "Square 1:1", res: "1080×1080" },
] as const;

export const STATUS_TONE: Record<string, "neutral" | "ember" | "ok" | "warn" | "bad"> = {
  draft: "neutral", researching: "ember", scripting: "ember", voicing: "ember", visuals: "ember",
  assembling: "ember", editing: "warn", rendering: "ember", complete: "ok", failed: "bad",
};
