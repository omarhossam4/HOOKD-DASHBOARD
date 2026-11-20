import "server-only";
import { NextResponse } from "next/server";
import { NotFoundError, SheetsError, ValidationError } from "./errors";

/** Runs a route handler body and maps known errors to clean JSON responses. */
export async function handle(fn: () => Promise<unknown>): Promise<NextResponse> {
  try {
    return NextResponse.json(await fn());
  } catch (e) {
    if (e instanceof ValidationError) return NextResponse.json({ error: e.message }, { status: 400 });
    if (e instanceof NotFoundError) return NextResponse.json({ error: e.message }, { status: 404 });
    if (e instanceof SheetsError) {
      // Sheet problems are reported as 502/500 so the UI can show the fix hint.
      return NextResponse.json({ error: e.message, kind: "sheets" }, { status: e.status === 429 ? 429 : 502 });
    }
    console.error(e);
    return NextResponse.json({ error: "Something went wrong on the server." }, { status: 500 });
  }
}

export async function readJson<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new ValidationError("Request body must be valid JSON.");
  }
}
