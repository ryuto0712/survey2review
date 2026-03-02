"use client";

import { useState } from "react";
import { createSupabaseBrowserClient } from "@/src/lib/supabase/client";

export default function LoginPage() {
  const supabase = createSupabaseBrowserClient();
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const sendMagicLink = async () => {
    setLoading(true);
    setMsg(null);

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL ?? window.location.origin;

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${appUrl}/auth/callback?next=/dashboard`,
      },
    });

    if (error) {
      setMsg(error.message);
    } else {
      setMsg("メールを送信しました！メール内のリンクを開いてください。");
    }

    setLoading(false);
  };

  return (
    <div style={{ padding: 16 }}>
      <h1>Login</h1>

      <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="email"
          style={{
            padding: 8,
            border: "1px solid #ccc",
            borderRadius: 6,
            width: 260,
          }}
        />
        <button
          onClick={sendMagicLink}
          disabled={loading || !email}
          style={{
            padding: "8px 12px",
            border: "1px solid #ccc",
            borderRadius: 6,
          }}
        >
          {loading ? "送信中..." : "Magic Link送信"}
        </button>
      </div>

      {msg && <p style={{ marginTop: 12 }}>{msg}</p>}
    </div>
  );
}