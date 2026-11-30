import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { ObjectId } from "mongodb";
import { requireRole } from "@/lib/server-auth";

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = requireRole(req, ["admin", "superadmin"]);
  if (auth.error) return auth.error;

  const { id } = await params;
  const db = await getDb();
  const collection = db.collection("teachers");

  // Try string _id
  let result = await collection.deleteOne({ _id: id as unknown as ObjectId });
  if (result.deletedCount > 0) {
    return NextResponse.json({ message: "მასწავლებელი წარმატებით წაიშალა" });
  }

  // Try ObjectId
  if (ObjectId.isValid(id)) {
    result = await collection.deleteOne({ _id: new ObjectId(id) });
    if (result.deletedCount > 0) {
      return NextResponse.json({ message: "მასწავლებელი წარმატებით წაიშალა" });
    }
  }

  // Try user_ID
  result = await collection.deleteOne({ user_ID: id });
  if (result.deletedCount > 0) {
    return NextResponse.json({ message: "მასწავლებელი წარმატებით წაიშალა" });
  }

  return NextResponse.json({ message: "მასწავლებელი ვერ მოიძებნა" }, { status: 404 });
}
