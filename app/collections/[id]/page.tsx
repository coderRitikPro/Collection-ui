"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  api, inr, balanceInfo, BASE, Txn, TxnPage,
  lineItemsTotal, lineItemsError, serializeLineItems, NOTES_MAX,
} from "@/lib/api";
import Pager from "@/components/Pager";
import BillEditor, { BillRow, newBillRow, toLineItems } from "@/components/BillEditor";
import PaymentStep from "@/components/PaymentStep";

const MODES = ["Bank Transfer (NEFT/RTGS/IMPS)", "UPI", "Cheque", "Cash", "Loan Disbursement", "Other"];
type Dir = "PAID_BY_ME" | "RECEIVED_BY_ME";
export default function Ledger() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<TxnPage | null>(null);
  const [page, setPage] = useState(0); const [size, setSize] = useState(10);
  const [f, setF] = useState({ direction: "", mode: "", from: "", to: "", q: "" });
  const [modal, setModal] = useState<{ edit?: Txn; dir: Dir } | null>(null);
  const [err, setErr] = useState("");
  const [shareToken, setShareToken] = useState<string | null | undefined>(undefined);
  const [agreementUrl, setAgreementUrl] = useState<string | null>(null);
  const [editingAgreement, setEditingAgreement] = useState(false);
  const [agreementDraft, setAgreementDraft] = useState("");

  const load = useCallback(async () => {
    const p = new URLSearchParams({ page: String(page), size: String(size) });
    Object.entries(f).forEach(([k, v]) => v && p.set(k, v));
    try {
      const res = await api<TxnPage>(`/api/collections/${id}/transactions?${p}`);
      setData(res);
      setShareToken(res.collection.shareToken ?? null);
      setAgreementUrl(res.collection.agreementUrl ?? null);
      setErr("");
    } catch (e: any) { setErr(e.message); }
  }, [id, page, size, f]);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);

  const setFilter = (k: string, v: string) => { setF({ ...f, [k]: v }); setPage(0); };
  const filtered = Object.values(f).some(Boolean);

  async function remove(t: Txn) {
    const reason = window.prompt("Why are you deleting this entry? (optional)");
    if (reason === null) return;
    await api(`/api/collections/${id}/transactions/${t.id}?reason=${encodeURIComponent(reason)}`, { method: "DELETE" });
    load();
  }
  async function exportCsv() {
    const res = await fetch(`${BASE}/api/collections/${id}/export.csv`, { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
    const a = document.createElement("a"); a.href = URL.createObjectURL(await res.blob()); a.download = `collection-${id}.csv`; a.click();
  }

  async function generateShare() {
    try {
      const res = await api<{ shareToken: string }>(`/api/collections/${id}/share`, { method: "POST" });
      setShareToken(res.shareToken);
    } catch (e: any) { setErr(e.message); }
  }

  async function revokeShare() {
    if (!confirm("Revoke share link? Anyone who has it will lose access.")) return;
    try {
      await api(`/api/collections/${id}/share`, { method: "DELETE" });
      setShareToken(null);
    } catch (e: any) { setErr(e.message); }
  }

  function copyShareLink() {
    if (!shareToken) return;
    const url = `${window.location.origin}/s/${shareToken}`;
    navigator.clipboard.writeText(url).then(() => alert("Link copied to clipboard!"));
  }

  async function saveAgreement() {
    try {
      const res = await api<{ agreementUrl: string | null }>(`/api/collections/${id}/agreement`, {
        method: "PATCH",
        body: JSON.stringify({ agreementUrl: agreementDraft || null }),
      });
      setAgreementUrl((res as any).agreementUrl ?? null);
      setEditingAgreement(false);
    } catch (e: any) { setErr(e.message); }
  }

  function openAgreementEditor() {
    setAgreementDraft(agreementUrl ?? "");
    setEditingAgreement(true);
  }

  const c = data?.collection;
  const b = c ? balanceInfo(c.currentBalance, c.counterparty.name) : null;
  const who = c?.counterparty.name ?? "They";
  return (
    <div className="wrap">
      <header className="top">
        <div><Link href="/">← All collections</Link><h1>{c?.title ?? "Loading…"}</h1>{c && <small style={{ color: "var(--mute)" }}>{c.counterparty.name}{c.counterparty.phone ? ` · ${c.counterparty.phone}` : ""} · {c.status.toLowerCase()}</small>}</div>
        <div><button className="paid" onClick={() => setModal({ dir: "PAID_BY_ME" })}>+ I paid</button>{" "}
          <button className="recv" onClick={() => setModal({ dir: "RECEIVED_BY_ME" })}>+ {who} paid</button>{" "}
          <button onClick={exportCsv}>Export CSV</button>{" "}
          <button onClick={openAgreementEditor}>📄 Agreement</button>{" "}
          {shareToken
            ? <><button onClick={copyShareLink}>📋 Copy link</button>{" "}<button onClick={revokeShare} style={{ color: "var(--mute)" }}>Revoke link</button></>
            : <button onClick={generateShare}>🔗 Share</button>
          }
        </div>
      </header>
      {err && <div className="err">{err}</div>}
      {c && b && (
        <div className="sum">
          <div><span>I paid</span><b className="pay">{inr(c.totalPaid)}</b></div>
          <div><span>{who} paid</span><b className="get">{inr(c.totalReceived)}</b></div>
          <div className={`net ${b.tone}`}><span>{b.short}</span><b className={b.tone}>{inr(Math.abs(Number(c.currentBalance)))}</b></div>
        </div>
      )}
      {agreementUrl && !editingAgreement && (
        <div style={{ margin: "0 0 12px", padding: "10px 14px", background: "var(--card, #f8f8f8)", borderRadius: 8, display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ color: "var(--mute)", fontSize: "0.85rem" }}>📄 Agreement:</span>
          <a href={agreementUrl} target="_blank" rel="noreferrer" style={{ wordBreak: "break-all", fontSize: "0.9rem" }}>{agreementUrl}</a>
          <button style={{ marginLeft: "auto", whiteSpace: "nowrap" }} onClick={openAgreementEditor}>Edit</button>
        </div>
      )}
      {editingAgreement && (
        <div style={{ margin: "0 0 12px", padding: "10px 14px", background: "var(--card, #f8f8f8)", borderRadius: 8, display: "flex", gap: 8, alignItems: "center" }}>
          <span style={{ color: "var(--mute)", fontSize: "0.85rem", whiteSpace: "nowrap" }}>📄 Agreement URL:</span>
          <input style={{ flex: 1 }} value={agreementDraft} onChange={(e) => setAgreementDraft(e.target.value)} placeholder="https://drive.google.com/…" />
          <button className="primary" onClick={saveAgreement}>Save</button>
          <button onClick={() => setEditingAgreement(false)}>Cancel</button>
        </div>
      )}
      <div className="filters">
        <select value={f.direction} onChange={(e) => setFilter("direction", e.target.value)} aria-label="Direction"><option value="">All entries</option><option value="PAID_BY_ME">I paid</option><option value="RECEIVED_BY_ME">{who} paid</option></select>
        <select value={f.mode} onChange={(e) => setFilter("mode", e.target.value)} aria-label="Payment mode"><option value="">Any mode</option>{MODES.map((m) => <option key={m}>{m}</option>)}</select>
        <input type="date" value={f.from} onChange={(e) => setFilter("from", e.target.value)} aria-label="From date" />
        <input type="date" value={f.to} onChange={(e) => setFilter("to", e.target.value)} aria-label="To date" />
        <input placeholder="Search notes or reference" value={f.q} onChange={(e) => setFilter("q", e.target.value)} />
      </div>
      {filtered && data && <p style={{ margin: "0 0 8px", color: "var(--mute)" }}>Filtered subtotal: I paid {inr(data.filteredPaid)}, {who} paid {inr(data.filteredReceived)}. Running balance still reflects the full ledger.</p>}
      <div className="scroll">
        <table>
          <thead><tr><th>Date</th><th>Details &amp; mode</th><th className="n">I paid</th><th className="n">{who} paid</th><th className="n">Running balance</th><th /></tr></thead>
          <tbody>
            {data?.items.map((t) => {
              const rb = balanceInfo(t.runningBalance, c?.counterparty.name);
              return (
                <tr key={t.id}>
                  <td>{new Date(t.txnDate).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</td>
                  <td>{t.notes || "—"}<small>{[t.paymentMode, t.referenceNo].filter(Boolean).join(" · ")}{t.proofUrl && <> · <a href={t.proofUrl} target="_blank" rel="noreferrer">proof</a></>}</small></td>
                  <td className="n out">{t.direction === "PAID_BY_ME" ? inr(t.amount) : ""}</td>
                  <td className="n in">{t.direction === "RECEIVED_BY_ME" ? inr(t.amount) : ""}</td>
                  <td className="n"><b className={rb.tone}>{inr(Math.abs(Number(t.runningBalance)))}</b><small>{rb.tone === "get" ? `${who} owes me` : rb.tone === "pay" ? `I owe ${who}` : "settled"}</small></td>
                  <td><button onClick={() => setModal({ edit: t, dir: t.direction })}>Edit</button> <button onClick={() => remove(t)}>Delete</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {data && data.items.length === 0 && <div className="empty">No entries yet. Use “+ I paid” or “+ {who} paid” to add one.</div>}
      </div>
      {data && data.total > 0 && <Pager page={data.page} totalPages={data.totalPages} total={data.total} size={size} noun="transactions" onPage={setPage} onSize={(n) => { setSize(n); setPage(0); }} />}
      {modal && <TxnModal id={id} {...modal} who={who} phone={c?.counterparty.phone} onClose={() => setModal(null)} onDone={() => { setModal(null); load(); }} />}
    </div>
  );
}

/**
 * How a new "I paid" entry is settled:
 * - PAY_NOW:      pick a payment method in the payment step → entry is recorded after Confirm.
 * - ALREADY_PAID: paid earlier outside the app → entry is recorded directly.
 */
type Settle = "PAY_NOW" | "ALREADY_PAID";
type Draft = { direction: Dir; amount: number; txnDate: string; referenceNo: string; notes: string; proofUrl: string };

function TxnModal({ id, edit, dir, who, phone, onClose, onDone }: { id: string; edit?: Txn; dir: Dir; who: string; phone?: string; onClose: () => void; onDone: () => void }) {
  const now = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const [f, setF] = useState({
    direction: dir, amount: edit ? String(edit.amount) : "", txnDate: edit ? edit.txnDate.slice(0, 16) : now,
    paymentMode: edit?.paymentMode ?? "UPI", referenceNo: edit?.referenceNo ?? "", notes: edit?.notes ?? "", proofUrl: edit?.proofUrl ?? "",
  });
  const [settle, setSettle] = useState<Settle | null>(null);
  const [itemised, setItemised] = useState(false);
  const [rows, setRows] = useState<BillRow[]>([newBillRow()]);
  const [payStep, setPayStep] = useState<Draft | null>(null);
  const [reason, setReason] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => { setF({ ...f, [k]: v }); setErr(""); };

  const isNewPaid = !edit && f.direction === "PAID_BY_ME"; // Pay now / Already paid and bills apply to new "I paid" entries
  const payNow = isNewPaid && settle === "PAY_NOW";
  const bill = isNewPaid && itemised;
  const showForm = !isNewPaid || settle !== null;
  const items = toLineItems(rows);
  const billTotal = lineItemsTotal(items);

  /** Validate the form and build the entry (without payment mode). Returns null and sets an error if invalid. */
  function draft(): Draft | null {
    let amount: number, notes = f.notes.trim();
    if (bill) {
      const e = lineItemsError(items);
      if (e) { setErr(e); return null; }
      amount = billTotal;
      notes = [serializeLineItems(items), notes].filter(Boolean).join(" | ");
    } else {
      amount = Math.round(Number(f.amount) * 100) / 100;
      if (!(amount > 0)) { setErr("Enter an amount greater than 0."); return null; }
    }
    if (!f.txnDate) { setErr("Pick a date and time."); return null; }
    if (f.proofUrl && !/^https?:\/\//i.test(f.proofUrl.trim())) { setErr("Proof link must start with http:// or https://"); return null; }
    if (notes.length > NOTES_MAX) { setErr(`Notes are too long (${notes.length}/${NOTES_MAX} characters).`); return null; }
    return { direction: f.direction, amount, txnDate: f.txnDate, referenceNo: f.referenceNo.trim(), notes, proofUrl: f.proofUrl.trim() };
  }

  async function post(d: Draft, paymentMode: string) {
    const body = JSON.stringify({
      ...d, paymentMode,
      referenceNo: d.referenceNo || null, notes: d.notes || null, proofUrl: d.proofUrl || null,
    });
    if (edit) await api(`/api/collections/${id}/transactions/${edit.id}?reason=${encodeURIComponent(reason)}`, { method: "PUT", body });
    else await api(`/api/collections/${id}/transactions`, { method: "POST", body });
    onDone();
  }

  async function save() {
    const d = draft();
    if (!d) return;
    if (payNow) { setPayStep(d); return; } // Pay now → payment step first
    setBusy(true);
    try { await post(d, f.paymentMode); } catch (e: any) { setErr(e.message); setBusy(false); }
  }

  /** Payment step confirmed → record the entry (errors are shown inside the payment step). */
  async function confirmPayment(mode: string, extra: string) {
    if (!payStep) return;
    const notes = [payStep.notes, extra].filter(Boolean).join(" | ");
    if (notes.length > NOTES_MAX) throw new Error(`Notes are too long (${notes.length}/${NOTES_MAX} characters).`);
    await post({ ...payStep, notes }, mode);
  }

  return (
    <div className="modal-bg" onClick={onClose}><div className="modal" onClick={(e) => e.stopPropagation()}>
      {payStep ? (
        <PaymentStep total={payStep.amount} phone={phone} onBack={() => setPayStep(null)} onConfirm={confirmPayment} />
      ) : (<>
      <h2>{edit ? "Edit entry" : "Add entry"}</h2>
      <div className="seg">
        <button className={`paid ${f.direction === "PAID_BY_ME" ? "on" : ""}`} onClick={() => set("direction", "PAID_BY_ME")}>I paid</button>
        <button className={`recv ${f.direction === "RECEIVED_BY_ME" ? "on" : ""}`} onClick={() => set("direction", "RECEIVED_BY_ME")}>{who} paid</button>
      </div>
      <p style={{ margin: "-4px 0 12px", color: "var(--mute)", fontSize: 13 }}>
        {f.direction === "PAID_BY_ME" ? `Money went from you to ${who}.` : `Money came from ${who} to you.`}
      </p>

      {isNewPaid && (
        <>
          <div className="choice" role="radiogroup" aria-label="How are you paying?">
            <button role="radio" aria-checked={settle === "PAY_NOW"} className={settle === "PAY_NOW" ? "on" : ""} onClick={() => { setSettle("PAY_NOW"); setErr(""); }}>
              <b>💸 Pay now</b><small>Pick a payment method and pay. The entry is recorded after you confirm.</small>
            </button>
            <button role="radio" aria-checked={settle === "ALREADY_PAID"} className={settle === "ALREADY_PAID" ? "on" : ""} onClick={() => { setSettle("ALREADY_PAID"); setErr(""); }}>
              <b>🧾 Already paid</b><small>You paid earlier. Just record the entry.</small>
            </button>
          </div>
          {!showForm && <p style={{ color: "var(--mute)", textAlign: "center" }}>Choose Pay now or Already paid to continue.</p>}
          {showForm && (
            <div className="seg">
              <button className={!itemised ? "on" : ""} onClick={() => { setItemised(false); setErr(""); }}>Simple entry</button>
              <button className={itemised ? "on" : ""} onClick={() => { setItemised(true); setErr(""); }}>Itemised bill</button>
            </div>
          )}
        </>
      )}

      {showForm && (<>
        {bill && <BillEditor rows={rows} onChange={(r) => { setRows(r); setErr(""); }} />}
        <div className="two">
          {!bill && <label>Amount (₹)<input type="number" min="0.01" step="0.01" value={f.amount} onChange={(e) => set("amount", e.target.value)} /></label>}
          <label>Date and time<input type="datetime-local" value={f.txnDate} onChange={(e) => set("txnDate", e.target.value)} /></label>
        </div>
        <div className="two">
          {/* With Pay now, the method is picked in the payment step */}
          {!payNow && <label>Payment mode<select value={f.paymentMode} onChange={(e) => set("paymentMode", e.target.value)}>{MODES.map((m) => <option key={m}>{m}</option>)}</select></label>}
          <label>UTR / cheque no.<input value={f.referenceNo} onChange={(e) => set("referenceNo", e.target.value)} /></label>
        </div>
        <label>{bill ? "Extra note (optional)" : "Note"}<textarea rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="1st loan tranche" /></label>
        <label>Proof link (optional)<input value={f.proofUrl} onChange={(e) => set("proofUrl", e.target.value)} placeholder="https://…" /></label>
        {edit && <label>Reason for change<input value={reason} onChange={(e) => setReason(e.target.value)} /></label>}
        {err && <div className="err">{err}</div>}
        <button className="primary" onClick={save} disabled={busy}>
          {edit ? "Save changes" : payNow ? `Proceed to pay${bill ? ` · ${inr(billTotal)}` : ""}` : `Save entry${bill ? ` · ${inr(billTotal)}` : ""}`}
        </button>{" "}
      </>)}
      <button onClick={onClose}>Cancel</button>
      </>)}
    </div></div>
  );
}
