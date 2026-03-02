import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/src/lib/supabase/server";
import { createSurvey } from "./actions";

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();

  // ① ログインしてる？（してなければ /login に戻す）
  const { data: auth } = await supabase.auth.getUser();
  const user = auth.user;
  if (!user) redirect("/login");

  // ② 自分の org_id を memberships から取る
  const { data: membership, error: membershipError } = await supabase
    .from("memberships")
    .select("org_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (membershipError) {
    return (
      <div style={{ padding: 16 }}>
        <h1>Dashboard</h1>
        <p>memberships の取得でエラー</p>
        <pre>{membershipError.message}</pre>
      </div>
    );
  }

  if (!membership?.org_id) {
    return (
      <div style={{ padding: 16 }}>
        <h1>Dashboard</h1>
        <p>org_id が見つかりません（bootstrapが未完了の可能性）</p>
      </div>
    );
  }

  const orgId = membership.org_id;

  // ③ 自分のorgのsurveys一覧を取る（RLSが効いてればこれでOK）
  const { data: surveys, error: surveysError } = await supabase
    .from("surveys")
    .select("id,title,status,created_at")
    .order("created_at", { ascending: false });

  if (surveysError) {
    return (
      <div style={{ padding: 16 }}>
        <h1>Dashboard</h1>
        <p>surveys の取得でエラー</p>
        <pre>{surveysError.message}</pre>
      </div>
    );
  }

  return (
    <div style={{ padding: 16 }}>
      <h1>Dashboard</h1>

      <div style={{ marginTop: 12, padding: 12, border: "1px solid #ddd" }}>
        <div>
          <b>ログインユーザー</b>: {user.email}
        </div>
        <div>
          <b>org_id</b>: {orgId}
        </div>
      </div>

      <form
        action={createSurvey}
        style={{ marginTop: 12, display: "flex", gap: 8 }}
      >
        <input
          name="title"
          placeholder="アンケートタイトル"
          style={{
            padding: 8,
            border: "1px solid #ccc",
            borderRadius: 6,
            width: 280,
          }}
        />
        <button
          type="submit"
          style={{ padding: "8px 12px", border: "1px solid #ccc", borderRadius: 6 }}
        >
          作成
        </button>
      </form>

      <h2 style={{ marginTop: 16 }}>Surveys</h2>

      <ul style={{ display: "grid", gap: 10, paddingLeft: 0 }}>
        {surveys?.map((s: any) => (
          <li key={s.id} style={{ listStyle: "none" }}>
            <Link
              href={`/dashboard/surveys/${s.id}`}
              style={{
                display: "block",
                border: "1px solid #ddd",
                padding: 12,
                borderRadius: 8,
                textDecoration: "none",
                color: "inherit",
                cursor: "pointer",
              }}
            >
              <div style={{ fontWeight: 700 }}>{s.title}</div>
              <div style={{ fontSize: 12, opacity: 0.7 }}>
                {s.status} / {new Date(s.created_at).toLocaleString()}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}