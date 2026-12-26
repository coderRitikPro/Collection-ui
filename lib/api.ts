export const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

export type Counterparty = { id: number; name: string; phone?: string; category: string };
export type Col = {
  id: number; title: string; type: "FIXED_TARGET" | "OPEN_LEDGER"; targetAmount: number | null; openingBalance: number;
  currentBalance: number; totalPaid: number; totalReceived: number; status: "ACTIVE" | "SETTLED" | "ARCHIVED";
  counterparty: Counterparty; shareToken?: string | null; agreementUrl?: string | null;
};
export type Txn = {
  id: number; direction: "PAID_BY_ME" | "RECEIVED_BY_ME"; amount: number; runningBalance: number; paymentMode?: string;
  referenceNo?: string; txnDate: string; notes?: string; proofUrl?: string;
};
export type TxnPage = {
  items: Txn[]; total: number; page: number; size: number; totalPages: number;
  filteredPaid: number; filteredReceived: number; collection: Col;
};
export type Paged<T> = { content: T[]; totalElements: number; totalPages: number; number: number; size: number };

const fmt = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
export const inr = (n: number | string) => fmt.format(Number(n));

/** Direction of a net balance from the user's point of view (BRD FR-05). */
export function balanceInfo(b: number, who = "Counterparty") {
  const n = Number(b);
  if (n > 0) return { tone: "get", text: `${who} owes you ${inr(n)}`, short: "Left to receive" };
  if (n < 0) return { tone: "pay", text: `You owe ${who} ${inr(Math.abs(n))}`, short: "Left to pay" };
  return { tone: "even", text: "Settled", short: "Settled" };
}

export async function api<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const res = await fetch(BASE + path, {
    ...opts,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(opts.headers || {}) },
  });
  if (res.status === 401) {
    if (typeof window !== "undefined" && !path.startsWith("/api/auth")) { localStorage.removeItem("token"); window.location.href = "/login"; }
    throw new Error("Please sign in again");
  }
  if (!res.ok) {
    const text = await res.text();
    let msg = text;
    try { msg = JSON.parse(text).message || text; } catch {}
    throw new Error(msg || res.statusText);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

/** Fetch from the public share endpoints — no auth header needed. */
export async function publicApi<T>(path: string): Promise<T> {
  const res = await fetch(BASE + path);
  if (!res.ok) {
    const text = await res.text();
    let msg = text;
    try { msg = JSON.parse(text).message || text; } catch {}
    throw new Error(msg || res.statusText);
  }
  return res.json();
}
