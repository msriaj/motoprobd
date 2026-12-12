"use server";
import { revalidatePath } from "next/cache";
import { requireUser, MANAGERS } from "@/lib/auth";
import { back, errMsg } from "@/lib/flash";
import { parseDhakaDate } from "@/lib/format";
import { transfer, ownerMoney, openingBalance, addMoneyAccount } from "@/lib/services/money";

const date = (fd: FormData) => (fd.get("date") ? parseDhakaDate(String(fd.get("date")), new Date()) : undefined);

async function run(fn: () => Promise<unknown>, ok: string) {
  let err = "";
  try { await fn(); } catch (e) { err = errMsg(e); }
  revalidatePath("/admin/accounts");
  back("/admin/accounts", err ? { err } : { ok });
}

export async function doTransfer(fd: FormData) {
  const u = await requireUser(MANAGERS);
  await run(() => transfer({ fromId: String(fd.get("fromId")), toId: String(fd.get("toId")), amount: Number(fd.get("amount")), fee: Number(fd.get("fee") || 0), note: String(fd.get("note") ?? ""), date: date(fd) }, u.id), "Transfer recorded");
}

export async function doOwner(fd: FormData) {
  const u = await requireUser(["ADMIN"]);
  await run(() => ownerMoney({ kind: String(fd.get("kind")) as "CAPITAL", accountId: String(fd.get("accountId")), amount: Number(fd.get("amount")), note: String(fd.get("note") ?? ""), date: date(fd) }, u.id), "Owner entry recorded");
}

export async function doOpening(fd: FormData) {
  const u = await requireUser(["ADMIN"]);
  await run(() => openingBalance(String(fd.get("accountId")), Number(fd.get("amount")), u.id), "Opening balance recorded");
}

export async function doAddAccount(fd: FormData) {
  await requireUser(["ADMIN"]);
  await run(() => addMoneyAccount(String(fd.get("name") ?? "")), "Account added");
}
