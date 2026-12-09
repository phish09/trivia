import { NextResponse } from "next/server";

/** Load-test routes stay available in `next dev` and 404 in production. */
export function productionNotFound(): NextResponse | null {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return null;
}
