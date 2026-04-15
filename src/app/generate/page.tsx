import Link from "next/link";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EMPTY_STYLE, parseStyleConfig, type StyleConfig } from "@/lib/style/schema";
import { parseResumeData, type ResumeData } from "@/lib/profile/schema";
import { GenerateClient, type GenerationSummary } from "./GenerateClient";

export const dynamic = "force-dynamic";

export default async function GeneratePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/auth/login?callbackUrl=/generate");
  }

  const [profileRecord, styleRecord, generations] = await Promise.all([
    prisma.profile.findUnique({ where: { userId: session.user.id } }),
    prisma.styleConfig.findUnique({ where: { userId: session.user.id } }),
    prisma.generation.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  if (!profileRecord) {
    return (
      <div className="space-y-6">
        <Header />
        <Card>
          <CardHeader>
            <CardTitle>No master profile yet</CardTitle>
            <CardDescription>
              Build a master profile before generating tailored resumes.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/profile"
              className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Go to My Profile
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  let profile: ResumeData;
  try {
    profile = parseResumeData(JSON.parse(profileRecord.jsonData));
  } catch {
    return (
      <div className="space-y-6">
        <Header />
        <Card>
          <CardHeader>
            <CardTitle>Profile data is corrupted</CardTitle>
            <CardDescription>
              Visit the profile page to rebuild it before generating.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  let style: StyleConfig = EMPTY_STYLE;
  if (styleRecord) {
    try {
      style = parseStyleConfig(JSON.parse(styleRecord.extractedStyle));
    } catch {
      style = EMPTY_STYLE;
    }
  }

  const history: GenerationSummary[] = generations.map((g) => ({
    id: g.id,
    jobDescriptionPreview: g.jobDescription.slice(0, 160),
    hasDocx: !!g.docxPath,
    hasPdf: !!g.pdfPath,
    createdAt: g.createdAt.toISOString(),
  }));

  return (
    <div className="space-y-6">
      <Header />
      <GenerateClient
        profile={profile}
        style={style}
        hasStyle={!!styleRecord}
        initialHistory={history}
      />
    </div>
  );
}

function Header() {
  return (
    <div>
      <h1 className="text-3xl font-bold tracking-tight">Generate</h1>
      <p className="text-muted-foreground">
        Paste a job description. We&apos;ll tailor your master profile and render a DOCX using
        your saved style.
      </p>
    </div>
  );
}
