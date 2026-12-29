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
          return (
            <Link key={c.id} href={`/collections/${c.id}`} className={`card ${b.tone}`}>
              <div className="row"><div><b>{c.title}</b><br /><small>{c.counterparty.name} · {c.counterparty.category.toLowerCase()}</small></div>
                <div className={b.tone} style={{ textAlign: "right" }}><b className="num">{b.tone === "even" ? "Settled ₹0" : inr(Math.abs(Number(c.currentBalance)))}</b><br /><small>{b.tone === "even" ? "" : b.short}</small></div></div>
              <small>I paid {inr(c.totalPaid)} · {c.counterparty.name} paid {inr(c.totalReceived)}</small>
            </Link>
          );
        })}
        {list && list.content.length === 0 && <div className="empty">No collections here yet. Create one to start tracking a balance.</div>}
      </div>
      {list && list.totalElements > 0 && <Pager page={list.number} totalPages={list.totalPages} total={list.totalElements} size={size} noun="collections" onPage={setPage} onSize={(n) => { setSize(n); setPage(0); }} />}
      {/* After creating, open the collection so the first entry (I paid / <Name> paid) can be added right away */}
      {open && <NewCollection onClose={() => setOpen(false)} onDone={(cid) => { setOpen(false); r.push(`/collections/${cid}`); }} />}
    </div>
  );
}

function NewCollection({ onClose, onDone }: { onClose: () => void; onDone: (id: number) => void }) {
  // Only who the collection is with. No target or opening amount: the balance comes from "I paid" / "<Name> paid" entries.
  const [f, setF] = useState({ counterpartyName: "", phone: "", category: "FRIEND", title: "" });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => { setF({ ...f, [k]: v }); setErr(""); };
  async function save() {
    if (!f.counterpartyName.trim()) { setErr("Enter the person's name."); return; }
    setBusy(true);
    try {
      const created = await api<Col>("/api/collections", { method: "POST", body: JSON.stringify({
        counterpartyName: f.counterpartyName.trim(), phone: f.phone.trim() || null, category: f.category, title: f.title.trim() || null,
      }) });
      onDone(created.id);
    } catch (e: any) { setErr(e.message); setBusy(false); }
  }
  return (
    <div className="modal-bg" onClick={onClose}><div className="modal" onClick={(e) => e.stopPropagation()}>
      <h2>New collection</h2>
      <div className="two">
        <label>Person&apos;s name<input autoFocus value={f.counterpartyName} onChange={(e) => set("counterpartyName", e.target.value)} placeholder="Ramesh" /></label>
        <label>Phone (optional)<input value={f.phone} onChange={(e) => set("phone", e.target.value)} /></label>
      </div>
      <label>Category<select value={f.category} onChange={(e) => set("category", e.target.value)}>
        {[["FRIEND", "Friend"], ["FAMILY", "Family"], ["DEALER", "Dealer"], ["VENDOR", "Vendor / shop"], ["OTHER", "Other"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select></label>
      <label>Collection name (optional)<input value={f.title} onChange={(e) => set("title", e.target.value)} placeholder={f.counterpartyName.trim() || "Defaults to the person's name"} /></label>
      <p style={{ color: "var(--mute)", margin: "4px 0 10px", fontSize: 13 }}>Starts at ₹0. Add “I paid” or “{f.counterpartyName.trim() || "They"} paid” entries and the app works out who owes whom.</p>
      {err && <div className="err">{err}</div>}
      <button className="primary" onClick={save} disabled={busy}>{busy ? "Creating…" : "Create collection"}</button> <button onClick={onClose}>Cancel</button>
    </div></div>
  );
}
