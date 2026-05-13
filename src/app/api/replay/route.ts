import { createClient } from "@supabase/supabase-js";
import { nanoid } from "nanoid";
import { NextRequest, NextResponse } from "next/server";

const MAX_PAYLOAD = 12_000;

function serverSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) return null;
  return createClient(url, key);
}

/** POST: сохранить токен реплея (g…/u…), вернуть короткий id для `/r/[id]`. */
export async function POST(req: NextRequest) {
  const sb = serverSupabase();
  if (!sb) {
    return NextResponse.json(
      { error: "service_role_not_configured" },
      { status: 501 },
    );
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const token =
    typeof body === "object" &&
    body !== null &&
    "token" in body &&
    typeof (body as { token: unknown }).token === "string"
      ? (body as { token: string }).token.trim()
      : "";
  if (!token || token.length > MAX_PAYLOAD) {
    return NextResponse.json({ error: "invalid_token" }, { status: 400 });
  }

  const id = nanoid(10);
  const { error } = await sb.from("replay_short_links").insert({
    id,
    payload: token,
  });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ id });
}

/** GET: ?id=… — получить токен для импорта на главной. */
export async function GET(req: NextRequest) {
  const sb = serverSupabase();
  if (!sb) {
    return NextResponse.json(
      { error: "service_role_not_configured" },
      { status: 501 },
    );
  }
  const id = req.nextUrl.searchParams.get("id")?.trim() ?? "";
  if (!id || id.length > 32 || !/^[A-Za-z0-9_-]+$/.test(id)) {
    return NextResponse.json({ error: "invalid_id" }, { status: 400 });
  }

  const { data, error } = await sb
    .from("replay_short_links")
    .select("payload")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data?.payload || typeof data.payload !== "string") {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }
  return NextResponse.json({ token: data.payload });
}
