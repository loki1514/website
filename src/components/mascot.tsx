"use client";

// "Ol", the OneLocal mascot, built with Bible Strong Avatar Lab (AGPL-3.0, by Stéphane Montlouis-Calixte; see /source),
// following the "Make your own animated mascot" guide (Saksham Gupta, Oct 2026).
//
// MASCOT CARD
//   Name:        Ol ("OneLocal" in two letters). A cheerful little shopkeeper's helper who gets very excited about your first order.
//   Starter:     Strobi (the round ball): a perfect circle reads friendliest and echoes the "O" of OneLocal.
//   Body:        OneLocal lime #8cf52b, eyes deep green #0b1f16.
//   Moments:     waking when a page opens, excited on the main button, listening/working while typing,
//                thinking while sending, confused on a mistake, celebrate after a sign-up, laughing when clicked,
//                drowsy then sleeping after 30 s with no activity (any movement wakes it).
//   Places:      bottom-right on every page (with a tip bubble), except /dashboard (the Partner app there has its own Ol).
// Only those 16 animations are in ol.avatar.json, so the file stays small.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import dynamic from "next/dynamic";
import type { AvatarController } from "@bible-strong/avatar-react";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/utils";
import { olLine, type OlLang } from "@/lib/ol-lines";

// Ol's drawing code is fetched after the page is up, so it never delays the first paint.
const OlAvatar = dynamic(() => import("./mascot-avatar"), { ssr: false });

export type Mood = "idle" | "waking" | "listening" | "thinking" | "working" | "happy" | "excited" | "curious" | "confused" | "sad" | "celebrate" | "playful" | "proud" | "laughing" | "drowsy" | "sleeping";

// say(key) speaks a line from ol-lines.ts in the visitor's language (English or Hinglish), with a mood and a hop.
type Speech = { text: string; id: number } | null;
type Jolt = { kind: "hop" | "shake"; n: number };
type Ctx = {
  react: (mood: Mood, ms?: number) => void; say: (key: string, mood?: Mood, vars?: Record<string, string>) => void;
  ref: React.RefObject<AvatarController | null>; asleep: boolean; reduce: boolean;
  lang: OlLang; setLang: (l: OlLang) => void; speech: Speech; jolt: Jolt;
};
const HOP: Mood[] = ["happy", "excited", "celebrate", "proud", "laughing", "playful"];
const LANG_KEY = "onelocal.ol-lang.v1";
const MascotContext = createContext<Ctx | null>(null);
const IDLE_MS = 30_000;

export function MascotProvider({ children }: { children: React.ReactNode }) {
  const reduce = !!useReducedMotion();
  const ref = useRef<AvatarController | null>(null);
  const back = useRef<ReturnType<typeof setTimeout>>(undefined);
  const nap = useRef<ReturnType<typeof setTimeout>>(undefined);
  const mood = useRef<Mood>("idle");
  const [asleep, setAsleep] = useState(false);
  const sleeping = useRef(false);
  const [lang, setLangState] = useState<OlLang>("en");
  const [speech, setSpeech] = useState<Speech>(null);
  const [jolt, setJolt] = useState<Jolt>({ kind: "hop", n: 0 });
  const hush = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { try { const v = localStorage.getItem(LANG_KEY); if (v === "hinglish" || v === "en" || v === "hi") setLangState(v); } catch { /* ignore */ } }, []);
  const setLang = useCallback((l: OlLang) => { setLangState(l); try { localStorage.setItem(LANG_KEY, l); } catch { /* ignore */ } }, []);
  const langRef = useRef(lang); useEffect(() => { langRef.current = lang; }, [lang]);

  const play = useCallback((m: Mood) => {
    if (reduce) { ref.current?.setExpression("neutral" as never); return; }
    if (mood.current !== m) { ref.current?.play(m as never); mood.current = m; }
  }, [reduce]);
  const react = useCallback((m: Mood, ms = 2200) => {
    clearTimeout(back.current);
    play(m);
    if (!reduce && HOP.includes(m)) setJolt(j => ({ kind: "hop", n: j.n + 1 }));
    if (!reduce && (m === "confused" || m === "sad")) setJolt(j => ({ kind: "shake", n: j.n + 1 }));
    if (m !== "idle" && m !== "sleeping" && ms > 0) back.current = setTimeout(() => play("idle"), ms);
  }, [play, reduce]);
  // Every line Ol speaks goes away on its own, long enough to read it.
  const speak = useCallback((text: string) => {
    clearTimeout(hush.current);
    setSpeech({ text, id: Date.now() });
    hush.current = setTimeout(() => setSpeech(null), Math.max(2800, text.length * 70));
  }, []);
  const say = useCallback((key: string, m?: Mood, vars: Record<string, string> = {}) => {
    const text = olLine(key, langRef.current, vars);
    if (m) react(m, 2600);
    if (text) speak(text);
  }, [react, speak]);

  // Page opens: wake up. No activity for 30 s: drowsy, then asleep. Any movement wakes it.
  useEffect(() => {
    const t = setTimeout(() => react("waking", 1800), 250);
    const doze = () => {
      clearTimeout(nap.current);
      nap.current = setTimeout(() => {
        react("drowsy", 0);
        nap.current = setTimeout(() => { sleeping.current = true; setAsleep(true); react("sleeping", 0); }, 6000);
      }, IDLE_MS);
    };
    const activity = () => {
      if (sleeping.current) { sleeping.current = false; setAsleep(false); react("waking", 1600); const t = olLine("wake", langRef.current); if (t) speak(t); }
      else if (mood.current === "drowsy") react("idle", 0);
      doze();
    };
    const events = ["pointermove", "pointerdown", "keydown", "scroll", "touchstart"] as const;
    events.forEach(e => window.addEventListener(e, activity, { passive: true }));
    doze();
    return () => { clearTimeout(t); clearTimeout(nap.current); events.forEach(e => window.removeEventListener(e, activity)); };
  }, [react, speak]);

  const value = useMemo(() => ({ react, say, ref, asleep, reduce, lang, setLang, speech, jolt }), [react, say, asleep, reduce, lang, setLang, speech, jolt]);
  return <MascotContext.Provider value={value}>{children}</MascotContext.Provider>;
}

export function useMascot() {
  const c = useContext(MascotContext);
  return c ?? { react: () => {}, say: () => {}, ref: { current: null }, asleep: false, reduce: false, lang: "en" as OlLang, setLang: () => {}, speech: null, jolt: { kind: "hop" as const, n: 0 } };
}

// Clicking Ol makes it laugh.
export function Mascot({ size = 140, className, label = "Ol, the OneLocal mascot. Click to say hi." }: { size?: number | string; className?: string; label?: string }) {
  const { ref, say, reduce, jolt } = useMascot();
  const [scope, animate] = useAnimate();
  // A hop when Ol is happy or excited, a head-shake when confused. Runs on a wrapper so the avatar itself never remounts.
  useEffect(() => {
    if (!jolt.n || reduce || !scope.current) return;
    if (jolt.kind === "hop") void animate(scope.current, { y: [0, -28, 0, -10, 0], scaleY: [1, 1.08, 0.9, 1.04, 1], scaleX: [1, 0.94, 1.1, 0.98, 1] }, { duration: 0.75, ease: "easeOut" });
    else void animate(scope.current, { x: [0, -9, 9, -6, 4, 0] }, { duration: 0.5 });
  }, [jolt, reduce, animate, scope]);
  return (
    <button type="button" onClick={() => say("laugh", "laughing")} aria-label={label} className={cn("ol-mascot cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#8cf52b]", className)}>
      <span ref={scope} className="ol-mascot-body block" style={{ transformOrigin: "50% 100%" }}>
        <OlAvatar controller={ref} still={reduce} size={size} />
      </span>
    </button>
  );
}

// Bottom-right on every page that does not place Ol itself. A section's tip shows for a few seconds when that section
// comes into view, then goes away so it never sits on top of the page (e.g. the demo's "Try again" button); what Ol says
// goes away on its own too. Smaller on phones; the tip bubble is hidden on very small screens.
const SECTION_TIP_MS = 6000;
export function FloatingMascot() {
  const path = usePathname();
  const { asleep, speech } = useMascot();
  const [sectionTip, setTip] = useState<string | null>(null);
  const tip = speech?.text ?? sectionTip;
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    setClosed(false); setTip(null);
    const sections = [...document.querySelectorAll<HTMLElement>("[data-mascot-tip]")];
    if (!sections.length) return;
    let last: string | null = null;
    let hide: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(entries => {
      const best = entries.filter(e => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      const next = (best?.target as HTMLElement | undefined)?.dataset.mascotTip ?? null;
      if (!next || next === last) return;
      last = next; setTip(next);
      clearTimeout(hide); hide = setTimeout(() => setTip(null), SECTION_TIP_MS);
    }, { threshold: [0.35, 0.6] });
    sections.forEach(s => io.observe(s));
    return () => { io.disconnect(); clearTimeout(hide); };
  }, [path]);
  // the dashboard frames the Partner app, which has its own Ol: one Ol on screen, not two
  if (path?.startsWith("/dashboard")) return null;
  return (
    <div data-ol-floating className="pointer-events-none fixed right-3 bottom-3 z-[2147483000] isolate flex items-end gap-2 sm:right-5 sm:bottom-5">
      <AnimatePresence mode="wait">
        {tip && !closed && !asleep && (
          <motion.div key={tip} initial={{ opacity: 0, y: 8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 4 }}
            className="pointer-events-auto relative mb-14 hidden max-w-[230px] rounded-2xl rounded-br-sm bg-white px-4 py-3 text-sm leading-snug font-medium text-neutral-900 shadow-[0_16px_40px_rgba(0,0,0,0.35)] min-[480px]:block">
            {tip}
            <button type="button" onClick={() => setClosed(true)} aria-label="Hide tip" className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-neutral-900 text-xs text-white">×</button>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="pointer-events-auto">
        <Mascot size="clamp(64px, 18vw, 96px)" />
      </div>
    </div>
  );
}
