import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LoginForm } from "@/components/admin/login-form";
import { createAuthClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Log in",
};

export default async function AdminLoginPage() {
  // Already logged in as an admin? Skip the form.
  const supabase = await createAuthClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims.app_metadata?.role === "admin") {
    redirect("/admin");
  }

  return (
    <main id="main" className="mx-auto w-full max-w-sm flex-1 px-4 py-16">
      <h1 className="text-2xl font-semibold">Admin login</h1>
      <p className="mt-2 text-muted-foreground">Abigail&apos;s Cheesecakes</p>
      <LoginForm />
    </main>
  );
}
