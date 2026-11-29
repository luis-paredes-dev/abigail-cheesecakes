"use server";

import { redirect } from "next/navigation";

import { loginSchema } from "@abigail/validation";

import { createAuthClient } from "@/lib/supabase/server";

export type LoginState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      fieldErrors: { email?: string; password?: string };
      // Only the email is sent back to refill the form — never the password.
      email: string;
    };

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

export async function signIn(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const email = text(formData, "email");

  const parsed = loginSchema.safeParse({ email, password: text(formData, "password") });
  if (!parsed.success) {
    const fieldErrors: { email?: string; password?: string } = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if ((field === "email" || field === "password") && !fieldErrors[field]) {
        fieldErrors[field] = issue.message;
      }
    }
    return { status: "error", message: "Please check the highlighted fields.", fieldErrors, email };
  }

  const supabase = await createAuthClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);

  if (error) {
    // One message for a wrong email or a wrong password, so the form
    // doesn't reveal which admin emails exist.
    return {
      status: "error",
      message:
        error.status === 429
          ? "Too many attempts. Please wait a few minutes and try again."
          : "Email or password is incorrect.",
      fieldErrors: {},
      email,
    };
  }

  if (data.user.app_metadata.role !== "admin") {
    await supabase.auth.signOut();
    return {
      status: "error",
      message: "This account doesn't have access to the admin area.",
      fieldErrors: {},
      email,
    };
  }

  // redirect() works by throwing, so it must stay outside any try/catch.
  redirect("/admin");
}
