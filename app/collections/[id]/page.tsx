"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api, inr, balanceInfo, BASE, Txn, TxnPage } from "@/lib/api";
import Pager from "@/components/Pager";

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
  return (
    <div className="wrap">
      <header className="top">
        <div><Link href="/">← All collections</Link><h1>{c?.title ?? "Loading…"}</h1>{c && <small style={{ color: "var(--mute)" }}>{c.counterparty.name}{c.counterparty.phone ? ` · ${c.counterparty.phone}` : ""} · {c.status.toLowerCase()}</small>}</div>
        <div><button className="paid" onClick={() => setModal({ dir: "PAID_BY_ME" })}>+ You paid</button>{" "}
          <button className="recv" onClick={() => setModal({ dir: "RECEIVED_BY_ME" })}>+ You received</button>{" "}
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
          {c.targetAmount && <div><span>Agreed price</span><b>{inr(c.targetAmount)}</b></div>}
          <div><span>Total you paid</span><b className="pay">{inr(c.totalPaid)}</b></div>
          <div><span>Total you received</span><b className="get">{inr(c.totalReceived)}</b></div>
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
        <select value={f.direction} onChange={(e) => setFilter("direction", e.target.value)} aria-label="Direction"><option value="">Paid and received</option><option value="PAID_BY_ME">You paid</option><option value="RECEIVED_BY_ME">You received</option></select>
        <select value={f.mode} onChange={(e) => setFilter("mode", e.target.value)} aria-label="Payment mode"><option value="">Any mode</option>{MODES.map((m) => <option key={m}>{m}</option>)}</select>
        <input type="date" value={f.from} onChange={(e) => setFilter("from", e.target.value)} aria-label="From date" />
        <input type="date" value={f.to} onChange={(e) => setFilter("to", e.target.value)} aria-label="To date" />
        <input placeholder="Search notes or reference" value={f.q} onChange={(e) => setFilter("q", e.target.value)} />
      </div>
      {filtered && data && <p style={{ margin: "0 0 8px", color: "var(--mute)" }}>Filtered subtotal: paid {inr(data.filteredPaid)}, received {inr(data.filteredReceived)}. Running balance still reflects the full ledger.</p>}
      <div className="scroll">
        <table>
          <thead><tr><th>Date</th><th>Details &amp; mode</th><th className="n">You paid (out)</th><th className="n">You received (in)</th><th className="n">Running balance</th><th /></tr></thead>
          <tbody>
            {data?.items.map((t) => {
              const rb = balanceInfo(t.runningBalance, c?.counterparty.name);
              return (
                <tr key={t.id}>
                  <td>{new Date(t.txnDate).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</td>
                  <td>{t.notes || "—"}<small>{[t.paymentMode, t.referenceNo].filter(Boolean).join(" · ")}{t.proofUrl && <> · <a href={t.proofUrl} target="_blank" rel="noreferrer">proof</a></>}</small></td>
                  <td className="n out">{t.direction === "PAID_BY_ME" ? inr(t.amount) : ""}</td>
                  <td className="n in">{t.direction === "RECEIVED_BY_ME" ? inr(t.amount) : ""}</td>
                  <td className="n"><b className={rb.tone}>{inr(Math.abs(Number(t.runningBalance)))}</b><small>{rb.tone === "get" ? "to receive" : rb.tone === "pay" ? "to pay" : "settled"}</small></td>
                  <td><button onClick={() => setModal({ edit: t, dir: t.direction })}>Edit</button> <button onClick={() => remove(t)}>Delete</button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {data && data.items.length === 0 && <div className="empty">No entries match. Use “You paid” or “You received” to add one.</div>}
      </div>
      {data && data.total > 0 && <Pager page={data.page} totalPages={data.totalPages} total={data.total} size={size} noun="transactions" onPage={setPage} onSize={(n) => { setSize(n); setPage(0); }} />}
      {modal && <TxnModal id={id} {...modal} onClose={() => setModal(null)} onDone={() => { setModal(null); load(); }} />}
    </div>
  );
}

function TxnModal({ id, edit, dir, onClose, onDone }: { id: string; edit?: Txn; dir: Dir; onClose: () => void; onDone: () => void }) {
  const now = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const [f, setF] = useState({
    direction: dir, amount: edit ? String(edit.amount) : "", txnDate: edit ? edit.txnDate.slice(0, 16) : now,
    paymentMode: edit?.paymentMode ?? "UPI", referenceNo: edit?.referenceNo ?? "", notes: edit?.notes ?? "", proofUrl: edit?.proofUrl ?? "",
  });
  const [reason, setReason] = useState(""); const [err, setErr] = useState("");
  const set = (k: string, v: string) => setF({ ...f, [k]: v });
  async function save() {
    try {
      const body = JSON.stringify({ ...f, amount: Number(f.amount) });
      if (edit) await api(`/api/collections/${id}/transactions/${edit.id}?reason=${encodeURIComponent(reason)}`, { method: "PUT", body });
      else await api(`/api/collections/${id}/transactions`, { method: "POST", body });
      onDone();
    } catch (e: any) { setErr(e.message); }
  }
  return (
    <div className="modal-bg" onClick={onClose}><div className="modal" onClick={(e) => e.stopPropagation()}>
      <h2>{edit ? "Edit entry" : "Add entry"}</h2>
      <div className="seg">
        <button className={`paid ${f.direction === "PAID_BY_ME" ? "on" : ""}`} onClick={() => set("direction", "PAID_BY_ME")}>You paid</button>
        <button className={`recv ${f.direction === "RECEIVED_BY_ME" ? "on" : ""}`} onClick={() => set("direction", "RECEIVED_BY_ME")}>You received</button>
      </div>
      <div className="two">
        <label>Amount (₹)<input type="number" min="0.01" step="0.01" value={f.amount} onChange={(e) => set("amount", e.target.value)} /></label>
        <label>Date and time<input type="datetime-local" value={f.txnDate} onChange={(e) => set("txnDate", e.target.value)} /></label>
      </div>
      <div className="two">
        <label>Payment mode<select value={f.paymentMode} onChange={(e) => set("paymentMode", e.target.value)}>{MODES.map((m) => <option key={m}>{m}</option>)}</select></label>
        <label>UTR / cheque no.<input value={f.referenceNo} onChange={(e) => set("referenceNo", e.target.value)} /></label>
      </div>
      <label>Note<textarea rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="1st loan tranche" /></label>
      <label>Proof link (optional)<input value={f.proofUrl} onChange={(e) => set("proofUrl", e.target.value)} placeholder="https://…" /></label>
      {edit && <label>Reason for change<input value={reason} onChange={(e) => setReason(e.target.value)} /></label>}
      {err && <div className="err">{err}</div>}
      <button className="primary" onClick={save}>{edit ? "Save changes" : "Add entry"}</button> <button onClick={onClose}>Cancel</button>
    </div></div>
  );
}
