import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import bcrypt from "bcryptjs";
import { setSessionCookie, UserRole } from "@/lib/server-auth";

export async function POST(req: NextRequest) {
  const { username, password } = await req.json();
  const db = await getDb();
  const user = await db.collection("users").findOne({ user_ID: username });

  if (user && await bcrypt.compare(password, user.password)) {
    const res = NextResponse.json({ message: "ავტორიზაცია წარმატებით დასრულდა" });
    return setSessionCookie(res, {
      role: (user.role || "student") as UserRole,
      userId: String(user.user_ID || username),
      mongoId: user._id.toString(),
    });
  }

  return NextResponse.json({ message: "მომხმარებლის სახელი ან პაროლი არასწორია" }, { status: 401 });
}
