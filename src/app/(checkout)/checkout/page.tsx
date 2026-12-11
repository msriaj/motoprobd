import { sslConfigured } from "@/lib/sslcommerz";
import { CheckoutForm } from "./CheckoutForm";

export const metadata = { title: "Checkout", robots: { index: false } };
export const dynamic = "force-dynamic";

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-[760px] px-4 pt-8">
      <h1 className="text-[32px] font-bold leading-tight">Checkout</h1>
      <p className="mb-6 text-xs text-zinc-600">Please fill in the fields below and place order to complete your purchase!</p>
      <CheckoutForm sslEnabled={sslConfigured()} />
    </div>
  );
}
