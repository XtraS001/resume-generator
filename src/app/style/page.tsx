import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { EMPTY_STYLE, parseStyleConfig, type StyleConfig } from "@/lib/style/schema";
import { StyleEditor } from "./StyleEditor";

export const dynamic = "force-dynamic";

export default async function StylePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/auth/login?callbackUrl=/style");
  }

  const record = await prisma.styleConfig.findUnique({
    where: { userId: session.user.id },
  });

  let initialStyle: StyleConfig = EMPTY_STYLE;
  if (record) {
    try {
      initialStyle = parseStyleConfig(JSON.parse(record.extractedStyle));
    } catch {
      initialStyle = EMPTY_STYLE;
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Style Reference</h1>
        <p className="text-muted-foreground">
          Upload a DOCX you like and we&apos;ll mirror its fonts, colors, and spacing when
          generating tailored resumes.
        </p>
      </div>

      <StyleEditor
        initialStyle={initialStyle}
        initialSourceFileName={record?.sourceFileName ?? null}
        initialUpdatedAt={record?.updatedAt.toISOString() ?? null}
      />
    </div>
  );
}
