import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/server-auth";

export async function POST() {
  const res = NextResponse.json({ message: "გამოსვლა წარმატებით დასრულდა" });
  return clearSessionCookie(res);
}
