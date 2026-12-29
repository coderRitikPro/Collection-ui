"use client";
import { inr, LineItem, lineItemsTotal, UNIT_OPTIONS } from "@/lib/api";

/** Row as typed by the user; numbers stay as text so "0." or "1.5" can be entered freely. */
export type BillRow = { id: string; name: string; qty: string; unit: string; price: string };

export const newBillRow = (): BillRow => ({ id: Math.random().toString(36).slice(2), name: "", qty: "", unit: "pcs", price: "" });

const num = (v: string) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

export function toLineItems(rows: BillRow[]): LineItem[] {
  return rows.map((r) => {
    const quantity = num(r.qty), unitPrice = num(r.price);
    return { id: r.id, name: r.name, quantity, unit: r.unit, unitPrice, total: Math.round(quantity * unitPrice * 100) / 100 };
  });
}

export default function BillEditor({ rows, onChange }: { rows: BillRow[]; onChange: (rows: BillRow[]) => void }) {
  const items = toLineItems(rows);
  const set = (id: string, patch: Partial<BillRow>) => onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  return (
    <div className="bill">
      <table>
        <thead><tr><th>Item</th><th className="n">Qty</th><th>Unit</th><th className="n">Unit price</th><th className="n">Total</th><th /></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id}>
              <td><input value={r.name} onChange={(e) => set(r.id, { name: e.target.value })} placeholder="Tomato" aria-label="Item name" /></td>
              <td><input type="number" min="0" step="any" value={r.qty} onChange={(e) => set(r.id, { qty: e.target.value })} aria-label="Quantity" /></td>
              <td><select value={r.unit} onChange={(e) => set(r.id, { unit: e.target.value })} aria-label="Unit">{UNIT_OPTIONS.map((u) => <option key={u}>{u}</option>)}</select></td>
              <td><input type="number" min="0" step="0.01" value={r.price} onChange={(e) => set(r.id, { price: e.target.value })} aria-label="Unit price" /></td>
              <td className="n">{inr(items[i].total)}</td>
              <td><button type="button" onClick={() => onChange(rows.filter((x) => x.id !== r.id))} aria-label="Remove item">×</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="bill-foot">
        <button type="button" onClick={() => onChange([...rows, newBillRow()])}>+ Add item</button>
        <span>Total <b className="num">{inr(lineItemsTotal(items))}</b></span>
      </div>
    </div>
  );
}
