import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function createSupabaseAnonClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(url, anonKey, { auth: { persistSession: false } });
}

export async function GET(
  _req: Request,
  { params }: { params: { publicId: string } }
) {
  const publicId = params.publicId;

  const supabase = createSupabaseAnonClient();

  // ① surveys から public_id で探す（※カラム名は "public_id"）
  const { data: survey, error: surveyError } = await supabase
    .from("surveys")
    .select("id, title, status")
    .eq("public_id", publicId)
    .maybeSingle();

  if (surveyError) {
    return NextResponse.json(
      { ok: false, where: "survey", message: surveyError.message, publicId },
      { status: 500 }
    );
  }

  // 見つからない（= public_id が違う or RLSで見えてない）
  if (!survey) {
    return NextResponse.json(
      { ok: false, where: "survey", message: "not found", publicId },
      { status: 404 }
    );
  }

  // ② published 以外は “存在しない扱い” にする（セキュリティ）
  if (survey.status !== "published") {
    return NextResponse.json(
      { ok: false, where: "survey", message: "not published", publicId },
      { status: 404 }
    );
  }

  // ③ 質問一覧
  const { data: questions, error: qError } = await supabase
    .from("survey_questions")
    .select("id, label, type, required, sort_order")
    .eq("survey_id", survey.id)
    .order("sort_order", { ascending: true });

  if (qError) {
    return NextResponse.json(
      { ok: false, where: "questions", message: qError.message, publicId },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    survey,
    questions: questions ?? [],
  });
}