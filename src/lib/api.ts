import { NextResponse } from "next/server";
import type { ZodError } from "zod";

export function apiError(message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    { error: message, ...(details ? { details } : {}) },
    { status },
  );
}

export function validationError(error: ZodError) {
  return apiError(
    "Please check the highlighted fields.",
    400,
    error.flatten().fieldErrors,
  );
}

export async function readJson(request: Request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

