"use client";
import { useEffect, useRef, useState } from "react";
import { TITLE_MAX, DESC_MAX } from "@/lib/seo";

type Auto = { title: string; description: string };

/**
 * Meta title + description inputs with a live Google preview. Blank fields use the automatic text
 * (`auto`, or `autoFrom(form)` recomputed as the surrounding form is edited).
 */
export function SeoFields({ path, siteName, title = "", description = "", auto, autoFrom, compact, names = { title: "metaTitle", description: "metaDescription" } }: {
  path: string; siteName: string; title?: string; description?: string; auto?: Auto; autoFrom?: (f: HTMLFormElement) => Auto; compact?: boolean;
  names?: { title: string; description: string };
}) {
  const [t, setT] = useState(title);
  const [d, setD] = useState(description);
  const [a, setA] = useState<Auto>(auto ?? { title: "", description: "" });
  const box = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState("motoprobd.com");
  useEffect(() => setHost(window.location.host.replace(/^www\./, "")), []);

  useEffect(() => {
    const form = box.current?.closest("form");
    if (!form || !autoFrom) return;
    const run = () => setA(autoFrom(form));
    run();
    form.addEventListener("input", run);
    form.addEventListener("change", run);
    return () => { form.removeEventListener("input", run); form.removeEventListener("change", run); };
  }, [autoFrom]);

  const shownTitle = t.trim() || (a.title ? `${a.title} | ${siteName}` : siteName);
  const shownDesc = d.trim() || a.description;
  const count = (n: number, max: number, good: number) => <span className={n > max ? "text-red-600" : n > good ? "text-amber-600" : "text-zinc-400"}>{n}/{max}</span>;

  return (
    <div ref={box} className={compact ? "grid gap-3 lg:grid-cols-[1fr_1fr]" : "space-y-3"}>
      <div className="space-y-2">
        <div>
          <label className="label flex justify-between"><span>Meta title</span>{count(t.length, TITLE_MAX, 60)}</label>
          <input className="input" name={names.title} value={t} maxLength={TITLE_MAX} onChange={(e) => setT(e.target.value)} placeholder={a.title ? `Auto: ${a.title}` : "Leave blank for automatic"} />
        </div>
        <div>
          <label className="label flex justify-between"><span>Meta description</span>{count(d.length, DESC_MAX, 160)}</label>
          <textarea className="input" name={names.description} rows={compact ? 2 : 3} value={d} maxLength={DESC_MAX} onChange={(e) => setD(e.target.value)} placeholder={a.description ? `Auto: ${a.description}` : "Leave blank for automatic"} />
        </div>
        {!compact && <p className="text-[11px] text-zinc-500">Leave blank to use the automatic text. A custom title is shown exactly as typed.</p>}
      </div>
      <div className="rounded-lg border border-zinc-200 bg-white p-3 text-sm" aria-label="Google preview">
        <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-zinc-400">Google preview{(t || d) ? "" : " · automatic"}</div>
        <div className="truncate text-xs text-zinc-600">{host}{path === "/" ? "" : ` › ${path.replace(/^\//, "").replace(/[/?=&]+/g, " › ")}`}</div>
        <div className="line-clamp-1 text-[17px] leading-snug text-[#1a0dab]">{shownTitle}</div>
        <div className="line-clamp-2 text-[13px] text-zinc-600">{shownDesc || "No description — Google will pick text from the page."}</div>
      </div>
    </div>
  );
}
