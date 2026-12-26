"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, inr, balanceInfo, Col, Paged } from "@/lib/api";
import Pager from "@/components/Pager";

type Dash = { youWillGet: number; youNeedToPay: number; activeCount: number };
const TABS = [
  { k: "all", label: "All", q: "&status=ACTIVE" }, { k: "dealer", label: "Dealers", q: "&category=DEALER" },
  { k: "friend", label: "Friends", q: "&category=FRIEND" }, { k: "settled", label: "Settled", q: "&status=SETTLED" },
];

export default function Dashboard() {
  const r = useRouter();
  const [dash, setDash] = useState<Dash | null>(null);
  const [list, setList] = useState<Paged<Col> | null>(null);
  const [tab, setTab] = useState("all"); const [q, setQ] = useState("");
  const [page, setPage] = useState(0); const [size, setSize] = useState(10);
  const [open, setOpen] = useState(false); const [err, setErr] = useState("");

  const load = useCallback(async () => {
    if (!localStorage.getItem("token")) { r.push("/login"); return; }
    try {
      const t = TABS.find((x) => x.k === tab)!;
      const [d, l] = await Promise.all([
        api<Dash>("/api/dashboard"),
        api<Paged<Col>>(`/api/collections?page=${page}&size=${size}&q=${encodeURIComponent(q)}${t.q}`),
      ]);
      setDash(d); setList(l);
    } catch (e: any) { setErr(e.message); }
  }, [tab, q, page, size, r]);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);

  return (
    <div className="wrap">
      <header className="top">
        <h1>Collections</h1>
        <div><button className="primary" onClick={() => setOpen(true)}>New collection</button>{" "}
          <button onClick={() => { localStorage.removeItem("token"); r.push("/login"); }}>Sign out</button></div>
      </header>
      <div className="kpis">
        <div className="kpi"><span>You will get</span><b className="get">{inr(dash?.youWillGet ?? 0)}</b></div>
        <div className="kpi"><span>You need to pay</span><b className="pay">{inr(dash?.youNeedToPay ?? 0)}</b></div>
        <div className="kpi"><span>Active collections</span><b>{dash?.activeCount ?? 0}</b></div>
      </div>
      <div className="tabs">
        {TABS.map((t) => <button key={t.k} className={tab === t.k ? "on" : ""} onClick={() => { setTab(t.k); setPage(0); }}>{t.label}</button>)}
        <input placeholder="Search by person or title" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
      </div>
      {err && <div className="err">{err}</div>}
      <div className="cards">
        {list?.content.map((c) => {
          const b = balanceInfo(c.currentBalance, c.counterparty.name);
          const pct = c.targetAmount ? Math.max(0, Math.min(100, ((Number(c.targetAmount) - Math.abs(Number(c.currentBalance))) / Number(c.targetAmount)) * 100)) : null;
          return (
            <Link key={c.id} href={`/collections/${c.id}`} className={`card ${b.tone}`}>
              <div className="row"><div><b>{c.title}</b><br /><small>{c.counterparty.name} · {c.counterparty.category.toLowerCase()}</small></div>
                <div className={b.tone} style={{ textAlign: "right" }}><b className="num">{b.tone === "even" ? "Settled ₹0" : inr(Math.abs(Number(c.currentBalance)))}</b><br /><small>{b.tone === "get" ? "You will get" : b.tone === "pay" ? "You need to pay" : ""}</small></div></div>
              {pct !== null && <><div className="bar"><i style={{ width: `${pct}%` }} /></div>
                <small>{inr(Number(c.targetAmount) - Math.abs(Number(c.currentBalance)))} of {inr(c.targetAmount!)} paid — {Math.round(pct)}%</small></>}
            </Link>
          );
        })}
        {list && list.content.length === 0 && <div className="empty">No collections here yet. Create one to start tracking a balance.</div>}
      </div>
      {list && list.totalElements > 0 && <Pager page={list.number} totalPages={list.totalPages} total={list.totalElements} size={size} noun="collections" onPage={setPage} onSize={(n) => { setSize(n); setPage(0); }} />}
      {open && <NewCollection onClose={() => setOpen(false)} onDone={() => { setOpen(false); load(); }} />}
    </div>
  );
}

function NewCollection({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ title: "", counterpartyName: "", phone: "", category: "DEALER", type: "FIXED_TARGET", amount: "", direction: "I_OWE" });
  const [err, setErr] = useState("");
  const set = (k: string, v: string) => setF({ ...f, [k]: v });
  async function save() {
    try {
      await api("/api/collections", { method: "POST", body: JSON.stringify({ ...f, amount: f.amount === "" ? null : Number(f.amount) }) });
      onDone();
    } catch (e: any) { setErr(e.message); }
  }
  return (
    <div className="modal-bg" onClick={onClose}><div className="modal" onClick={(e) => e.stopPropagation()}>
      <h2>New collection</h2>
      <label>Collection name<input value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="Plot 14 — Dealer Ramesh" /></label>
      <div className="two">
        <label>Person<input value={f.counterpartyName} onChange={(e) => set("counterpartyName", e.target.value)} /></label>
        <label>Phone<input value={f.phone} onChange={(e) => set("phone", e.target.value)} /></label>
      </div>
      <div className="two">
        <label>Category<select value={f.category} onChange={(e) => set("category", e.target.value)}>{["DEALER", "FRIEND", "FAMILY", "VENDOR", "OTHER"].map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Type<select value={f.type} onChange={(e) => set("type", e.target.value)}><option value="FIXED_TARGET">Fixed-target deal</option><option value="OPEN_LEDGER">Open running ledger</option></select></label>
      </div>
      <div className="two">
        <label>{f.type === "FIXED_TARGET" ? "Target amount (₹)" : "Opening amount (₹, optional)"}<input type="number" min="0" value={f.amount} onChange={(e) => set("amount", e.target.value)} /></label>
        <label>Opening direction<select value={f.direction} onChange={(e) => set("direction", e.target.value)}><option value="I_OWE">I owe them</option><option value="THEY_OWE">They owe me</option></select></label>
      </div>
      {err && <div className="err">{err}</div>}
      <button className="primary" onClick={save}>Create collection</button> <button onClick={onClose}>Cancel</button>
    </div></div>
  );
}
