import { Send } from "lucide-react";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { PageHeader, Flash } from "@/components/ui";
import { type SP, one, back, errMsg } from "@/lib/flash";
import { getMail, saveMail, sendMail, layout, adminList, type MailSettings } from "@/lib/mail";

const PATH = "/admin/settings/email";

async function save(fd: FormData) {
  "use server";
  await requireUser(["ADMIN"]);
  let err = "";
  try {
    const cur = await getMail();
    const f = (k: string) => String(fd.get(k) ?? "").trim();
    const on = (k: string) => fd.get(k) === "on";
    const security = f("security");
    const next: MailSettings = {
      enabled: on("enabled"),
      host: f("host"), port: z.coerce.number().int().min(1).max(65535).parse(f("port") || "587"),
      secure: security === "ssl", user: f("user"),
      pass: f("pass") || cur.pass, // blank keeps the saved password
      fromName: f("fromName"), fromEmail: f("fromEmail"), adminEmails: f("adminEmails"),
      onNewOrder: on("onNewOrder"), onConfirmed: on("onConfirmed"), onShipped: on("onShipped"), onCancelled: on("onCancelled"), onDelivered: on("onDelivered"),
      reviewUrl: f("reviewUrl"),
    };
    if (next.fromEmail && !z.string().email().safeParse(next.fromEmail).success) throw new Error("From email is not a valid email");
    if (next.enabled && (!next.host || !next.fromEmail)) throw new Error("To turn emails on, fill in the SMTP server and the From email");
    if (next.reviewUrl && !/^https:\/\/\S+$/.test(next.reviewUrl)) throw new Error("Google review link must start with https://");
    if (fd.get("clearPass") === "on") next.pass = "";
    await saveMail(next);
  } catch (e) { err = errMsg(e); }
  if (err) back(PATH, { err });
  back(PATH, { ok: "Email settings saved" });
}

async function test(fd: FormData) {
  "use server";
  await requireUser(["ADMIN"]);
  let err = "", to = "";
  try {
    const m = await getMail();
    to = String(fd.get("to") ?? "").trim() || adminList(m)[0] || "";
    if (!z.string().email().safeParse(to).success) throw new Error("Enter an email address to send the test to");
    await sendMail(m, to, "MotoPro test email", layout("Test email", '<p style="font-size:14px">Your email settings work. Order emails will be sent from this address.</p>'));
  } catch (e) { err = `Test failed: ${errMsg(e)}`; }
  if (err) back(PATH, { err });
  back(PATH, { ok: `Test email sent to ${to}` });
}

function Toggle({ name, label, sub, on }: { name: string; label: string; sub: string; on: boolean }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-zinc-200 p-3 hover:bg-zinc-50">
      <input type="checkbox" name={name} defaultChecked={on} className="mt-0.5 h-4 w-4 accent-zinc-900" />
      <span><span className="block text-sm font-medium text-zinc-900">{label}</span><span className="text-xs text-zinc-500">{sub}</span></span>
    </label>
  );
}

export default async function EmailSettings({ searchParams }: { searchParams: SP }) {
  await requireUser(["ADMIN"]);
  const sp = await searchParams;
  const m = await getMail();
  return (
    <>
      <PageHeader title="Email" sub="Order emails to customers and staff" />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />
      <form action={save} className="grid max-w-3xl gap-4">
        <div className="card">
          <Toggle name="enabled" label="Send emails" sub="Master switch. Nothing is sent while this is off." on={m.enabled} />
        </div>

        <div className="card grid gap-4">
          <div><h2 className="card-title">Order emails</h2><p className="text-xs text-zinc-500">Customers only get emails if they typed an email at checkout.</p></div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Toggle name="onNewOrder" label="New order received (staff)" sub="To the staff emails below. Online-paid orders send once paid." on={m.onNewOrder} />
            <Toggle name="onConfirmed" label="Order confirmed (customer)" sub="When staff confirm it, or an online payment succeeds." on={m.onConfirmed} />
            <Toggle name="onShipped" label="Order shipped (customer)" sub="When marked shipped. Pickup orders say ready for pickup." on={m.onShipped} />
            <Toggle name="onDelivered" label="Order delivered (customer)" sub="When marked delivered. Asks for a Google review." on={m.onDelivered} />
            <Toggle name="onCancelled" label="Order cancelled (customer)" sub="Shows the refund if the order was paid." on={m.onCancelled} />
          </div>
          <div><label className="label" htmlFor="adminEmails">Staff emails for new orders</label>
            <input className="input" id="adminEmails" name="adminEmails" defaultValue={m.adminEmails} placeholder="owner@example.com, manager@example.com" />
            <p className="mt-1 text-xs text-zinc-500">Separate with commas.</p></div>
          <div><label className="label" htmlFor="reviewUrl">Google review link (delivered email)</label>
            <input className="input" id="reviewUrl" name="reviewUrl" type="url" defaultValue={m.reviewUrl} />
            <p className="mt-1 text-xs text-zinc-500">Leave blank to send the delivered email without a review button.</p></div>
        </div>

        <div className="card grid gap-4">
          <div><h2 className="card-title">Sender (SMTP)</h2><p className="text-xs text-zinc-500">From your email provider, e.g. Gmail (app password), Zoho Mail, Brevo or your hosting mail.</p></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="fromName">From name</label><input className="input" id="fromName" name="fromName" defaultValue={m.fromName} /></div>
            <div><label className="label" htmlFor="fromEmail">From email</label><input className="input" id="fromEmail" name="fromEmail" type="email" defaultValue={m.fromEmail} placeholder="orders@motoprobd.com" /></div>
            <div><label className="label" htmlFor="host">SMTP server</label><input className="input" id="host" name="host" defaultValue={m.host} placeholder="smtp.gmail.com" autoComplete="off" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label" htmlFor="port">Port</label><input className="input" id="port" name="port" inputMode="numeric" defaultValue={m.port} /></div>
              <div><label className="label" htmlFor="security">Security</label>
                <select className="input" id="security" name="security" defaultValue={m.secure ? "ssl" : "starttls"}><option value="starttls">STARTTLS (587)</option><option value="ssl">SSL (465)</option></select></div>
            </div>
            <div><label className="label" htmlFor="user">Username</label><input className="input" id="user" name="user" defaultValue={m.user} autoComplete="off" /></div>
            <div><label className="label" htmlFor="pass">Password</label>
              <input className="input" id="pass" name="pass" type="password" autoComplete="new-password" placeholder={m.pass ? "Saved. Leave blank to keep it" : "App password"} />
              {m.pass && <label className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500"><input type="checkbox" name="clearPass" className="accent-zinc-900" /> Remove saved password</label>}</div>
          </div>
        </div>
        <div><button className="btn">Save settings</button></div>
      </form>

      <form action={test} className="card mt-4 flex max-w-3xl flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1"><label className="label" htmlFor="to">Send a test email (uses saved settings)</label>
          <input className="input" id="to" name="to" type="email" placeholder={adminList(m)[0] || "you@example.com"} /></div>
        <button className="btn-ghost"><Send size={15} /> Send test</button>
      </form>
    </>
  );
}
