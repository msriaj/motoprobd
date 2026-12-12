"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";

type Acc = { id: string; name: string };

function Submit({ amount }: { amount: number }) {
  const { pending } = useFormStatus();
  return <button className="btn w-full py-2.5" disabled={pending || !(amount > 0)}>{pending ? "Saving…" : amount > 0 ? `Receive ৳${amount.toLocaleString("en-IN")}` : "Receive payment"}</button>;
}

/** Take money from a dealer: one tap for the full due, tap where the money went, done. */
export function PayForm({ action, due, accounts }: { action: (fd: FormData) => void; due: number; accounts: Acc[] }) {
  const [amount, setAmount] = useState(0);
  const [acc, setAcc] = useState(accounts[0]?.id ?? "");
  const quick = due > 0 ? [...new Set([due, Math.round(due / 2), 1000, 5000].filter((v) => v > 0 && v <= due))].slice(0, 3) : [];
  return (
    <form action={action} className="card space-y-3">
      <h2 className="card-title">Receive payment</h2>
      <input className="input py-2.5 text-lg font-semibold" name="amount" type="number" step="0.01" min="1" required value={amount || ""} onChange={(e) => setAmount(Number(e.target.value))} placeholder="Amount ৳" aria-label="Amount" />
      {quick.length > 0 && (
        <div className="flex gap-1.5">
          {quick.map((v, i) => (
            <button key={v} type="button" onClick={() => setAmount(v)} className={`flex-1 rounded-lg border px-2 py-1.5 text-xs font-medium ${amount === v ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 hover:border-zinc-400"}`}>
              {i === 0 ? `Full ৳${v.toLocaleString("en-IN")}` : `৳${v.toLocaleString("en-IN")}`}
            </button>
          ))}
        </div>
      )}
      <input type="hidden" name="accountId" value={acc} />
      <div className="flex flex-wrap gap-1.5">
        {accounts.map((a) => (
          <button key={a.id} type="button" onClick={() => setAcc(a.id)} className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${acc === a.id ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 hover:border-zinc-400"}`}>{a.name}</button>
        ))}
      </div>
      <input className="input" name="note" placeholder="Note (optional): bKash TrxID, cheque no." maxLength={200} />
      {amount > 0 && due > 0 && <p className="text-xs text-zinc-500">{amount >= due ? (amount > due ? `৳${(amount - due).toLocaleString("en-IN")} extra will be kept as advance.` : "Clears the full due.") : `Still owes ৳${(due - amount).toLocaleString("en-IN")} after this.`}</p>}
      <Submit amount={amount} />
    </form>
  );
}
