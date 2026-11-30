import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AuthError, requireRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { passwordChangeSchema } from "@/lib/validation";
import { isAccountChangeRateLimited } from "@/lib/accountRateLimit";

/**
 * A traveler changes their own password. Same rules as the admin's account page:
 * only the signed-in account, the current password is checked first (by signing
 * in with it, which also proves it is the one Supabase holds), attempts are
 * limited per account, and the change is made as the session itself.
 */
export async function PUT(req: NextRequest) {
  let user;
  try {
    user = await requireRole("TRAVELER");
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: 401 });
    throw err;
  }
  if (isAccountChangeRateLimited(user.id)) {
    return NextResponse.json({ error: "Too many attempts. Wait a minute and try again." }, { status: 429 });
  }
  const parsed = passwordChangeSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  if (!user.authId) return NextResponse.json({ error: "This account is not linked to Supabase Auth yet." }, { status: 409 });

  const supabase = await createSupabaseServerClient();
  const { error: wrong } = await supabase.auth.signInWithPassword({ email: user.email, password: parsed.data.currentPassword });
  if (wrong) return NextResponse.json({ error: "That is not the current password." }, { status: 403 });

  const { error } = await supabase.auth.updateUser({ password: parsed.data.newPassword });
  if (error) return NextResponse.json({ error: "We couldn't change the password. Nothing was changed." }, { status: 502 });

  await prisma.user.update({ where: { id: user.id }, data: { passwordChangedAt: new Date() } });
  return NextResponse.json({ changed: true });
}
