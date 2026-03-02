import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/src/lib/supabase/server";



export async function POST(req: Request) {
  // 1) Authorizationヘッダー取得
  const authHeader = req.headers.get("authorization");
  const token =
    authHeader && authHeader.startsWith("Bearer ")
      ? authHeader.slice("Bearer ".length)
      : null;

  if (!token) {
    return NextResponse.json({ error: "Missing token" }, { status: 401 });
  }

  // 2) トークン検証（anonクライアント）
  const supabaseAnon = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const { data: userData, error: userErr } =
    await supabaseAnon.auth.getUser(token);

  if (userErr || !userData.user) {
    return NextResponse.json({ error: "Invalid token" }, { status: 401 });
  }

  const user = userData.user;

  // 3) サーバークライアントは1回だけ作る
  const supabase = await createSupabaseServerClient();

  // 既存membership確認
  const { data: existing, error: existingErr } = await supabase
    .from("memberships")
    .select("org_id, role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (existingErr) {
    return NextResponse.json({ error: existingErr.message }, { status: 500 });
  }

  if (existing) {
    return NextResponse.json({
      org_id: existing.org_id,
      role: existing.role,
      created: false,
    });
  }

  // 4) org作成
  const orgName =
    user.user_metadata?.org_name ||
    user.email?.split("@")[0] ||
    "My Organization";

  const { data: org, error: orgErr } = await supabase
    .from("organizations")
    .insert({ name: orgName })
    .select("id")
    .single();

  if (orgErr) {
    return NextResponse.json({ error: orgErr.message }, { status: 500 });
  }

  // 5) membership作成
  const { error: memErr } = await supabase
    .from("memberships")
    .insert({
      org_id: org.id,
      user_id: user.id,
      role: "owner",
    });

  if (memErr) {
    return NextResponse.json({ error: memErr.message }, { status: 500 });
  }

  return NextResponse.json({
    org_id: org.id,
    role: "owner",
    created: true,
  });
}