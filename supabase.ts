import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";

// Re-export a singleton Supabase client for use in client components
export const supabase = createClientComponentClient();

// Helper to sign out and redirect to login
export async function signOut() {
  await supabase.auth.signOut();
  window.location.href = "/login";
}
