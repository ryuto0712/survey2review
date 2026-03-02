import { notFound } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { submitPublicSurveyResponse } from "./submitAction";

function must(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`ENV missing: ${name}`);
  return v;
}

function createSupabaseAnonClient() {
  const url = must("NEXT_PUBLIC_SUPABASE_URL");
  const anonKey = must("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  return createClient(url, anonKey, { auth: { persistSession: false } });
}

export default async function PublicSurveyPage({
  params,
  searchParams,
}: {
  params: Promise<{ publicId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { publicId } = await params;
  const { error } = await searchParams;

  const supabase = createSupabaseAnonClient();

  const { data: survey, error: surveyError } = await supabase
    .from("surveys")
    .select("id, title, status, public_id")
    .eq("public_id", publicId)
    .maybeSingle();

  if (surveyError) throw new Error(surveyError.message);
  if (!survey) return notFound();
  if (survey.status !== "published") return notFound();

  const { data: questions, error: qError } = await supabase
    .from("survey_questions")
    .select("id, label, type, required, sort_order")
    .eq("survey_id", survey.id)
    .order("sort_order", { ascending: true });

  if (qError) throw new Error(qError.message);

  return (
    <main className="mx-auto max-w-xl p-6 space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">{survey.title}</h1>
        <p className="text-sm text-gray-600">
          回答後にレビュー文を作る流れに進みます。
        </p>

        {error === "not_published" ? (
          <div className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-700">
            このアンケートは見つからないか、公開されていません。
          </div>
        ) : null}
      </header>

      <form action={submitPublicSurveyResponse} className="space-y-5">
        <input type="hidden" name="survey_id" value={survey.id} />
        <input type="hidden" name="public_id" value={publicId} />

        {(questions ?? []).map((q) => (
          <div key={q.id} className="space-y-2">
            <label className="block text-sm font-medium">
              {q.label}{" "}
              {q.required ? <span className="text-red-500">*</span> : null}
            </label>

            <input
              name={`q_${q.id}`}
              required={q.required}
              className="w-full rounded-md border px-3 py-2"
              placeholder="ここに回答を入力"
            />
          </div>
        ))}

<button
  type="submit"
  className="w-full rounded-md bg-black text-white py-2 font-medium"
>
  送信
</button>
      </form>
    </main>
  );
}