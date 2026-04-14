import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { EMPTY_RESUME, parseResumeData, type ResumeData } from "@/lib/profile/schema";
import { resumeToMarkdown } from "@/lib/profile/markdown";
import { profileFromMarkdown } from "@/lib/profile/fromMarkdown";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const profile = await prisma.profile.findUnique({
    where: { userId: session.user.id },
  });

  if (!profile) {
    return NextResponse.json({
      exists: false,
      markdown: "",
      data: EMPTY_RESUME,
      updatedAt: null,
    });
  }

  let data: ResumeData = EMPTY_RESUME;
  try {
    data = parseResumeData(JSON.parse(profile.jsonData));
  } catch {
    // fall through with empty data; markdown is still source of truth
  }

  return NextResponse.json({
    exists: true,
    markdown: profile.markdownContent,
    data,
    updatedAt: profile.updatedAt.toISOString(),
  });
}

export async function PUT(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { markdown?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const markdown = body.markdown?.trim();
  if (!markdown) {
    return NextResponse.json({ error: "markdown is required" }, { status: 400 });
  }

  let data: ResumeData;
  try {
    data = await profileFromMarkdown(markdown);
  } catch (err) {
    return NextResponse.json(
      { error: `Failed to parse markdown: ${(err as Error).message}` },
      { status: 422 },
    );
  }

  const normalizedMarkdown = resumeToMarkdown(data);

  const saved = await prisma.profile.upsert({
    where: { userId: session.user.id },
    create: {
      userId: session.user.id,
      markdownContent: normalizedMarkdown,
      jsonData: JSON.stringify(data),
    },
    update: {
      markdownContent: normalizedMarkdown,
      jsonData: JSON.stringify(data),
    },
  });

  return NextResponse.json({
    markdown: saved.markdownContent,
    data,
    updatedAt: saved.updatedAt.toISOString(),
  });
}
