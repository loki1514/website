"use client";

// The partner sign-up and sign-in (partner.onelocal.co/dashboard). The Partner app (the same app as on the phone, running on the web)
// fills the whole window, with no bar of this site's own, and does its own sign-up and sign-in. This page only frames it:
// "Become a partner" arrives with ?start=signup and the app opens on its Create account flow; "Sign in" with ?start=signin opens its
// sign-in. A login the app already keeps goes straight to its dashboard either way.
// The website keeps no session and no login of its own.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ContourField } from "@/components/landing/contour-field";
import { appLang } from "@/lib/ol-lines";

export function Dashboard({ appUrl, fonts }: { appUrl: string | null; fonts: string }) {
  const [loaded, setLoaded] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);

  // The frame's address is set here, once, when the page opens. It is never touched again: a cross-origin frame reloads on every
  // change, and the reloaded app would start over, a loop that showed a white page.
  useEffect(() => {
    if (!appUrl || !frame.current) return;
    let lang = "en";   // the language picked on the website (the mascot's saved choice) opens the app in it
    try { lang = appLang(localStorage.getItem("onelocal.ol-lang.v1")); } catch { /* storage blocked */ }
    const want = new URLSearchParams(window.location.search).get("start");
    const start = want === "signup" || want === "signin" ? `&start=${want}` : "";
    frame.current.src = `${appUrl}/?lang=${lang}${start}`;
  }, [appUrl]);

  if (appUrl) return (
    // the app's own first screen is this same dark ground and lime ring (one-local-flutter web/index.html), so no white shows between them
    <main className="fixed inset-0 bg-[#03150E]">
      {!loaded && <div className="absolute inset-0 grid place-items-center" role="status" aria-label="Opening your dashboard">
        <i className="size-10 animate-spin rounded-full border-3 border-white/15 border-t-[#B3F400]" /></div>}
      <iframe ref={frame} title="OneLocal Partner dashboard" onLoad={e => { if (e.currentTarget.getAttribute("src")) setLoaded(true); }}
        allow="camera; microphone; geolocation; clipboard-read; clipboard-write" className="relative block size-full border-0" />
    </main>
  );

  return (
    <div className={`ol-landing ol-dashboard ${fonts} relative h-svh overflow-hidden`}>
      <ContourField mood="cream" still className="fixed inset-0 size-full" />
      <div className="relative flex h-svh flex-col">
        <header data-tone="forest" className="z-10 px-3 pt-3 pb-3">
          <div className="ol-glass ol-bar mx-auto flex h-12 max-w-5xl items-center justify-between gap-2 rounded-full pr-1.5 pl-4">
            <Link href="/" aria-label="OneLocal partners home" className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/onelocal-logo-on-dark.png" alt="OneLocal" className="h-5 w-auto sm:h-6" />
            </Link>
            <Link href="/" className="ol-bar-link shrink-0 whitespace-nowrap">Home</Link>
          </div>
        </header>
        <main className="mx-auto grid w-full max-w-5xl flex-1 content-center px-5 py-8">
          <div className="ol-card mx-auto w-full max-w-[26rem] p-7">
            <p className="ol-display text-2xl">The dashboard isn&apos;t connected yet.</p>
            <p className="mt-3 text-(--soft)">Our Latur team will call you, and you can use the OneLocal Partner app on your phone meanwhile.</p>
            <Link href="/" className="ol-pill mt-6">Back to home</Link>
          </div>
        </main>
      </div>
    </div>
  );
}
