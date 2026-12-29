"use client";
import { useState } from "react";
import { inr, PAY_MODES } from "@/lib/api";

/**
 * "Pay now" step: choose how the money is being paid, then confirm.
 * This is a mode selector, not a live gateway. The entry is recorded only after Confirm.
 */
export default function PaymentStep({ total, phone, onBack, onConfirm }: {
  total: number;
  phone?: string;
  onBack: () => void;
  onConfirm: (mode: string, extraNotes: string) => Promise<void>;
}) {
  const [mode, setMode] = useState("");
  const [upiId, setUpiId] = useState("");
  const [bank, setBank] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const m = PAY_MODES.find((x) => x.value === mode);

  async function confirm() {
    if (!mode) { setErr("Please select a payment method."); return; }
    setErr(""); setBusy(true);
    try {
      const extra = m?.upi && upiId.trim() ? `UPI ID: ${upiId.trim()}` : m?.bank && bank.trim() ? bank.trim() : "";
      await onConfirm(mode, extra);
    } catch (e: any) {
      setErr(e.message);
      setBusy(false);
    }
  }

  return (
    <>
      <h2>Select payment method</h2>
      <p style={{ margin: "0 0 10px", color: "var(--mute)" }}>Total: <b className="num" style={{ color: "var(--ink)" }}>{inr(total)}</b></p>
      <div className="paymodes">
        {PAY_MODES.map((x) => (
          <button type="button" key={x.value} className={mode === x.value ? "on" : ""} onClick={() => setMode(x.value)}>
            <span>{x.icon}</span>{x.label}
          </button>
        ))}
      </div>
      {m?.upi && (
        <label>UPI ID / VPA
          <div style={{ display: "flex", gap: 6, marginTop: 3 }}>
            <input value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder={phone ? `${phone}@upi` : "name@upi"} style={{ marginTop: 0 }} />
            <button type="button" disabled={!upiId.trim()} onClick={() => navigator.clipboard.writeText(upiId.trim())}>Copy</button>
          </div>
        </label>
      )}
      {m?.bank && (
        <label>Account details (IFSC · Account no.)
          <input value={bank} onChange={(e) => setBank(e.target.value)} placeholder="HDFC0001234 · 12345678901" />
        </label>
      )}
      {err && <div className="err">{err}</div>}
      <button className="primary" onClick={confirm} disabled={busy}>{busy ? "Recording…" : `Confirm payment · ${inr(total)}`}</button>{" "}
      <button onClick={onBack} disabled={busy}>Back</button>
    </>
  );
}
