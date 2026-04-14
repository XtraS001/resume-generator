"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, Trash2, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/use-toast";

interface UploadItem {
  id: string;
  originalName: string;
  fileType: string;
  createdAt: string;
  textPreview: string;
  textLength: number;
}

export function UploadList({ uploads }: { uploads: UploadItem[] }) {
  const router = useRouter();
  const [expanded, setExpanded] = React.useState<Record<string, boolean>>({});
  const [deleting, setDeleting] = React.useState<string | null>(null);

  async function handleDelete(id: string) {
    setDeleting(id);
    const res = await fetch(`/api/profile/upload?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    setDeleting(null);
    if (!res.ok) {
      toast({ title: "Delete failed", variant: "destructive" });
      return;
    }
    toast({ title: "Upload removed" });
    router.refresh();
  }

  return (
    <ul className="space-y-3">
      {uploads.map((u) => {
        const isOpen = !!expanded[u.id];
        return (
          <li key={u.id} className="rounded-md border">
            <div className="flex items-center justify-between gap-3 p-3">
              <button
                type="button"
                onClick={() =>
                  setExpanded((prev) => ({ ...prev, [u.id]: !prev[u.id] }))
                }
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                {isOpen ? (
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                )}
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{u.originalName}</p>
                  <p className="text-xs text-muted-foreground">
                    {u.fileType.toUpperCase()} · {u.textLength.toLocaleString()} chars ·{" "}
                    {new Date(u.createdAt).toLocaleString()}
                  </p>
                </div>
              </button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => handleDelete(u.id)}
                disabled={deleting === u.id}
                aria-label="Delete"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
            {isOpen && (
              <div className="border-t bg-muted/30 p-3">
                <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words text-xs text-muted-foreground">
                  {u.textPreview || "(no text extracted)"}
                </pre>
                {u.textLength > u.textPreview.length && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Showing first {u.textPreview.length.toLocaleString()} of{" "}
                    {u.textLength.toLocaleString()} characters
                  </p>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
