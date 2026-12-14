"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "./icons";

/** art = icon name from ./icons (used when there is no image); bg = theme classes */
export type Slide = { eyebrow: string; title: string; sub: string; cta: string; href: string; bg: string; art: string; image?: string | null };

export function Banner({ slides }: { slides: Slide[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = Math.max(slides.length, 1);
  // Auto-advance every 6 s, but not while the pointer or keyboard focus is on the banner, nor for people who turned off motion.
  useEffect(() => {
    if (paused || n < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), 6000);
    return () => clearInterval(t);
  }, [n, paused]);
  const go = (d: number) => setI((x) => (x + d + n) % n);
  return (
    <section className="relative overflow-hidden" aria-roledescription="carousel" aria-label="Offers"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className="flex transition-transform duration-500 motion-reduce:transition-none" style={{ transform: `translateX(-${i * 100}%)` }}>
        {slides.map((s, k) => (
          <div key={k} className={`relative flex min-w-full items-center ${s.bg}`} aria-hidden={k !== i} aria-roledescription="slide" aria-label={`${k + 1} of ${slides.length}`}>
            <div className="mx-auto grid w-full max-w-7xl grid-cols-[1fr_auto] items-center gap-4 px-12 py-8 md:h-[300px] md:px-16">
              <div>
                <div className="text-xs font-semibold uppercase tracking-[0.2em] opacity-70">{s.eyebrow}</div>
                <h2 className="mt-2 max-w-xl text-2xl font-bold leading-tight md:text-5xl">{s.title}</h2>
                <p className="mt-2 max-w-md text-sm opacity-80 md:text-base">{s.sub}</p>
                <Link href={s.href} tabIndex={k === i ? 0 : -1} className="mt-4 inline-block rounded-sm bg-white/95 px-5 py-2 text-sm font-semibold text-zinc-900 shadow hover:bg-white">{s.cta}</Link>
              </div>
              {s.image
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={s.image} alt="" loading={k === 0 ? "eager" : "lazy"} className="h-28 w-28 object-contain md:h-60 md:w-72" />
                : <Icon name={s.art} className="h-24 w-24 opacity-90 md:h-44 md:w-44" />}
            </div>
          </div>
        ))}
      </div>
      <button aria-label="Previous slide" onClick={() => go(-1)} className="absolute left-0 top-1/2 flex h-11 w-8 -translate-y-1/2 items-center justify-center bg-white/70 text-zinc-700 hover:bg-white">‹</button>
      <button aria-label="Next slide" onClick={() => go(1)} className="absolute right-0 top-1/2 flex h-11 w-8 -translate-y-1/2 items-center justify-center bg-white/70 text-zinc-700 hover:bg-white">›</button>
      {/* Dots: small to look at, but each sits in a 24 px tap area */}
      <div className="absolute bottom-1 left-1/2 flex -translate-x-1/2">
        {slides.map((_, k) => (
          <button key={k} aria-label={`Slide ${k + 1}`} aria-current={k === i} onClick={() => setI(k)} className="flex h-6 w-6 items-center justify-center">
            <span className={`h-2 w-2 rounded-full border border-zinc-500 ${k === i ? "bg-zinc-600" : "bg-transparent"}`} />
          </button>
        ))}
      </div>
    </section>
  );
}
