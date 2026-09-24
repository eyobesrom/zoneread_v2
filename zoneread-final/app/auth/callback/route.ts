import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export const runtime = "nodejs";

/* Where the email-confirmation link lands. Exchanges the code for a session,
 then applies any promo captured at signup (we couldn't write it earlier,
 there was no session yet). */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next") || "/account";
  // Same-origin path only, never let ?next= become an open redirect off-site.
  const next = /^\/[^/]/.test(rawNext) ? rawNext : "/account";

  if (!code) return NextResponse.redirect(`${origin}/login?error=missing_code`);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.redirect(`${origin}/login`);

  const cookieStore = await cookies();
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(list: { name: string; value: string; options?: any }[]) {
        list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
      },
    },
  });

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(`${origin}/login?error=link_expired`);

  const promo = (data.user?.user_metadata as any)?.promo_code;
  if (promo && data.user) {
    await supabase.from("profiles").update({ promo_code: promo }).eq("id", data.user.id);
  }

  return NextResponse.redirect(`${origin}${next}`);
}
