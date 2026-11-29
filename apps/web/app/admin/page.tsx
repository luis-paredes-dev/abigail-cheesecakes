import { signOut } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/supabase/require-admin";

// Placeholder until the dashboard is built later in Block 3.
// No title here: a page in the same folder as the layout doesn't get the layout's
// title template, so it uses the layout's default ("Admin | Abigail's Cheesecakes").
export default async function AdminHomePage() {
  const { email } = await requireAdmin();

  return (
    <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-10">
      <h1 className="text-2xl font-semibold">Admin</h1>
      <p className="mt-2 text-muted-foreground">
        Signed in as <strong className="text-foreground">{email}</strong>.
      </p>
      <form action={signOut} className="mt-6">
        <Button type="submit" variant="outline">
          Sign out
        </Button>
      </form>
    </main>
  );
}
