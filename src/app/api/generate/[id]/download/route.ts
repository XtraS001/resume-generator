import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: { id: string } },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const format = new URL(request.url).searchParams.get("format") ?? "docx";
  if (format !== "docx" && format !== "pdf") {
    return NextResponse.json({ error: "format must be 'docx' or 'pdf'" }, { status: 400 });
  }

  const generation = await prisma.generation.findUnique({
    where: { id: params.id },
  });
  if (!generation || generation.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const relative = format === "docx" ? generation.docxPath : generation.pdfPath;
  if (!relative) {
    return NextResponse.json(
      { error: `No ${format.toUpperCase()} file for this generation.` },
      { status: 404 },
    );
  }

  const absolute = path.join(process.cwd(), relative);
  let file: Buffer;
  try {
    file = await fs.readFile(absolute);
  } catch {
    return NextResponse.json({ error: "File missing on disk" }, { status: 410 });
  }

  const contentType =
    format === "pdf"
      ? "application/pdf"
      : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  const filename = path.basename(absolute);

  const body = new Uint8Array(file.length);
  body.set(file);
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Content-Length": String(file.length),
    },
  });
}
