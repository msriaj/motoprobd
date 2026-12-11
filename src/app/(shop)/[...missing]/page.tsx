import { notFound } from "next/navigation";

/** Sends unknown storefront URLs to the shop's own 404 page (with header and footer). */
export default function Missing() {
  notFound();
}
