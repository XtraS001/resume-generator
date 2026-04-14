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
import { ProfileEditor } from "./ProfileEditor";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/auth/login?callbackUrl=/profile");
  }

  const [profile, uploadCount] = await Promise.all([
    prisma.profile.findUnique({ where: { userId: session.user.id } }),
    prisma.upload.count({ where: { userId: session.user.id } }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Master Profile</h1>
        <p className="text-muted-foreground">
          Your single source of truth. Build it from your{" "}
          <Link href="/profile/upload" className="underline">
            uploaded resumes
          </Link>
          , then edit freely in Markdown.
        </p>
      </div>

      {uploadCount === 0 && !profile ? (
        <Card>
          <CardHeader>
            <CardTitle>No data yet</CardTitle>
            <CardDescription>
              Upload at least one resume to get started.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/profile/upload"
              className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Upload a resume
            </Link>
          </CardContent>
        </Card>
      ) : (
        <ProfileEditor
          initialMarkdown={profile?.markdownContent ?? ""}
          initialUpdatedAt={profile?.updatedAt.toISOString() ?? null}
          uploadCount={uploadCount}
        />
      )}
    </div>
  );
}
