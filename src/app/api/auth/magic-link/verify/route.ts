import { NextRequest, NextResponse } from "next/server";
import { createSession, validateMagicToken } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token");
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  if (!token) {
    return NextResponse.redirect(`${baseUrl}/login?error=invalid_link`);
  }

  const userId = await validateMagicToken(token);

  if (!userId) {
    return NextResponse.redirect(`${baseUrl}/login?error=expired_link`);
  }

  const sessionToken = await createSession(userId);

  // Redirect to a client page that stores the token
  return NextResponse.redirect(
    `${baseUrl}/login?magic_token=${sessionToken}`
  );
}
