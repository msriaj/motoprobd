/** Image field for CMS forms: preview, upload a file, or paste a link. Pairs with imageField() in lib/uploads. */
/** `upload` = file upload only (no link box). */
export function ImageInput({ name, label, value, hint, upload }: { name: string; label: string; value?: string | null; hint?: string; upload?: boolean }) {
  return (
    <div>
      <label className="label">{label}</label>
      <div className="flex items-start gap-3">
        <div className="flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-md border border-zinc-200 bg-zinc-50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {value ? <img src={value} alt="" className="max-h-full max-w-full object-contain" /> : <span className="text-[11px] text-zinc-400">none</span>}
        </div>
        <div className="flex-1 space-y-1.5">
          <input className="input py-1.5 text-xs" type="file" name={`${name}_file`} accept="image/png,image/jpeg,image/webp,image/gif,image/x-icon" />
          {!upload && <input className="input py-1.5 text-xs" name={name} placeholder="…or paste an image link (/… or https://…)" />}
          {value && <label className="flex items-center gap-1.5 text-xs text-zinc-500"><input type="checkbox" name={`${name}_remove`} /> Remove image</label>}
          {hint && <p className="text-[11px] text-zinc-500">{hint}</p>}
        </div>
      </div>
    </div>
  );
}
