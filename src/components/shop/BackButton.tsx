"use client";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

export function BackButton({ fallback = "/cart" }: { fallback?: string }) {
  const router = useRouter();
  return (
    <button type="button" aria-label="Go back" className="p-2"
      onClick={() => (window.history.length > 1 ? router.back() : router.push(fallback))}>
      <ArrowLeft size={20} strokeWidth={1.8} />
    </button>
  );
}
