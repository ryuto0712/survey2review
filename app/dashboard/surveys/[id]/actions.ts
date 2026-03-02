"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/src/lib/supabase/server";

export async function addQuestion(formData: FormData) {
  const surveyId = String(formData.get("survey_id") ?? "");
  const label = String(formData.get("label") ?? "").trim();
  const type = String(formData.get("type") ?? "text");
  const required = formData.get("required") === "on";

  if (!surveyId) throw new Error("survey_id が空です");
  if (!label) throw new Error("label が空です");

  const supabase = await createSupabaseServerClient();

  // ✅ 0) ログイン確認（RLSは auth.uid() 前提なので必須）
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  // ✅ 0.5) 自分の org_id を memberships から取る（これがRLSの鍵）
  const { data: membership, error: mErr } = await supabase
    .from("memberships")
    .select("org_id")
    .eq("user_id", auth.user.id)
    .maybeSingle();

  if (mErr) throw new Error(mErr.message);
  if (!membership?.org_id) throw new Error("org_id が取れません");

  // ✅ デバッグ：自分はこのorgのメンバー判定になってる？
  const { data: isMember, error: rpcErr } = await supabase.rpc("is_member_of_org", {
    p_org_id: membership.org_id,
  });

  if (rpcErr) throw new Error("rpc is_member_of_org error: " + rpcErr.message);
  if (!isMember) {
    throw new Error(
      `RLS debug: is_member_of_org=false / user=${auth.user.id} / org=${membership.org_id}`
    );
  }

  // ✅ 1) 既存の最大 sort_order を取る（次の番号を作る）
  const { data: last, error: lastErr } = await supabase
    .from("survey_questions")
    .select("sort_order")
    .eq("survey_id", surveyId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (lastErr) throw new Error(lastErr.message);

  const nextSort = (last?.sort_order ?? 0) + 1;

  // ✅ 2) INSERT（org_idも必ず入れる）
  const { error } = await supabase.from("survey_questions").insert({
    survey_id: surveyId,
    org_id: membership.org_id,
    label,
    type,
    required,
    sort_order: nextSort,
  });

  if (error) throw new Error(error.message);

  // ✅ 3) 画面を更新
  revalidatePath(`/dashboard/surveys/${surveyId}`);
}
export async function toggleSurveyStatus(formData: FormData) {
    const surveyId = String(formData.get("survey_id") ?? "");
    const nextStatus = String(formData.get("next_status") ?? "");
  
    if (!surveyId) throw new Error("survey_id が空です");
    if (nextStatus !== "draft" && nextStatus !== "published") {
      throw new Error("next_status が不正です");
    }
  
    const supabase = await createSupabaseServerClient();
  
    // ✅ ログイン確認（RLSの前提）
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) redirect("/login");
  
    // ✅ UPDATE（RLSで自分のorgのsurveyだけ通る想定）
    const { error } = await supabase
      .from("surveys")
      .update({ status: nextStatus })
      .eq("id", surveyId);
  
    if (error) throw new Error(error.message);
  
    // ✅ 詳細ページを更新
    revalidatePath(`/dashboard/surveys/${surveyId}`);
  }