import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FileUp, Sparkles, Palette, User as UserIcon } from "lucide-react";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user?.email) {
    return (
      <div className="flex flex-col items-center justify-center gap-6 py-24 text-center">
        <h1 className="text-4xl font-bold tracking-tight">Resume AI</h1>
        <p className="max-w-md text-muted-foreground">
          Upload your resumes, tailor them to any job description, and download a polished DOCX
          or PDF in seconds.
        </p>
        <div className="flex gap-3">
          <Button asChild>
            <Link href="/auth/login">Sign in</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/auth/register">Create account</Link>
          </Button>
        </div>
      </div>
    );
  }

  const [profile, styleConfig, generations] = await Promise.all([
    prisma.profile.findUnique({ where: { userId: session.user.id } }),
    prisma.styleConfig.findUnique({ where: { userId: session.user.id } }),
    prisma.generation.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Welcome back{session.user.name ? `, ${session.user.name}` : ""}
        </h1>
        <p className="text-muted-foreground">
          Manage your master profile, style reference, and generated resumes.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Master Profile</CardTitle>
            <UserIcon className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{profile ? "Ready" : "Empty"}</p>
            <p className="text-xs text-muted-foreground">
              {profile
                ? `Updated ${profile.updatedAt.toLocaleDateString()}`
                : "Upload resumes to get started"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Style Reference</CardTitle>
            <Palette className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{styleConfig ? "Saved" : "None"}</p>
            <p className="text-xs text-muted-foreground">
              {styleConfig ? styleConfig.sourceFileName ?? "Custom style" : "Use built-in templates"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Generations</CardTitle>
            <Sparkles className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{generations.length}</p>
            <p className="text-xs text-muted-foreground">Last 5 shown below</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Quick Start</CardTitle>
            <FileUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <Button size="sm" asChild className="w-full">
              <Link href="/generate">Generate</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent generations</CardTitle>
          <CardDescription>Your last tailored resumes</CardDescription>
        </CardHeader>
        <CardContent>
          {generations.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No generations yet.{" "}
              <Link href="/generate" className="underline">
                Create your first tailored resume
              </Link>
              .
            </p>
          ) : (
            <ul className="space-y-3">
              {generations.map((gen) => (
                <li
                  key={gen.id}
                  className="flex items-center justify-between rounded-md border p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {gen.jobDescription.slice(0, 80)}...
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {gen.template} · {gen.createdAt.toLocaleString()}
                    </p>
                  </div>
                  <Button size="sm" variant="outline" asChild>
                    <Link href={`/generate/${gen.id}`}>View</Link>
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
