import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { Icon } from "./icons";

/** Splits "GPX Demon GR165R, GPX Demon GR250R" into a shared family ("GPX Demon") and short model tags. */
export function groupFits(list: string[]) {
  const words = list.map((s) => s.split(/\s+/));
  let n = 0;
  if (list.length > 1) {
    while (words.every((w) => w.length > n + 1 && w[n].toLowerCase() === words[0][n].toLowerCase())) n++;
  }
  const family = n ? words[0].slice(0, n).join(" ") : "";
  const models = words.map((w) => w.slice(n).join(" ").replace(/[()]/g, "").trim());
  return { family, models };
}

export function Fits({ bikes, links = [] }: { bikes: string[]; links?: (string | null)[] }) {
  if (!bikes.length) return null;
  const universal = bikes.length === 1 && /^universal/i.test(bikes[0]);
  const { family, models } = groupFits(bikes);
  return (
    <div className="rounded-md bg-[#f4f4f4] p-4">
      <div className="flex items-center gap-2 text-sm font-medium text-zinc-900">
        <CircleCheck size={18} className="text-emerald-600" />
        {universal ? "Universal fit — suits most bikes" : `Fits ${bikes.length} bike model${bikes.length > 1 ? "s" : ""}`}
      </div>
      {!universal && (
        <div className="mt-3 flex items-start gap-3">
          <Icon name="bike" className="mt-0.5 h-5 w-5 shrink-0 text-zinc-500" />
          <div className="min-w-0">
            {family && <div className="mb-1.5 text-xs uppercase tracking-wide text-zinc-500">{family}</div>}
            <ul className="flex flex-wrap gap-1.5">
              {models.map((m, i) => (
                <li key={i}>
                  {links[i]
                    ? <Link href={links[i]!} className="block rounded-full border border-zinc-300 bg-white px-3 py-1 text-[13px] text-zinc-800 hover:border-zinc-700" title={`All ${bikes[i]} parts`}>{m}</Link>
                    : <span className="block rounded-full border border-zinc-300 bg-white px-3 py-1 text-[13px] text-zinc-800">{m}</span>}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <p className="mt-3 text-xs text-zinc-600">Not sure? Send us your bike model and year using the help button.</p>
    </div>
  );
}
