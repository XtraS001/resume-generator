"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { UploadCloud, Loader2, X, FileText, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/use-toast";

type UploadStatus = "queued" | "uploading" | "done" | "error";

interface PendingUpload {
  id: string;
  file: File;
  status: UploadStatus;
  error?: string;
  textPreview?: string;
}

interface ResumeUploaderProps {
  endpoint: string;
  accept: string;
  maxFiles?: number;
  maxFileBytes?: number;
  multiple?: boolean;
  label?: string;
  helperText?: string;
  onUploaded?: () => void;
}

export function ResumeUploader({
  endpoint,
  accept,
  maxFiles = 5,
  maxFileBytes = 5 * 1024 * 1024,
  multiple = true,
  label = "Drop files or click to upload",
  helperText = "PDF or DOCX, up to 5 MB each",
  onUploaded,
}: ResumeUploaderProps) {
  const router = useRouter();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = React.useState(false);
  const [items, setItems] = React.useState<PendingUpload[]>([]);

  const acceptedExts = React.useMemo(
    () =>
      accept
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
    [accept],
  );

  function validateFile(file: File): string | null {
    const lower = file.name.toLowerCase();
    const matchesExt = acceptedExts.some((ext) => lower.endsWith(ext));
    if (!matchesExt) return `Unsupported type. Accepts: ${accept}`;
    if (file.size === 0) return "File is empty";
    if (file.size > maxFileBytes)
      return `Exceeds ${(maxFileBytes / 1024 / 1024).toFixed(0)} MB limit`;
    return null;
  }

  async function uploadAll(pending: PendingUpload[]) {
    const valid = pending.filter((p) => p.status !== "error");
    if (valid.length === 0) return;

    setItems((prev) =>
      prev.map((p) =>
        valid.some((v) => v.id === p.id) ? { ...p, status: "uploading" } : p,
      ),
    );

    const formData = new FormData();
    for (const item of valid) formData.append("files", item.file);

    try {
      const res = await fetch(endpoint, { method: "POST", body: formData });
      const data = await res.json().catch(() => ({}));

      if (!res.ok && !data.uploads) {
        setItems((prev) =>
          prev.map((p) =>
            valid.some((v) => v.id === p.id)
              ? { ...p, status: "error", error: data.error ?? "Upload failed" }
              : p,
          ),
        );
        toast({
          title: "Upload failed",
          description: data.error ?? "Please try again.",
          variant: "destructive",
        });
        return;
      }

      const serverResults: Array<{ originalName: string; textPreview: string }> =
        data.uploads ?? [];
      const serverErrors: Array<{ originalName: string; error: string }> =
        data.errors ?? [];

      setItems((prev) =>
        prev.map((p) => {
          if (!valid.some((v) => v.id === p.id)) return p;
          const match = serverResults.find((r) => r.originalName === p.file.name);
          if (match) {
            return {
              ...p,
              status: "done",
              textPreview: match.textPreview,
            };
          }
          const err = serverErrors.find((e) => e.originalName === p.file.name);
          return {
            ...p,
            status: "error",
            error: err?.error ?? "Upload failed",
          };
        }),
      );

      if (serverResults.length > 0) {
        toast({
          title: `Uploaded ${serverResults.length} file${serverResults.length === 1 ? "" : "s"}`,
        });
        onUploaded?.();
        router.refresh();
      }
      if (serverErrors.length > 0) {
        toast({
          title: `${serverErrors.length} file${serverErrors.length === 1 ? "" : "s"} failed`,
          description: serverErrors.map((e) => `${e.originalName}: ${e.error}`).join("\n"),
          variant: "destructive",
        });
      }
    } catch (err) {
      setItems((prev) =>
        prev.map((p) =>
          valid.some((v) => v.id === p.id)
            ? { ...p, status: "error", error: (err as Error).message ?? "Network error" }
            : p,
        ),
      );
      toast({
        title: "Network error",
        description: "Could not reach the server.",
        variant: "destructive",
      });
    }
  }

  function addFiles(fileList: FileList | File[]) {
    const incoming = Array.from(fileList);
    const remaining = maxFiles - items.filter((i) => i.status !== "error").length;
    const toAdd = incoming.slice(0, Math.max(0, remaining));
    if (incoming.length > toAdd.length) {
      toast({
        title: `Only added ${toAdd.length} of ${incoming.length} files`,
        description: `Max ${maxFiles} files at a time.`,
      });
    }

    const newItems: PendingUpload[] = toAdd.map((file) => {
      const err = validateFile(file);
      return {
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        status: err ? "error" : "queued",
        error: err ?? undefined,
      };
    });

    setItems((prev) => [...prev, ...newItems]);
    void uploadAll(newItems);
  }

  function removeItem(id: string) {
    setItems((prev) => prev.filter((p) => p.id !== id));
  }

  return (
    <div className="space-y-4">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files.length > 0) addFiles(e.dataTransfer.files);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-10 text-center transition-colors",
          dragOver
            ? "border-primary bg-primary/5"
            : "border-muted-foreground/25 hover:border-muted-foreground/50",
        )}
      >
        <UploadCloud className="h-10 w-10 text-muted-foreground" />
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{helperText}</p>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) addFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {items.length > 0 && (
        <ul className="space-y-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-md border p-3"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.file.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {(item.file.size / 1024).toFixed(1)} KB
                    {item.status === "error" && item.error ? ` · ${item.error}` : ""}
                    {item.status === "done" && item.textPreview
                      ? ` · ${item.textPreview.length} chars extracted`
                      : ""}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {item.status === "uploading" && (
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                )}
                {item.status === "done" && (
                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                )}
                {item.status === "error" && (
                  <span className="text-xs font-medium text-destructive">Failed</span>
                )}
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  onClick={() => removeItem(item.id)}
                  aria-label="Remove"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
