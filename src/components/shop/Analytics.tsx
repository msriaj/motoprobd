"use client";
import Script from "next/script";
import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { track } from "@/lib/track";

/** Google Analytics 4 + Meta Pixel, loaded only when their IDs are set (Admin → Website → SEO). Storefront only. */
export function Analytics({ ga4, pixel }: { ga4: string; pixel: string }) {
  const path = usePathname();
  const sp = useSearchParams();
  const first = useRef(true);
  // GA4 counts page changes itself (history events); the Pixel needs a PageView on each client-side navigation.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    (window as Window & { fbq?: (...a: unknown[]) => void }).fbq?.("track", "PageView");
  }, [path, sp]);
  if (!ga4 && !pixel) return null;
  return (
    <>
      {ga4 && <>
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga4}`} strategy="afterInteractive" />
        <Script id="ga4" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${ga4}');`}</Script>
      </>}
      {pixel && (
        <Script id="meta-pixel" strategy="afterInteractive">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixel}');fbq('track','PageView');`}</Script>
      )}
    </>
  );
}

/** Fires one event when a page opens (product view, search). */
export function TrackView({ item, search }: { item?: Parameters<typeof track.viewItem>[0]; search?: string }) {
  useEffect(() => {
    // the tags load after the page; wait a moment so the first event isn't lost
    const t = setTimeout(() => { if (item) track.viewItem(item); if (search) track.search(search); }, 1200);
    return () => clearTimeout(t);
  }, [item?.id, search]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Purchase event on the "order placed" page, once per order (reloads don't count it again). */
export function TrackPurchase({ orderNo, value, shipping, items }: { orderNo: string; value: number; shipping: number; items: Parameters<typeof track.purchase>[3] }) {
  useEffect(() => {
    const key = `mp_tracked_${orderNo}`;
    if (sessionStorage.getItem(key) || localStorage.getItem(key)) return;
    const t = setTimeout(() => { track.purchase(orderNo, value, shipping, items); localStorage.setItem(key, "1"); }, 1200);
    return () => clearTimeout(t);
  }, [orderNo]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
