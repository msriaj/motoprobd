/** Shop logo: the uploaded image if there is one, otherwise the text mark (red "Moto" + "Pro"). */
export function Logo({ name, logoUrl, className = "" }: { name: string; logoUrl?: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (logoUrl) return <img src={logoUrl} alt={name} className={`h-8 w-auto max-w-[170px] object-contain md:h-9 ${className}`} />;
  const m = /^(Moto)(.*)$/i.exec(name);
  return <span className={className}>{m ? <><span className="text-red-600">{m[1]}</span>{m[2]}</> : name}</span>;
}
