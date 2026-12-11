"use client";
import { useRef } from "react";

/** Horizontal product carousel with arrow buttons (cards passed as children). */
export function ProductRow({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (d: number) => ref.current?.scrollBy({ left: d * ref.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <div className="relative">
      <div ref={ref} className="no-scrollbar grid snap-x snap-mandatory auto-cols-[46%] grid-flow-col gap-3 overflow-x-auto sm:auto-cols-[31%] lg:auto-cols-[calc(25%-9px)]">
        {children}
      </div>
      <button aria-label="Scroll left" onClick={() => scroll(-1)} className="absolute -left-1 top-1/2 hidden -translate-y-1/2 bg-white/80 px-1.5 py-2 shadow md:block">‹</button>
      <button aria-label="Scroll right" onClick={() => scroll(1)} className="absolute -right-1 top-1/2 hidden -translate-y-1/2 bg-white/80 px-1.5 py-2 shadow md:block">›</button>
    </div>
  );
}
