"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/src/lib/supabase/server";

export async function createSurvey(formData: FormData) {
  const title = String(formData.get("title") ?? "").trim();
  if (!title) throw new Error("title が空です");

  const supabase = await createSupabaseServerClient();

  // ✅ ログインユーザー取得
  const { data: authData } = await supabase.auth.getUser();
  const user = authData.user;
  if (!user) redirect("/login");

  // ✅ membership取得
  const { data: membership } = await supabase
    .from("memberships")
    .select("org_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!membership?.org_id) {
    throw new Error("membership が見つかりません");
  }

  // ✅ surveys INSERT
  const { data: created, error } = await supabase
    .from("surveys")
    .insert({
      public_id: randomUUID(),
      org_id: membership.org_id,
      title,
      status: "draft",
    })
    .select()
    .single();

  if (error) {
    console.error("createSurvey error:", error.message);
    throw new Error(error.message);
  }

  revalidatePath("/dashboard");
}