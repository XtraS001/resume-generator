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
import { ResumeUploader } from "@/components/ResumeUploader";
import { UploadList } from "./UploadList";

export const dynamic = "force-dynamic";

export default async function UploadPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/auth/login?callbackUrl=/profile/upload");
  }

  const uploads = await prisma.upload.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Upload Resumes</h1>
        <p className="text-muted-foreground">
          Upload resumes here to build your experience profile. PDF and DOCX supported.
          Looking to upload a <Link href="/style" className="underline">style reference</Link> instead?
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add resume files</CardTitle>
          <CardDescription>
            Drop up to 5 files at a time. Each file must be under 5 MB.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ResumeUploader
            endpoint="/api/profile/upload"
            accept=".pdf,.docx"
            multiple
            maxFiles={5}
            label="Drop resumes or click to upload"
            helperText="PDF or DOCX, up to 5 MB each"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Uploaded files ({uploads.length})</CardTitle>
          <CardDescription>
            Text extracted from each upload. In the next step these will be merged into your
            master profile.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {uploads.length === 0 ? (
            <p className="text-sm text-muted-foreground">No uploads yet.</p>
          ) : (
            <UploadList
              uploads={uploads.map((u) => ({
                id: u.id,
                originalName: u.originalName,
                fileType: u.fileType,
                createdAt: u.createdAt.toISOString(),
                textPreview: (u.parsedText ?? "").slice(0, 1200),
                textLength: (u.parsedText ?? "").length,
              }))}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
