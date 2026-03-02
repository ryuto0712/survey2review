"use client";

import { useState, useEffect } from "react";
import { createSupabaseBrowserClient } from "@/src/lib/supabase/client";

export default function Page() {
  const [email, setEmail] = useState("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const supabase = createSupabaseBrowserClient();"use client"

  useEffect(() => {
    const run = async () => {
      const { data } = await supabase.auth.getSession();
      const session = data.session;
  
      if (!session) return;
  
      // org作成/取得 API を叩く
      const res = await fetch("/api/bootstrap", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });
  
      const json = await res.json();
      console.log("bootstrap result:", json);
    };
  
    run();
  }, []);

  const signIn = async () => {
    setMessage("");
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: "http://localhost:3000",
      },
    });

    if (error) {
      setMessage(error.message);
    } else {
      setMessage("Magic Linkを送信しました。メールを確認してください。");
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUserEmail(null);
    setMessage("ログアウトしました。");
  };

  return (
    <main className="min-h-screen p-8">
      <h1 className="text-2xl font-bold">Survey2Review</h1>

      {userEmail ? (
        <div className="mt-6 space-y-4">
          <p>ログイン中: {userEmail}</p>
          <button
            onClick={signOut}
            className="bg-black text-white px-4 py-2 rounded"
          >
            ログアウト
          </button>
          {message && <p>{message}</p>}
        </div>
      ) : (
        <div className="mt-6 space-y-4 max-w-md">
          <input
            type="email"
            placeholder="メールアドレス"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="border px-3 py-2 w-full rounded"
          />
          <button
            onClick={signIn}
            className="bg-black text-white px-4 py-2 rounded"
          >
            Magic Linkでログイン
          </button>
          {message && <p>{message}</p>}
        </div>
      )}
    </main>
  );
}