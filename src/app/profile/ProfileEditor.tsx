"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "@/components/ui/use-toast";

interface ProfileEditorProps {
  initialMarkdown: string;
  initialUpdatedAt: string | null;
  uploadCount: number;
}

export function ProfileEditor({
  initialMarkdown,
  initialUpdatedAt,
  uploadCount,
}: ProfileEditorProps) {
  const router = useRouter();
  const [markdown, setMarkdown] = React.useState(initialMarkdown);
  const [updatedAt, setUpdatedAt] = React.useState(initialUpdatedAt);
  const [saving, setSaving] = React.useState(false);
  const [building, setBuilding] = React.useState(false);

  const dirty = markdown !== initialMarkdown;

  async function handleBuild() {
    if (uploadCount === 0) {
      toast({
        title: "No uploads",
        description: "Upload a resume before building your profile.",
        variant: "destructive",
      });
      return;
    }
    setBuilding(true);
    try {
      const res = await fetch("/api/profile/build", { method: "POST" });
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error ?? "Build failed");
      }
      setMarkdown(body.markdown);
      setUpdatedAt(body.updatedAt);
      toast({
        title: "Profile built",
        description: "Merged with your uploaded resumes.",
      });
      router.refresh();
    } catch (err) {
      toast({
        title: "Build failed",
        description: (err as Error).message,
        variant: "destructive",
      });
    } finally {
      setBuilding(false);
    }
  }

  async function handleSave() {
    if (!markdown.trim()) {
      toast({ title: "Empty profile", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markdown }),
      });
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error ?? "Save failed");
      }
      setMarkdown(body.markdown);
      setUpdatedAt(body.updatedAt);
      toast({
        title: "Profile saved",
        description: "Markdown reparsed and stored.",
      });
      router.refresh();
    } catch (err) {
      toast({
        title: "Save failed",
        description: (err as Error).message,
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-muted-foreground">
          {updatedAt
            ? `Last updated ${new Date(updatedAt).toLocaleString()}`
            : "Not yet saved"}
          {dirty && (
            <span className="ml-2 rounded bg-yellow-500/20 px-2 py-0.5 text-xs font-medium text-yellow-700">
              Unsaved changes
            </span>
          )}
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={handleBuild}
            disabled={building || saving}
          >
            {building ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="mr-2 h-4 w-4" />
            )}
            {initialMarkdown ? "Rebuild from uploads" : "Build from uploads"}
          </Button>
          <Button onClick={handleSave} disabled={saving || building || !dirty}>
            {saving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Save
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle className="text-base">Markdown</CardTitle>
            <CardDescription>
              Edit freely. Saving will re-parse your markdown into structured data.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1">
            <textarea
              value={markdown}
              onChange={(e) => setMarkdown(e.target.value)}
              placeholder="# Your Name\n\n**Your Title**\n\n..."
              className="h-[600px] w-full resize-none rounded-md border bg-background p-3 font-mono text-sm outline-none focus:ring-2 focus:ring-ring"
              spellCheck={false}
            />
          </CardContent>
        </Card>

        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle className="text-base">Preview</CardTitle>
            <CardDescription>Raw rendered text — updates as you type.</CardDescription>
          </CardHeader>
          <CardContent className="flex-1">
            <div className="h-[600px] overflow-auto rounded-md border bg-muted/30 p-4">
              {markdown.trim() ? (
                <MarkdownPreview source={markdown} />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Preview appears here once you have content.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function MarkdownPreview({ source }: { source: string }) {
  const blocks = React.useMemo(() => renderMarkdown(source), [source]);
  return <div className="prose-sm space-y-2 text-sm leading-relaxed">{blocks}</div>;
}

function renderMarkdown(source: string): React.ReactNode[] {
  const lines = source.split("\n");
  const out: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    const h = /^(#{1,6})\s+(.*)$/.exec(line);
    if (h) {
      const level = h[1].length;
      const text = h[2];
      const sizes = [
        "text-2xl font-bold",
        "text-xl font-bold",
        "text-lg font-semibold",
        "text-base font-semibold",
        "text-sm font-semibold",
        "text-sm font-medium",
      ];
      out.push(
        <div key={key++} className={`${sizes[level - 1]} mt-3`}>
          {renderInline(text)}
        </div>,
      );
      i++;
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^[-*]\s+/, ""));
        i++;
      }
      out.push(
        <ul key={key++} className="ml-5 list-disc space-y-1">
          {items.map((it, idx) => (
            <li key={idx}>{renderInline(it)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    out.push(
      <p key={key++} className="whitespace-pre-wrap">
        {renderInline(line)}
      </p>,
    );
    i++;
  }

  return out;
}

function renderInline(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**")) {
      parts.push(
        <strong key={key++}>{token.slice(2, -2)}</strong>,
      );
    } else if (token.startsWith("*")) {
      parts.push(<em key={key++}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith("`")) {
      parts.push(
        <code key={key++} className="rounded bg-muted px-1 font-mono text-xs">
          {token.slice(1, -1)}
        </code>,
      );
    } else {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch) {
        parts.push(
          <a
            key={key++}
            href={linkMatch[2]}
            className="underline"
            target="_blank"
            rel="noreferrer"
          >
            {linkMatch[1]}
          </a>,
        );
      }
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : text;
}
