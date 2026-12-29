export const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

export type Counterparty = { id: number; name: string; phone?: string; category: string };
export type Col = {
  // type / targetAmount are legacy: new collections are always OPEN_LEDGER with no target and start at ₹0.
  id: number; title: string; type?: string; targetAmount?: number | null; openingBalance: number;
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
  if (n > 0) return { tone: "get", text: `${who} owes you ${inr(n)}`, short: "You will get" };
  if (n < 0) return { tone: "pay", text: `You owe ${who} ${inr(Math.abs(n))}`, short: "You need to pay" };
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

// ── Transaction entry helpers (shared rules with the mobile app) ─────────────

/** Backend column `transactions.notes` is VARCHAR(1000). */
export const NOTES_MAX = 1000;

export const PAY_MODES: { value: string; label: string; icon: string; upi?: boolean; bank?: boolean }[] = [
  { value: "UPI", label: "UPI", icon: "📱", upi: true },
  { value: "Bank Transfer (NEFT/RTGS/IMPS)", label: "Bank Transfer", icon: "🏦", bank: true },
  { value: "Cash", label: "Cash", icon: "💵" },
  { value: "Cheque", label: "Cheque", icon: "📝" },
  { value: "Loan Disbursement", label: "Loan", icon: "🏛️" },
  { value: "Other", label: "Other", icon: "💳" },
];

export type LineItem = { id: string; name: string; quantity: number; unit: string; unitPrice: number; total: number };

export const UNIT_OPTIONS = ["kg", "pcs", "litre", "bunch", "pair", "g", "ml", "box", "other"];

/** Sum of item totals, added in paise so it is exact to the last paisa. */
export function lineItemsTotal(items: LineItem[]): number {
  return items.reduce((s, i) => s + Math.round(i.total * 100), 0) / 100;
}

/** Returns an error message if the bill can't be submitted, otherwise null. */
export function lineItemsError(items: LineItem[]): string | null {
  if (items.some((i) => i.total > 0 && !i.name.trim())) return "Give every priced item a name.";
  if (lineItemsTotal(items) <= 0) return "Add at least one item with a quantity and price.";
  return null;
}

/** Human-readable breakdown stored in `notes`, e.g. `[Items] Tomato 1kg×₹50=₹50.00 | Total ₹50.00`. */
export function serializeLineItems(items: LineItem[]): string {
  const rows = items
    .filter((i) => i.name.trim() && i.total > 0)
    .map((i) => `${i.name.trim()} ${i.quantity}${i.unit}×₹${i.unitPrice}=₹${i.total.toFixed(2)}`)
    .join(" | ");
  return `[Items] ${rows} | Total ₹${lineItemsTotal(items).toFixed(2)}`;
}
