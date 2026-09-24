import { NextResponse } from "next/server";
import { getUser, getSupabaseServer } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const supabase = getSupabaseServer();
  if (!supabase) return NextResponse.json({ error: "Database not configured." }, { status: 500 });

  const { name } = await req.json().catch(() => ({}));
  const clean = String(name ?? "")
    .trim()
    .slice(0, 120);
  if (!clean) return NextResponse.json({ error: "Name can't be empty." }, { status: 400 });

  const { error } = await supabase.from("profiles").update({ name: clean }).eq("id", user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, name: clean });
}
