"use client";

import * as React from "react";
import Link from "next/link";
import { Loader2, Sparkles, Download, FileText, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/use-toast";
import type { ResumeData } from "@/lib/profile/schema";
import type { StyleConfig } from "@/lib/style/schema";

export interface GenerationSummary {
  id: string;
  jobDescriptionPreview: string;
  hasDocx: boolean;
  hasPdf: boolean;
  createdAt: string;
}

interface GenerateClientProps {
  profile: ResumeData;
  style: StyleConfig;
  hasStyle: boolean;
  initialHistory: GenerationSummary[];
}

interface GenerateResult {
  id: string;
  tailored: ResumeData;
  hasDocx: boolean;
  hasPdf: boolean;
  pdfSkipReason: string | null;
  createdAt: string;
}

export function GenerateClient({
  profile,
  style,
  hasStyle,
  initialHistory,
}: GenerateClientProps) {
  const [jobDescription, setJobDescription] = React.useState("");
  const [generating, setGenerating] = React.useState(false);
  const [result, setResult] = React.useState<GenerateResult | null>(null);
  const [history, setHistory] = React.useState<GenerationSummary[]>(initialHistory);

  async function handleGenerate() {
    if (!jobDescription.trim()) {
      toast({
        title: "Job description required",
        description: "Paste the JD before generating.",
        variant: "destructive",
      });
      return;
    }
    setGenerating(true);
    setResult(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobDescription }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Generation failed");
      setResult(body);
      setHistory((prev) => [
        {
          id: body.id,
          jobDescriptionPreview: jobDescription.slice(0, 160),
          hasDocx: body.hasDocx,
          hasPdf: body.hasPdf,
          createdAt: body.createdAt,
        },
        ...prev,
      ]);
      toast({
        title: "Tailored resume ready",
        description: body.hasPdf
          ? "DOCX and PDF generated."
          : body.pdfSkipReason
            ? `DOCX generated. PDF skipped: ${body.pdfSkipReason}`
            : "DOCX generated.",
      });
    } catch (err) {
      toast({
        title: "Generation failed",
        description: (err as Error).message,
        variant: "destructive",
      });
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-4">
      {!hasStyle && (
        <Card className="border-yellow-500/40 bg-yellow-500/5">
          <CardHeader className="flex-row items-start gap-3 space-y-0">
            <AlertCircle className="mt-0.5 h-5 w-5 text-yellow-600" />
            <div>
              <CardTitle className="text-base">Using default style</CardTitle>
              <CardDescription>
                No style reference saved.{" "}
                <Link href="/style" className="underline">
                  Upload one
                </Link>{" "}
                for matching fonts, colors, and margins.
              </CardDescription>
            </div>
          </CardHeader>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Job description</CardTitle>
          <CardDescription>
            Paste the posting. Profile: <strong>{profile.name || "Unnamed"}</strong>
            {profile.title ? ` — ${profile.title}` : ""}. Style:{" "}
            <strong>{style.bodyFont}</strong> / {style.bodyFontSize}pt.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Label htmlFor="jd" className="sr-only">
            Job description
          </Label>
          <textarea
            id="jd"
            value={jobDescription}
            onChange={(e) => setJobDescription(e.target.value)}
            placeholder="Paste the job description here…"
            className="min-h-[220px] w-full resize-y rounded-md border bg-background p-3 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-primary"
            disabled={generating}
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              {jobDescription.length.toLocaleString()} characters
            </span>
            <Button onClick={handleGenerate} disabled={generating || !jobDescription.trim()}>
              {generating ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="mr-2 h-4 w-4" />
              )}
              {generating ? "Tailoring…" : "Generate"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {result && (
        <Card>
          <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
            <div>
              <CardTitle className="text-base">Tailored preview</CardTitle>
              <CardDescription>
                Review the tailored content, then download.
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button asChild variant="outline" size="sm">
                <a href={`/api/generate/${result.id}/download?format=docx`}>
                  <Download className="mr-2 h-4 w-4" />
                  DOCX
                </a>
              </Button>
              {result.hasPdf && (
                <Button asChild variant="outline" size="sm">
                  <a href={`/api/generate/${result.id}/download?format=pdf`}>
                    <Download className="mr-2 h-4 w-4" />
                    PDF
                  </a>
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <TailoredPreview resume={result.tailored} />
          </CardContent>
        </Card>
      )}

      {history.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">History</CardTitle>
            <CardDescription>Recent tailored resumes.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {history.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <FileText className="h-3 w-3" />
                      {new Date(h.createdAt).toLocaleString()}
                    </div>
                    <p className="mt-1 truncate text-sm">{h.jobDescriptionPreview}…</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {h.hasDocx && (
                      <Button asChild variant="ghost" size="sm">
                        <a href={`/api/generate/${h.id}/download?format=docx`}>DOCX</a>
                      </Button>
                    )}
                    {h.hasPdf && (
                      <Button asChild variant="ghost" size="sm">
                        <a href={`/api/generate/${h.id}/download?format=pdf`}>PDF</a>
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function TailoredPreview({ resume }: { resume: ResumeData }) {
  return (
    <div className="space-y-4 text-sm">
      <div>
        <div className="text-lg font-semibold">{resume.name}</div>
        {resume.title && <div className="italic text-muted-foreground">{resume.title}</div>}
      </div>

      {resume.summary && (
        <section>
          <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Summary
          </h3>
          <p>{resume.summary}</p>
        </section>
      )}

      {Object.keys(resume.skills ?? {}).length > 0 && (
        <section>
          <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Skills
          </h3>
          <dl className="space-y-0.5">
            {Object.entries(resume.skills).map(([cat, val]) => (
              <div key={cat} className="flex gap-2">
                <dt className="font-medium">{cat}:</dt>
                <dd className="text-muted-foreground">{val}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {resume.experiences.length > 0 && (
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Experience
          </h3>
          <div className="space-y-3">
            {resume.experiences.map((exp, i) => (
              <div key={i}>
                <div className="font-medium">
                  {exp.title}
                  {exp.company && <span className="font-normal"> — {exp.company}</span>}
                </div>
                <div className="text-xs italic text-muted-foreground">
                  {[exp.location, exp.dates].filter(Boolean).join(" | ")}
                </div>
                <ul className="mt-1 list-disc space-y-0.5 pl-5">
                  {exp.bullets.map((b, j) => (
                    <li key={j}>{b}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {resume.education.length > 0 && (
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Education
          </h3>
          <div className="space-y-2">
            {resume.education.map((edu, i) => (
              <div key={i}>
                <div className="font-medium">
                  {edu.degree}
                  {edu.school && <span className="font-normal"> — {edu.school}</span>}
                </div>
                <div className="text-xs italic text-muted-foreground">
                  {[edu.location, edu.dates].filter(Boolean).join(" | ")}
                </div>
                {edu.details && <div className="text-xs">{edu.details}</div>}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
