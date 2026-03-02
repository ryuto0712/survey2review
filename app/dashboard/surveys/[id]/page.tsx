import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/src/lib/supabase/server";
import { addQuestion, toggleSurveyStatus } from "./actions";

export default async function SurveyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // ✅ params は Promise なので、先に await で取り出す
  const { id: surveyId } = await params;

  if (!surveyId) {
    return <div style={{ padding: 16 }}>Error: params.id が空です</div>;
  }

  const supabase = await createSupabaseServerClient();

  // ✅ ログインチェック
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  // ✅ survey取得
  const { data: survey, error: sErr } = await supabase
    .from("surveys")
    .select("id, title, status, public_id")
    .eq("id", surveyId)
    .maybeSingle();

  if (sErr) {
    return (
      <div style={{ padding: 16 }}>
        <div>survey error:</div>
        <pre>{sErr.message}</pre>
        <div>surveyId: {surveyId}</div>
      </div>
    );
  }

  if (!survey) {
    return (
      <div style={{ padding: 16 }}>
        <div>survey not found</div>
        <div>surveyId: {surveyId}</div>
      </div>
    );
  }

  // ✅ questions取得
  const { data: questions, error: qErr } = await supabase
    .from("survey_questions")
    .select("id, label, type, required, sort_order")
    .eq("survey_id", surveyId)
    .order("sort_order", { ascending: true });

  if (qErr) {
    return (
      <div style={{ padding: 16 }}>
        <div>questions error:</div>
        <pre>{qErr.message}</pre>
      </div>
    );
  }

  return (
    <div style={{ padding: 24 }}>
      <h1 style={{ fontSize: 24, fontWeight: 700 }}>{survey.title}</h1>
      <p>
        status: {survey.status} / public_id: {survey.public_id}
      </p>

      <hr style={{ margin: "16px 0" }} />

      <h2 style={{ fontSize: 18, fontWeight: 700 }}>質問を追加</h2>

      <form action={addQuestion} style={{ display: "grid", gap: 8, maxWidth: 420 }}>
        <input type="hidden" name="survey_id" value={surveyId} />

        <label>
          質問文
          <input
            name="label"
            placeholder="例：ラーメンの味はどうでしたか？"
            style={{ width: "100%", border: "1px solid #ccc", padding: 8 }}
          />
        </label>

        <label>
          タイプ
          <select name="type" style={{ width: "100%", border: "1px solid #ccc", padding: 8 }}>
            <option value="text">text（自由入力）</option>
            <option value="rating">rating（星など）</option>
            <option value="select">select（選択式）</option>
          </select>
        </label>

        <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input type="checkbox" name="required" />
          必須
        </label>

        <button style={{ padding: 10, border: "1px solid #333" }}>
          追加
        </button>
      </form>

      <hr style={{ margin: "16px 0" }} />

      <h2 style={{ fontSize: 18, fontWeight: 700 }}>
        質問一覧（{questions?.length ?? 0}）
      </h2>

      <ul style={{ display: "grid", gap: 8 }}>
        {questions?.map((q) => (
          <li key={q.id} style={{ border: "1px solid #ddd", padding: 12 }}>
            <div>
              <b>{q.sort_order}.</b> {q.label}
            </div>
            <div style={{ fontSize: 12, opacity: 0.7 }}>
              type: {q.type} / required: {String(q.required)}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}