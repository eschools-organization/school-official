import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/server-auth";

export async function GET(req: NextRequest) {
  const auth = requireRole(req, ["admin", "superadmin", "resource_center"]);
  if (auth.error) return auth.error;

  const db = await getDb();
  const params = req.nextUrl.searchParams;
  const filter: Record<string, any> = {};

  const action = params.get("action");
  const date = params.get("date");
  const classId = params.get("class_id");
  const subjectId = params.get("subject_id");
  const studentId = params.get("student_id");
  const actorUserId = params.get("actor_user_id");

  if (action) filter.action = action;
  if (date) filter.date = date;
  if (classId) filter.class_id = classId;
  if (subjectId) filter.subject_id = subjectId;
  if (studentId) filter.student_id = studentId;
  if (actorUserId) filter["actor.userId"] = actorUserId;

  const rawLimit = parseInt(params.get("limit") || "100", 10);
  const limit = Math.min(Math.max(isNaN(rawLimit) ? 100 : rawLimit, 1), 500);

  const logs = await db
    .collection("grade_audit_logs")
    .find(filter)
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();

  return NextResponse.json(
    logs.map((l) => ({
      ...l,
      _id: l._id.toString(),
    }))
  );
}
