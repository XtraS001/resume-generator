import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseResumeData, type ResumeData } from "@/lib/profile/schema";
import { EMPTY_STYLE, parseStyleConfig, type StyleConfig } from "@/lib/style/schema";
import { tailorResume } from "@/lib/generate/tailor";
import { renderResumeDocx } from "@/lib/generate/docx";
import { convertDocxToPdf } from "@/lib/generate/pdf";
import { ensureUserDir, sanitizeFilename } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_JD_LENGTH = 20_000;

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const generations = await prisma.generation.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      jobDescription: true,
      template: true,
      docxPath: true,
      pdfPath: true,
      createdAt: true,
    },
  });

  return NextResponse.json({
    generations: generations.map((g) => ({
      id: g.id,
      jobDescriptionPreview: g.jobDescription.slice(0, 160),
      template: g.template,
      hasDocx: !!g.docxPath,
      hasPdf: !!g.pdfPath,
      createdAt: g.createdAt.toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { jobDescription?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const jobDescription = typeof body.jobDescription === "string" ? body.jobDescription.trim() : "";
  if (!jobDescription) {
    return NextResponse.json(
      { error: "Job description is required." },
      { status: 400 },
    );
  }
  if (jobDescription.length > MAX_JD_LENGTH) {
    return NextResponse.json(
      { error: `Job description is too long (${jobDescription.length} > ${MAX_JD_LENGTH}).` },
      { status: 400 },
    );
  }

  const profileRecord = await prisma.profile.findUnique({
    where: { userId: session.user.id },
  });
  if (!profileRecord) {
    return NextResponse.json(
      { error: "No master profile found. Build one from /profile first." },
      { status: 422 },
    );
  }

  let profile: ResumeData;
  try {
    profile = parseResumeData(JSON.parse(profileRecord.jsonData));
  } catch (err) {
    return NextResponse.json(
      { error: `Master profile is corrupted: ${(err as Error).message}` },
      { status: 422 },
    );
  }

  const styleRecord = await prisma.styleConfig.findUnique({
    where: { userId: session.user.id },
  });

  let style: StyleConfig = EMPTY_STYLE;
  if (styleRecord) {
    try {
      style = parseStyleConfig(JSON.parse(styleRecord.extractedStyle));
    } catch {
      style = EMPTY_STYLE;
    }
  }

  let tailored: ResumeData;
  try {
    tailored = await tailorResume(profile, jobDescription);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Tailoring failed";
    console.error("[generate] tailor failed:", message);
    return NextResponse.json({ error: message }, { status: 502 });
  }

  let docxBuffer: Buffer;
  try {
    docxBuffer = await renderResumeDocx(tailored, style);
  } catch (err) {
    const message = err instanceof Error ? err.message : "DOCX render failed";
    console.error("[generate] render failed:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }

  const dir = await ensureUserDir("generated", session.user.id);
  const safeBase = sanitizeFilename(tailored.name || "resume") || "resume";
  const id = randomUUID();
  const docxFilename = `${id}-${safeBase}.docx`;
  const docxAbsolute = path.join(dir, docxFilename);
  await fs.writeFile(docxAbsolute, docxBuffer);
  const docxRelative = path.relative(process.cwd(), docxAbsolute).replace(/\\/g, "/");

  const pdfResult = await convertDocxToPdf(docxAbsolute);
  let pdfRelative: string | null = null;
  if (pdfResult.ok && pdfResult.pdfPath) {
    pdfRelative = path.relative(process.cwd(), pdfResult.pdfPath).replace(/\\/g, "/");
  }

  const generation = await prisma.generation.create({
    data: {
      userId: session.user.id,
      jobDescription,
      tailoredJson: JSON.stringify(tailored),
      template: "default",
      docxPath: docxRelative,
      pdfPath: pdfRelative,
    },
  });

  return NextResponse.json({
    id: generation.id,
    tailored,
    hasDocx: true,
    hasPdf: !!pdfRelative,
    pdfSkipReason: pdfResult.ok ? null : pdfResult.reason ?? null,
    createdAt: generation.createdAt.toISOString(),
  });
}
