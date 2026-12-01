import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

export type UserRole = "student" | "teacher" | "admin" | "superadmin" | "resource_center";

export interface SessionPayload {
  role: UserRole;
  userId: string;
  mongoId?: string;
  exp: number;
}

export const SESSION_COOKIE_NAME = "eschools_session";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.MONGODB_URI ||
    "eschools-fallback-signing-key-change-in-env"
  );
}

function sign(data: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(data)
    .digest("base64url");
}

export function createSessionToken(payload: Omit<SessionPayload, "exp">): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), "utf8").toString("base64url");
  const sig = sign(encoded);
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token?: string | null): SessionPayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = sign(encoded);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (!parsed || !parsed.role || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function setSessionCookie(
  res: NextResponse,
  payload: Omit<SessionPayload, "exp">,
  req?: NextRequest
): NextResponse {
  const token = createSessionToken(payload);
  let isHttps = process.env.NODE_ENV === "production";
  if (req) {
    const forwardedProto = req.headers.get("x-forwarded-proto");
    if (forwardedProto) {
      isHttps = forwardedProto.split(",")[0].trim() === "https";
    } else {
      isHttps = req.nextUrl.protocol === "https:";
    }
  }
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
    secure: isHttps && process.env.DISABLE_SECURE_COOKIE !== "true",
  });
  return res;
}

export function clearSessionCookie(res: NextResponse): NextResponse {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}

export function getSessionFromRequest(req: NextRequest): SessionPayload | null {
  const cookieVal = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(cookieVal);
}

export function isAdminRole(role?: string | null): boolean {
  return role === "admin" || role === "superadmin" || role === "resource_center";
}

export function requireRole(
  req: NextRequest,
  allowedRoles: UserRole[]
): { session: SessionPayload; error?: never } | { session?: never; error: NextResponse } {
  const session = getSessionFromRequest(req);
  if (!session) {
    return {
      error: NextResponse.json(
        { message: "ავტორიზაცია საჭიროა. გთხოვთ თავიდან შეხვიდეთ სისტემაში." },
        { status: 401 }
      ),
    };
  }
  if (!allowedRoles.includes(session.role)) {
    return {
      error: NextResponse.json(
        { message: "წვდომა აკრძალულია (არასაკმარისი უფლებები)." },
        { status: 403 }
      ),
    };
  }
  return { session };
}
