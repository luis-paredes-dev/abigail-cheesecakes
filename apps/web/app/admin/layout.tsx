import type { Metadata } from "next";

export const metadata: Metadata = {
  title: {
    template: "%s | Admin | Abigail's Cheesecakes",
    default: "Admin | Abigail's Cheesecakes",
  },
  // Admin pages must never appear in search results.
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="flex flex-1 flex-col bg-background">{children}</div>;
}
