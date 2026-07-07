"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClientComponentClient } from "@supabase/auth-helpers-nextjs";

export default function AuthCallbackPage() {
  const router = useRouter();
  const supabase = createClientComponentClient();

  useEffect(() => {
    const handleCallback = async () => {
      const { data: { session } } = await supabase.auth.getSession();

      if (session?.user) {
        // Check if user exists in our users table; if not, create them.
        // The backend handles tenant assignment on first API call.
        // For now just redirect to dashboard.
        router.replace("/dashboard");
      } else {
        router.replace("/login");
      }
    };

    handleCallback();
  }, [router, supabase]);

  return (
    <div className="min-h-screen bg-[#0A0A0B] flex items-center justify-center">
      <div className="text-center space-y-3">
        <div className="w-8 h-8 border-2 border-[#4F6EF7] border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm text-[#8B8B96]">Signing you in...</p>
      </div>
    </div>
  );
}
