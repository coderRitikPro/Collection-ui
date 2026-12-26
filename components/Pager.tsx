"use client";
export default function Pager(p: { page: number; totalPages: number; total: number; size: number; noun: string; onPage: (n: number) => void; onSize: (n: number) => void }) {
  const { page, totalPages, total, size } = p;
  const from = total === 0 ? 0 : page * size + 1, to = Math.min(total, (page + 1) * size);
  const start = Math.max(0, Math.min(page - 2, totalPages - 5)), nums: number[] = [];
  for (let i = start; i < Math.min(totalPages, start + 5); i++) nums.push(i);
  return (
    <div className="pager">
      <span>Showing {from}–{to} of {total} {p.noun}</span>
      <div className="pager-ctl">
        <select aria-label="Rows per page" value={size} onChange={(e) => p.onSize(Number(e.target.value))}>
          {[10, 25, 50].map((n) => <option key={n} value={n}>{n} per page</option>)}
        </select>
        <button disabled={page === 0} onClick={() => p.onPage(0)}>First</button>
        <button disabled={page === 0} onClick={() => p.onPage(page - 1)}>Previous</button>
        {nums.map((n) => <button key={n} className={n === page ? "on" : ""} onClick={() => p.onPage(n)}>{n + 1}</button>)}
        <button disabled={page >= totalPages - 1} onClick={() => p.onPage(page + 1)}>Next</button>
        <button disabled={page >= totalPages - 1} onClick={() => p.onPage(totalPages - 1)}>Last</button>
      </div>
    </div>
  );
}
