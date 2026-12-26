"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
export default function Login() {
  const r = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [err, setErr] = useState("");
  async function submit() {
    setErr("");
    try {
      const res = await api<{ token: string }>(`/api/auth/${mode}`, { method: "POST", body: JSON.stringify(f) });
      localStorage.setItem("token", res.token); r.push("/");
    } catch (e: any) { setErr(e.message); }
  }
  return (
    <div className="auth">
      <h1>Collections</h1>
      <p style={{ color: "var(--mute)" }}>Keep a running balance with every person you lend to, borrow from or pay.</p>
      {mode === "register" && <label>Name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>}
      <label>Email<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
      <label>Password<input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} onKeyDown={(e) => e.key === "Enter" && submit()} /></label>
      {err && <div className="err">{err}</div>}
      <button className="primary" onClick={submit}>{mode === "login" ? "Sign in" : "Create account"}</button>{" "}
      <button onClick={() => setMode(mode === "login" ? "register" : "login")}>{mode === "login" ? "New here? Create account" : "Have an account? Sign in"}</button>
    </div>
  );
}
