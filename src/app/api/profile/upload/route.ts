import path from "node:path";
import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { detectFileType, extractTextFromFile } from "@/lib/parser";
import { ensureUserDir, sanitizeFilename } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_FILES_PER_REQUEST = 5;

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const files = formData.getAll("files").filter((v): v is File => v instanceof File);
  if (files.length === 0) {
    return NextResponse.json({ error: "No files provided" }, { status: 400 });
  }
  if (files.length > MAX_FILES_PER_REQUEST) {
    return NextResponse.json(
      { error: `Max ${MAX_FILES_PER_REQUEST} files per request` },
      { status: 400 },
    );
  }

  const userDir = await ensureUserDir("uploads", session.user.id);
  const results: Array<{
    id: string;
    originalName: string;
    fileType: string;
    textPreview: string;
  }> = [];
  const errors: Array<{ originalName: string; error: string }> = [];

  for (const file of files) {
    try {
      if (file.size === 0) {
        errors.push({ originalName: file.name, error: "Empty file" });
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        errors.push({ originalName: file.name, error: "File exceeds 5 MB limit" });
        continue;
      }

      const fileType = detectFileType(file.type, file.name);
      if (!fileType) {
        errors.push({
          originalName: file.name,
          error: "Unsupported file type (only PDF and DOCX)",
        });
        continue;
      }

      const buffer = Buffer.from(await file.arrayBuffer());

      let parsedText = "";
      try {
        parsedText = await extractTextFromFile(buffer, fileType);
      } catch (err) {
        errors.push({
          originalName: file.name,
          error: `Failed to parse: ${(err as Error).message ?? "unknown error"}`,
        });
        continue;
      }

      const safeName = sanitizeFilename(file.name);
      const storedFilename = `${randomUUID()}-${safeName}`;
      const absolutePath = path.join(userDir, storedFilename);
      await fs.writeFile(absolutePath, buffer);

      const upload = await prisma.upload.create({
        data: {
          userId: session.user.id,
          filename: storedFilename,
          originalName: file.name,
          filePath: path.relative(process.cwd(), absolutePath),
          fileType,
          parsedText,
        },
        select: { id: true, originalName: true, fileType: true, parsedText: true },
      });

      results.push({
        id: upload.id,
        originalName: upload.originalName,
        fileType: upload.fileType,
        textPreview: (upload.parsedText ?? "").slice(0, 500),
      });
    } catch (err) {
      console.error("Upload error:", err);
      errors.push({
        originalName: file.name,
        error: (err as Error).message ?? "Unknown error",
      });
    }
  }

  return NextResponse.json({ uploads: results, errors }, { status: results.length ? 200 : 400 });
}

export async function DELETE(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const upload = await prisma.upload.findUnique({ where: { id } });
  if (!upload || upload.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    await fs.unlink(path.join(process.cwd(), upload.filePath));
  } catch {
    // file may already be gone; ignore
  }
  await prisma.upload.delete({ where: { id } });

  return NextResponse.json({ ok: true });
}
