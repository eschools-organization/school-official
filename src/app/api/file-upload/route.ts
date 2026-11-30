import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";
import { requireRole } from "@/lib/server-auth";

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

// Strict allowlist of safe file extensions (blocks .html, .svg, .js, .exe, .sh, etc.)
const ALLOWED_EXTENSIONS = new Set([
  ".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".txt", ".csv",
  ".jpg", ".jpeg", ".png", ".webp", ".gif",
  ".zip", ".rar", ".mp3", ".mp4",
]);

// Forbidden executable magic signatures (file headers)
const DANGEROUS_MAGIC_HEADERS = [
  "4d5a", // MZ (.exe, .dll)
  "7f454c46", // ELF (.bin, Linux executable)
  "213c617263683e", // archive
];

export async function POST(req: NextRequest) {
  try {
    const auth = requireRole(req, ["admin", "superadmin", "resource_center", "teacher", "student"]);
    if (auth.error) return auth.error;

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "ფაილი არ არის ატვირთული" }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json({
        error: "ფაილის ზომა აჭარბებს დასაშვებ ლიმიტს (მაქს. 10MB)!",
        blocked: true
      }, { status: 400 });
    }

    const filename = path.basename(file.name || "file");
    const ext = path.extname(filename).toLowerCase();

    // 1. Strict Extension Allowlist Check
    if (!ext || !ALLOWED_EXTENSIONS.has(ext)) {
      return NextResponse.json({
        error: `უსაფრთხოების დარღვევა: ფაილის ტიპი (${ext || "უცნობი"}) დაუშვებელია!`,
        blocked: true
      }, { status: 400 });
    }

    // Read initial bytes (magic header)
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const hexHeader = buffer.subarray(0, 8).toString("hex").toLowerCase();

    // 2. Check Magic Bytes Header
    for (const dangerousHeader of DANGEROUS_MAGIC_HEADERS) {
      if (hexHeader.startsWith(dangerousHeader)) {
        return NextResponse.json({
          error: "უსაფრთხოების დარღვევა: ფაილის შიგთავსი სცდება უსაფრთხოების სტანდარტს (Exec/Binary header detected)!",
          blocked: true
        }, { status: 400 });
      }
    }

    // Save allowed safe file to public/uploads
    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    await fs.mkdir(uploadsDir, { recursive: true });
    
    const safeFilename = `${Date.now()}_${filename.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const filePath = path.join(uploadsDir, safeFilename);
    await fs.writeFile(filePath, buffer);

    const fileUrl = `/uploads/${safeFilename}`;

    return NextResponse.json({
      success: true,
      file_name: filename,
      file_url: fileUrl,
      size: file.size
    });

  } catch (err: any) {
    console.error("File upload error:", err);
    return NextResponse.json({ error: err.message || "ფაილის ატვირთვის შეცდომა" }, { status: 500 });
  }
}
