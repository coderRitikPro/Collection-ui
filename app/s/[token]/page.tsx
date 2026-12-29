"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { publicApi, inr, balanceInfo, Txn, TxnPage } from "@/lib/api";
import Pager from "@/components/Pager";

const MODES = ["Bank Transfer (NEFT/RTGS/IMPS)", "UPI", "Cheque", "Cash", "Loan Disbursement", "Other"];

export default function SharedLedger() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<TxnPage | null>(null);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [f, setF] = useState({ direction: "", mode: "", from: "", to: "", q: "" });
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const p = new URLSearchParams({ page: String(page), size: String(size) });
    Object.entries(f).forEach(([k, v]) => v && p.set(k, v));
    try {
      setData(await publicApi<TxnPage>(`/api/share/${token}/transactions?${p}`));
      setErr("");
    } catch (e: any) {
      setErr(e.message);
    }
  }, [token, page, size, f]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const setFilter = (k: string, v: string) => { setF({ ...f, [k]: v }); setPage(0); };
  const filtered = Object.values(f).some(Boolean);
  const c = data?.collection;
  const b = c ? balanceInfo(c.currentBalance, c.counterparty.name) : null;
  // This page is read by the counterparty too, so avoid "I/you" and name the person instead.
  const who = c?.counterparty.name ?? "Counterparty";
  const netLabel = (tone: string) => (tone === "get" ? `${who} owes` : tone === "pay" ? `Owed to ${who}` : "Settled");

  if (err) {
    return (
      <div className="wrap" style={{ textAlign: "center", paddingTop: "4rem" }}>
        <h2>Link not found</h2>
        <p style={{ color: "var(--mute)" }}>This share link may have been revoked or never existed.</p>
      </div>
    );
  }

  return (
    <div className="wrap">
      <header className="top">
        <div>
          <h1>{c?.title ?? "Loading…"}</h1>
          {c && (
            <small style={{ color: "var(--mute)" }}>
              {c.counterparty.name}
              {c.counterparty.phone ? ` · ${c.counterparty.phone}` : ""}
              {" · "}
              {c.status.toLowerCase()}
              {" · "}
              <em>Shared view — read only</em>
            </small>
          )}
        </div>
      </header>

      {c && b && (
        <div className="sum">
          <div><span>Paid to {who}</span><b className="pay">{inr(c.totalPaid)}</b></div>
          <div><span>{who} paid</span><b className="get">{inr(c.totalReceived)}</b></div>
          <div className={`net ${b.tone}`}>
            <span>{netLabel(b.tone)}</span>
            <b className={b.tone}>{inr(Math.abs(Number(c.currentBalance)))}</b>
          </div>
        </div>
      )}
      {c?.agreementUrl && (
        <div style={{ margin: "0 0 12px", padding: "10px 14px", background: "var(--card, #f8f8f8)", borderRadius: 8, display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ color: "var(--mute)", fontSize: "0.85rem" }}>📄 Agreement:</span>
          <a href={c.agreementUrl} target="_blank" rel="noreferrer" style={{ wordBreak: "break-all", fontSize: "0.9rem" }}>{c.agreementUrl}</a>
        </div>
      )}

      <div className="filters">
        <select value={f.direction} onChange={(e) => setFilter("direction", e.target.value)} aria-label="Direction">
          <option value="">All entries</option>
          <option value="PAID_BY_ME">Paid to {who}</option>
          <option value="RECEIVED_BY_ME">{who} paid</option>
        </select>
        <select value={f.mode} onChange={(e) => setFilter("mode", e.target.value)} aria-label="Payment mode">
          <option value="">Any mode</option>
          {MODES.map((m) => <option key={m}>{m}</option>)}
        </select>
        <input type="date" value={f.from} onChange={(e) => setFilter("from", e.target.value)} aria-label="From date" />
        <input type="date" value={f.to} onChange={(e) => setFilter("to", e.target.value)} aria-label="To date" />
        <input placeholder="Search notes or reference" value={f.q} onChange={(e) => setFilter("q", e.target.value)} />
      </div>

      {filtered && data && (
        <p style={{ margin: "0 0 8px", color: "var(--mute)" }}>
          Filtered subtotal: paid to {who} {inr(data.filteredPaid)}, {who} paid {inr(data.filteredReceived)}.
          Running balance still reflects the full ledger.
        </p>
      )}

      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Details &amp; mode</th>
              <th className="n">Paid to {who}</th>
              <th className="n">{who} paid</th>
              <th className="n">Running balance</th>
            </tr>
          </thead>
          <tbody>
            {data?.items.map((t: Txn) => {
              const rb = balanceInfo(t.runningBalance, c?.counterparty.name);
              return (
                <tr key={t.id}>
                  <td>
                    {new Date(t.txnDate).toLocaleString("en-IN", {
                      day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
                    })}
                  </td>
                  <td>
                    {t.notes || "—"}
                    <small>
                      {[t.paymentMode, t.referenceNo].filter(Boolean).join(" · ")}
                      {t.proofUrl && <> · <a href={t.proofUrl} target="_blank" rel="noreferrer">proof</a></>}
                    </small>
                  </td>
                  <td className="n out">{t.direction === "PAID_BY_ME" ? inr(t.amount) : ""}</td>
                  <td className="n in">{t.direction === "RECEIVED_BY_ME" ? inr(t.amount) : ""}</td>
                  <td className="n">
                    <b className={rb.tone}>{inr(Math.abs(Number(t.runningBalance)))}</b>
                    <small>{netLabel(rb.tone)}</small>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {data && data.items.length === 0 && (
          <div className="empty">No entries match the current filters.</div>
        )}
      </div>

      {data && data.total > 0 && (
        <Pager
          page={data.page}
          totalPages={data.totalPages}
          total={data.total}
          size={size}
          noun="transactions"
          onPage={setPage}
          onSize={(n) => { setSize(n); setPage(0); }}
        />
      )}
    </div>
  );
}
