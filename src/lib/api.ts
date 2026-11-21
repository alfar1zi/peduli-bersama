import { NextResponse } from "next/server";
import { AuthError } from "@/lib/auth/guards";

export function handleApiError(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  throw error;
}
