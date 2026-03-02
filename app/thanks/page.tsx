import OpenAI from "openai";
import { createClient } from "@supabase/supabase-js";
import { notFound } from "next/navigation";

function must(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`ENV missing: ${name}`);
  return v;
}

function createSupabaseServiceClient() {
  const url = must("NEXT_PUBLIC_SUPABASE_URL");
  const serviceKey = must("SUPABASE_SERVICE_ROLE_KEY");
  return createClient(url, serviceKey, { auth: { persistSession: false } });
}

function createOpenAI() {
  const apiKey = must("OPENAI_API_KEY");
  return new OpenAI({ apiKey });
}

export default async function ThanksPage({
  searchParams,
}: {
  searchParams: Promise<{ rid?: string }>;
}) {
  const { rid } = await searchParams;

  if (!rid) {
    return (
      <main className="mx-auto max-w-xl p-6 space-y-4">
        <h1 className="text-2xl font-bold">送信ありがとうございました！</h1>
        <p className="text-gray-600">ご回答を受け付けました。</p>
      </main>
    );
  }

  const supabase = createSupabaseServiceClient();

  // ① 回答を取得
  const { data: resp, error: respErr } = await supabase
    .from("survey_responses")
    .select("id, survey_id, metadata_json, generated_review_text, generated_at")
    .eq("id", rid)
    .maybeSingle();

  if (respErr) throw new Error(respErr.message);
  if (!resp) return notFound();

  // ② アンケート情報（タイトル用）
  const { data: survey, error: surveyErr } = await supabase
    .from("surveys")
    .select("id, title")
    .eq("id", resp.survey_id)
    .maybeSingle();

  if (surveyErr) throw new Error(surveyErr.message);

  // ③ 既に生成済みなら再利用（コスト節約）
  let reviewText = resp.generated_review_text ?? null;

  if (!reviewText) {
    const client = createOpenAI();

    const prompt = [
      "あなたは店舗の口コミレビュー作成アシスタントです。",
      "以下のアンケート回答をもとに、Googleレビューに投稿できる自然な日本語の口コミ文を1つ作ってください。",
      "条件：",
      "- 140〜220文字くらい",
      "- 誹謗中傷や断定的な悪評は避け、言い回しを柔らかくする",
      "- 絵文字は0〜2個まで",
      "",
      `【アンケート名】${survey?.title ?? "（不明）"}`,
      "【回答JSON】",
      JSON.stringify(resp.metadata_json ?? {}, null, 2),
    ].join("\n");

    const r = await client.responses.create({
      model: "gpt-5.2",
      input: prompt,
    });

    reviewText = (r.output_text || "").trim();

    // ④ DBに保存（次回以降は生成しない）
    const { error: upErr } = await supabase
      .from("survey_responses")
      .update({
        generated_review_text: reviewText,
        generated_at: new Date().toISOString(),
      })
      .eq("id", rid);

    if (upErr) throw new Error(upErr.message);
  }

  return (
    <main className="mx-auto max-w-xl p-6 space-y-4">
      <h1 className="text-2xl font-bold">送信ありがとうございました！</h1>
      <p className="text-gray-600">
        AIが口コミ文を作成しました。コピペして使えます。
      </p>

      <div className="rounded-md border p-4 whitespace-pre-wrap">
        {reviewText}
      </div>

      <a className="inline-block rounded-md border px-3 py-2 text-sm" href="/">
        トップへ
      </a>
    </main>
  );
}