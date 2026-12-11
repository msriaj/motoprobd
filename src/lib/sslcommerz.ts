import "server-only";

const base = () => (process.env.SSLCOMMERZ_SANDBOX === "false" ? "https://securepay.sslcommerz.com" : "https://sandbox.sslcommerz.com");

export function sslConfigured() {
  return !!(process.env.SSLCOMMERZ_STORE_ID && process.env.SSLCOMMERZ_STORE_PASSWORD);
}

type InitOrder = { tranId: string; total: number; name: string; email?: string | null; phone: string; address: string; area: string; itemCount: number; orderNo: string };

/** Starts a payment session; returns the gateway URL to redirect the customer to. */
export async function initPayment(o: InitOrder): Promise<string> {
  const app = process.env.APP_URL ?? "http://localhost:3000";
  const body = new URLSearchParams({
    store_id: process.env.SSLCOMMERZ_STORE_ID!,
    store_passwd: process.env.SSLCOMMERZ_STORE_PASSWORD!,
    total_amount: o.total.toFixed(2),
    currency: "BDT",
    tran_id: o.tranId,
    success_url: `${app}/api/sslcommerz/success`,
    fail_url: `${app}/api/sslcommerz/fail`,
    cancel_url: `${app}/api/sslcommerz/cancel`,
    ipn_url: `${app}/api/sslcommerz/ipn`,
    cus_name: o.name,
    cus_email: o.email || "customer@motoprobd.com",
    cus_add1: o.address,
    cus_city: o.area === "INSIDE_DHAKA" ? "Dhaka" : "Bangladesh",
    cus_country: "Bangladesh",
    cus_phone: o.phone,
    shipping_method: "Courier",
    ship_name: o.name,
    ship_add1: o.address,
    ship_city: o.area === "INSIDE_DHAKA" ? "Dhaka" : "Bangladesh",
    ship_postcode: "1000",
    ship_country: "Bangladesh",
    num_of_item: String(o.itemCount),
    product_name: `MotoPro order ${o.orderNo}`,
    product_category: "Motorcycle parts",
    product_profile: "physical-goods",
    value_a: o.orderNo,
  });
  const res = await fetch(`${base()}/gwprocess/v4/api.php`, { method: "POST", body, cache: "no-store" });
  const json = (await res.json()) as { status?: string; GatewayPageURL?: string; failedreason?: string };
  if (json.status !== "SUCCESS" || !json.GatewayPageURL) throw new Error(json.failedreason || "Could not start payment");
  return json.GatewayPageURL;
}

export type Validation = { ok: boolean; tranId?: string; amount?: number; valId?: string };

/** Never trust the redirect alone: confirm with SSLCommerz server-side. */
export async function validatePayment(valId: string): Promise<Validation> {
  const q = new URLSearchParams({
    val_id: valId,
    store_id: process.env.SSLCOMMERZ_STORE_ID!,
    store_passwd: process.env.SSLCOMMERZ_STORE_PASSWORD!,
    format: "json",
  });
  const res = await fetch(`${base()}/validator/api/validationserverAPI.php?${q}`, { cache: "no-store" });
  const j = (await res.json()) as { status?: string; tran_id?: string; amount?: string; currency?: string; val_id?: string };
  const ok = (j.status === "VALID" || j.status === "VALIDATED") && j.currency === "BDT";
  return { ok, tranId: j.tran_id, amount: j.amount ? Number(j.amount) : undefined, valId: j.val_id };
}
