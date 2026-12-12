"use client";
import { useRef, useState } from "react";
import { ImagePlus } from "lucide-react";

/** Shrinks a photo in the browser (longest side 2000px, JPEG) so several phone photos upload quickly. HEIC etc. are sent as is. */
async function shrink(f: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 600_000) return f;
  try {
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.85));
    return blob && blob.size < f.size ? new File([blob], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : f;
  } catch { return f; }
}

/** Existing showroom photos (tick to remove) + add new ones with preview. */
export function ShowroomPhotos({ photos, max }: { photos: string[]; max: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [added, setAdded] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const room = max - photos.length;

  async function pick(list: FileList | null) {
    if (!list?.length || !input.current) return;
    setBusy(true);
    const files = await Promise.all([...list].slice(0, Math.max(room, 0)).map(shrink));
    const dt = new DataTransfer();
    files.forEach((f) => dt.items.add(f));
    input.current.files = dt.files;
    setAdded(files.map((f) => URL.createObjectURL(f)));
    setBusy(false);
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2">
        {photos.map((u, i) => (
          <label key={u} className="group relative block overflow-hidden rounded-md border border-zinc-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt={`Showroom photo ${i + 1}`} className="aspect-[4/3] w-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-white/90 px-1.5 py-1 text-[11px]"><input type="checkbox" name={`remove_${i}`} /> Remove</span>
          </label>
        ))}
        {added.map((u) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={u} src={u} alt="New photo" className="aspect-[4/3] w-full rounded-md border-2 border-dashed border-emerald-400 object-cover" />
        ))}
        {room > 0 && (
          <button type="button" onClick={() => input.current?.click()} className="flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed border-zinc-200 text-xs text-zinc-500 hover:border-zinc-400">
            <ImagePlus size={20} />{busy ? "Preparing…" : added.length ? "Choose again" : "Add photos"}
          </button>
        )}
      </div>
      <input ref={input} type="file" name="photos_new" accept="image/*" multiple className="hidden" onChange={(e) => pick(e.target.files)} />
      <p className="text-[11px] text-zinc-500">Up to {max} photos of the shop front, counter or shelves. Phone photos are fine — they are resized automatically.{added.length ? ` ${added.length} new photo(s) will be added when you save.` : ""}</p>
    </div>
  );
}
