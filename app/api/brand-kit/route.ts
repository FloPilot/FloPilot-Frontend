import { NextRequest, NextResponse } from "next/server";
import { scrapePublicBrandKit } from "@/lib/brand-kit-fetch";

export async function POST(request: NextRequest) {
  if (!allowedCaller(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let url = "";
  try {
    const body = (await request.json()) as { url?: unknown };
    url = typeof body.url === "string" ? body.url : "";
  } catch {
    return NextResponse.json({ error: "Enter a website address." }, { status: 400 });
  }

  try {
    const brandKit = await scrapePublicBrandKit(url);
    return NextResponse.json({ brandKit });
  } catch (error) {
    const message =
      error instanceof Error && error.name === "TimeoutError"
        ? "The website took too long to respond."
        : error instanceof Error
          ? error.message
          : "Could not read that website.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

function allowedCaller(request: NextRequest): boolean {
  const host = request.headers.get("host") || "";
  const source = request.headers.get("origin") || request.headers.get("referer");
  if (!source) {
    return host.startsWith("localhost") || host.startsWith("127.0.0.1");
  }
  try {
    return new URL(source).host === host;
  } catch {
    return false;
  }
}
