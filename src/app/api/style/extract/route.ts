import path from "node:path";
import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { ensureUserDir, sanitizeFilename } from "@/lib/storage";
import { extractDocxStyle } from "@/lib/style/extractor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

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

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing 'file' field" }, { status: 400 });
  }
  if (file.size === 0) {
    return NextResponse.json({ error: "Empty file" }, { status: 400 });
  }
  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: "File exceeds 5 MB limit" }, { status: 400 });
  }

  const isDocx =
    file.type === DOCX_MIME || file.name.toLowerCase().endsWith(".docx");
  if (!isDocx) {
    return NextResponse.json(
      { error: "Style reference must be a DOCX file" },
      { status: 400 },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  let style;
  try {
    style = await extractDocxStyle(buffer);
  } catch (err) {
    const message = (err as Error).message;
    console.error("[style/extract] failed:", message);
    return NextResponse.json(
      { error: `Failed to extract style: ${message}` },
      { status: 422 },
    );
  }

  const userDir = await ensureUserDir("styles", session.user.id);
  const safeName = sanitizeFilename(file.name);
  const storedFilename = `${randomUUID()}-${safeName}`;
  const absolutePath = path.join(userDir, storedFilename);
  await fs.writeFile(absolutePath, buffer);
  const relativePath = path.relative(process.cwd(), absolutePath);

  const existing = await prisma.styleConfig.findUnique({
    where: { userId: session.user.id },
  });

  const saved = await prisma.styleConfig.upsert({
    where: { userId: session.user.id },
    create: {
      userId: session.user.id,
      sourceFileName: file.name,
      sourceFilePath: relativePath,
      extractedStyle: JSON.stringify(style),
    },
    update: {
      sourceFileName: file.name,
      sourceFilePath: relativePath,
      extractedStyle: JSON.stringify(style),
    },
  });

  if (existing?.sourceFilePath && existing.sourceFilePath !== relativePath) {
    try {
      await fs.unlink(path.join(process.cwd(), existing.sourceFilePath));
    } catch {
      // previous file may already be gone; ignore
    }
  }

  return NextResponse.json({
    style,
    sourceFileName: saved.sourceFileName,
    updatedAt: saved.updatedAt.toISOString(),
  });
}
