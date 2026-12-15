/**
 * Shop events for Google Analytics 4 and the Meta (Facebook) Pixel. Both are optional: each call is a no-op
 * unless the tag was loaded (IDs set in Admin → Website → SEO). Safe to call from any client component.
 */
type Item = { id: string; name: string; price: number; qty?: number; brand?: string; category?: string };
type W = Window & { gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void };

const ga = (event: string, params: Record<string, unknown>) => { if (typeof window !== "undefined") (window as W).gtag?.("event", event, params); };
const fb = (event: string, params: Record<string, unknown>) => { if (typeof window !== "undefined") (window as W).fbq?.("track", event, params); };
const gaItems = (items: Item[]) => items.map((i) => ({ item_id: i.id, item_name: i.name, price: i.price, quantity: i.qty ?? 1, item_brand: i.brand, item_category: i.category }));
const total = (items: Item[]) => items.reduce((s, i) => s + i.price * (i.qty ?? 1), 0);

export const track = {
  viewItem(i: Item) {
    ga("view_item", { currency: "BDT", value: i.price, items: gaItems([i]) });
    fb("ViewContent", { content_ids: [i.id], content_name: i.name, content_type: "product", value: i.price, currency: "BDT" });
  },
  addToCart(i: Item) {
    ga("add_to_cart", { currency: "BDT", value: i.price * (i.qty ?? 1), items: gaItems([i]) });
    fb("AddToCart", { content_ids: [i.id], content_name: i.name, content_type: "product", value: i.price * (i.qty ?? 1), currency: "BDT" });
  },
  beginCheckout(items: Item[]) {
    ga("begin_checkout", { currency: "BDT", value: total(items), items: gaItems(items) });
    fb("InitiateCheckout", { content_ids: items.map((i) => i.id), num_items: items.reduce((s, i) => s + (i.qty ?? 1), 0), value: total(items), currency: "BDT" });
  },
  purchase(orderNo: string, value: number, shipping: number, items: Item[]) {
    ga("purchase", { transaction_id: orderNo, currency: "BDT", value, shipping, items: gaItems(items) });
    fb("Purchase", { content_ids: items.map((i) => i.id), content_type: "product", value, currency: "BDT" });
  },
  search(term: string) {
    ga("search", { search_term: term });
    fb("Search", { search_string: term });
  },
};
