import { Db } from "mongodb";
import type { SessionPayload } from "./server-auth";

export type AuditAction = "bulk_save" | "grade_submit" | "grade_delete" | "day_delete";

export interface GradeAuditEntry {
  action: AuditAction;
  actor: {
    role: string;
    userId: string;
    mongoId?: string;
  };
  date?: string;
  class_id?: string;
  subject_id?: string;
  student_id?: string;
  lesson_num?: number;
  count?: number;
  details?: Record<string, any>;
}

export function actorFromSession(session: SessionPayload) {
  return {
    role: session.role,
    userId: session.userId,
    mongoId: session.mongoId,
  };
}

/**
 * Non-blocking audit logger for grade mutations.
 * Never throws so grade operations are never interrupted.
 */
export async function logGradeAudit(db: Db, entry: GradeAuditEntry): Promise<void> {
  try {
    await db.collection("grade_audit_logs").insertOne({
      ...entry,
      createdAt: new Date(),
    });
  } catch (err) {
    console.error("Failed to write grade audit log:", err);
  }
}
