import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { EMPTY_STYLE, parseStyleConfig, type StyleConfig } from "@/lib/style/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const record = await prisma.styleConfig.findUnique({
    where: { userId: session.user.id },
  });

  if (!record) {
    return NextResponse.json({
      exists: false,
      style: EMPTY_STYLE,
      sourceFileName: null,
      updatedAt: null,
    });
  }

  let style: StyleConfig = EMPTY_STYLE;
  try {
    style = parseStyleConfig(JSON.parse(record.extractedStyle));
  } catch {
    // fall through with defaults
  }

  return NextResponse.json({
    exists: true,
    style,
    sourceFileName: record.sourceFileName,
    updatedAt: record.updatedAt.toISOString(),
  });
}

export async function PUT(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { style?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  let style: StyleConfig;
  try {
    style = parseStyleConfig(body.style);
  } catch (err) {
    return NextResponse.json(
      { error: `Invalid style config: ${(err as Error).message}` },
      { status: 422 },
    );
  }

  const saved = await prisma.styleConfig.upsert({
    where: { userId: session.user.id },
    create: {
      userId: session.user.id,
      extractedStyle: JSON.stringify(style),
    },
    update: {
      extractedStyle: JSON.stringify(style),
    },
  });

  return NextResponse.json({
    style,
    sourceFileName: saved.sourceFileName,
    updatedAt: saved.updatedAt.toISOString(),
  });
}
