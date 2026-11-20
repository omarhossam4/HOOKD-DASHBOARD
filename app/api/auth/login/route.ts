import { NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_MAX_AGE, createSessionToken, safeEqual } from "@/lib/auth";

export async function POST(req: Request) {
  const expectedUser = process.env.ADMIN_USERNAME;
  const expected = process.env.ADMIN_PASSWORD;
  if (!expectedUser || !expected || !process.env.SESSION_SECRET) {
    return NextResponse.json(
      { error: "Server is not configured: set ADMIN_USERNAME, ADMIN_PASSWORD and SESSION_SECRET in your environment." },
      { status: 500 },
    );
  }
  let username = "";
  let password = "";
  try {
    const body = await req.json();
    username = String(body.username ?? "").trim();
    password = String(body.password ?? "");
  } catch {}
  // Evaluate both so timing doesn't reveal which one was wrong.
  const userOk = safeEqual(username.toLowerCase(), expectedUser.trim().toLowerCase());
  const passOk = safeEqual(password, expected);
  if (!userOk || !passOk) {
    return NextResponse.json({ error: "Wrong username or password." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, await createSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}
