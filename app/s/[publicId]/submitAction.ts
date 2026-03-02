"use server";

import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";

function createSupabaseServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(url, serviceKey, {
    auth: { persistSession: false },
  });
}

export async function submitPublicSurveyResponse(formData: FormData) {
  const surveyId = String(formData.get("survey_id") ?? "");
  const publicId = String(formData.get("public_id") ?? "");

  if (!surveyId) throw new Error("survey_id missing");

  const answers: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("q_")) continue;
    answers[key.replace("q_", "")] = String(value ?? "");
  }

  const supabase = createSupabaseServiceClient();

  const { data: survey } = await supabase
    .from("surveys")
    .select("org_id, status")
    .eq("id", surveyId)
    .single();

  if (!survey || survey.status !== "published") {
    redirect(`/s/${publicId}?error=not_published`);
  }

  const { data: inserted, error } = await supabase
    .from("survey_responses")
    .insert({
      survey_id: surveyId,
      org_id: survey.org_id,
      metadata_json: answers,
    })
    .select("id")
    .single();

  if (error) {
    throw new Error(error.message);
  }

  redirect(`/thanks?rid=${inserted.id}`);
}