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
          <div key={k} className={`relative flex h-[280px] min-w-full items-center sm:h-[380px] md:h-[520px] xl:h-[600px] ${s.image ? "bg-zinc-950 text-white" : s.bg}`} aria-hidden={k !== i} aria-roledescription="slide" aria-label={`${k + 1} of ${slides.length}`}>
            {s.image ? (
              <>
                {/* Full-width photo; the dark fade on the left keeps the title readable */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.image} alt="" loading={k === 0 ? "eager" : "lazy"} fetchPriority={k === 0 ? "high" : "auto"}
                  className="absolute inset-0 h-full w-full object-cover object-[70%_center]" />
                <div className="absolute inset-0 bg-black/35 bg-gradient-to-r from-black/80 via-black/45 to-transparent md:bg-transparent" />
              </>
            ) : (
              <Icon name={s.art} className="absolute right-12 top-1/2 h-24 w-24 -translate-y-1/2 opacity-20 md:right-24 md:h-56 md:w-56" />
            )}
            <div className="relative mx-auto w-full max-w-7xl px-12 md:px-16">
              <h2 className="max-w-[14ch] text-3xl font-bold leading-[1.1] drop-shadow-sm sm:text-4xl md:text-6xl">{s.title}</h2>
              <Link href={s.href} tabIndex={k === i ? 0 : -1} className="mt-6 inline-block rounded-sm bg-brand px-6 py-3 text-sm font-semibold text-white shadow hover:bg-red-700 md:text-base">{s.cta}</Link>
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
            <span className={`h-2 w-2 rounded-full border border-white/80 shadow ${k === i ? "bg-white" : "bg-black/30"}`} />
          </button>
        ))}
      </div>
    </section>
  );
}
