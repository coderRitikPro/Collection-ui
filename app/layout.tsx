import "./globals.css";
import type { ReactNode } from "react";
export const metadata = { title: "Collections — who owes whom", description: "Two-party balanced ledgers" };
export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
