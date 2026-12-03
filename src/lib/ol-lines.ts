// Everything Ol can say, in English, Hinglish (Hindi in Latin letters, the way Latur shop owners text) and Hindi (Devanagari).
// Keys are events. Several lines per event, one is picked at random so Ol does not sound like a robot.
export type OlLang = "en" | "hinglish" | "hi";
// The Partner app's code for a website language ("hinglish" is "hi-en" there); anything unknown is English.
export const appLang = (l: unknown): "en" | "hi" | "hi-en" => (l === "hi" ? "hi" : l === "hinglish" ? "hi-en" : "en");
type Lines = Record<string, { en: string[]; hinglish: string[]; hi: string[] }>;

export const OL_LINES: Lines = {
  laugh: { en: ["Hehe, that tickles!", "You found me!"], hinglish: ["Hehe, gudgudi hoti hai!", "Pakad liya mujhe!"], hi: ["हेहे, गुदगुदी होती है!", "पकड़ लिया मुझे!"] },
  wake: { en: ["Oh! I’m awake, I’m awake."], hinglish: ["Arre! Jaag gaya, jaag gaya."], hi: ["अरे! जाग गया, जाग गया।"] },
};

export function olLine(key: string, lang: OlLang, vars: Record<string, string> = {}): string | null {
  const set = OL_LINES[key]?.[lang] ?? OL_LINES[key]?.en;
  if (!set?.length) return null;
  const line = set[Math.floor(Math.random() * set.length)];
  return line.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? "");
}
