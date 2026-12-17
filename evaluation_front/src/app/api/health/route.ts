import { NextResponse } from "next/server";

export async function GET() {
  const backendUrl = (process.env.BACKEND_INTERNAL_URL || "http://localhost:8000/api/v1").replace(/\/api\/v1\/?$/, "");
  const response = await fetch(`${backendUrl}/api/health/`, { cache: "no-store" });
  const body = await response.text();
  return new NextResponse(body, {
    status: response.status,
    headers: { "Content-Type": response.headers.get("content-type") || "application/json" },
  });
}
