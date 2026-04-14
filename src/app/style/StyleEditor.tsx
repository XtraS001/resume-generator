"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save, UploadCloud, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/use-toast";
import { cn } from "@/lib/utils";
import type { StyleConfig } from "@/lib/style/schema";

interface StyleEditorProps {
  initialStyle: StyleConfig;
  initialSourceFileName: string | null;
  initialUpdatedAt: string | null;
}

export function StyleEditor({
  initialStyle,
  initialSourceFileName,
  initialUpdatedAt,
}: StyleEditorProps) {
  const router = useRouter();
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [style, setStyle] = React.useState<StyleConfig>(initialStyle);
  const [savedStyle, setSavedStyle] = React.useState<StyleConfig>(initialStyle);
  const [sourceFileName, setSourceFileName] = React.useState(initialSourceFileName);
  const [updatedAt, setUpdatedAt] = React.useState(initialUpdatedAt);
  const [extracting, setExtracting] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [dragOver, setDragOver] = React.useState(false);

  const dirty = React.useMemo(
    () => JSON.stringify(style) !== JSON.stringify(savedStyle),
    [style, savedStyle],
  );

  function update<K extends keyof StyleConfig>(key: K, value: StyleConfig[K]) {
    setStyle((prev) => ({ ...prev, [key]: value }));
  }

  async function handleExtract(file: File) {
    if (!file.name.toLowerCase().endsWith(".docx")) {
      toast({
        title: "DOCX only",
        description: "Style reference must be a .docx file.",
        variant: "destructive",
      });
      return;
    }
    setExtracting(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/style/extract", {
        method: "POST",
        body: formData,
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Extraction failed");
      setStyle(body.style);
      setSavedStyle(body.style);
      setSourceFileName(body.sourceFileName);
      setUpdatedAt(body.updatedAt);
      toast({
        title: "Style extracted",
        description: `Pulled fonts, colors, and spacing from ${body.sourceFileName}.`,
      });
      router.refresh();
    } catch (err) {
      toast({
        title: "Extraction failed",
        description: (err as Error).message,
        variant: "destructive",
      });
    } finally {
      setExtracting(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch("/api/style", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ style }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Save failed");
      setStyle(body.style);
      setSavedStyle(body.style);
      setUpdatedAt(body.updatedAt);
      toast({ title: "Style saved" });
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
            : "No style saved yet"}
          {sourceFileName && (
            <span className="ml-2 inline-flex items-center gap-1 text-xs">
              <FileText className="h-3 w-3" />
              {sourceFileName}
            </span>
          )}
          {dirty && (
            <span className="ml-2 rounded bg-yellow-500/20 px-2 py-0.5 text-xs font-medium text-yellow-700">
              Unsaved changes
            </span>
          )}
        </div>
        <Button onClick={handleSave} disabled={saving || extracting || !dirty}>
          {saving ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Save className="mr-2 h-4 w-4" />
          )}
          Save
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Upload a DOCX reference</CardTitle>
          <CardDescription>
            Drop a Word document and we&apos;ll pull its fonts, colors, and margins into the
            form below.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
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
              const file = e.dataTransfer.files[0];
              if (file) void handleExtract(file);
            }}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-10 text-center transition-colors",
              dragOver
                ? "border-primary bg-primary/5"
                : "border-muted-foreground/25 hover:border-muted-foreground/50",
              extracting && "pointer-events-none opacity-60",
            )}
          >
            {extracting ? (
              <Loader2 className="h-10 w-10 animate-spin text-muted-foreground" />
            ) : (
              <UploadCloud className="h-10 w-10 text-muted-foreground" />
            )}
            <p className="text-sm font-medium">
              {extracting ? "Extracting style…" : "Drop a DOCX or click to upload"}
            </p>
            <p className="text-xs text-muted-foreground">Word document, up to 5 MB</p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleExtract(file);
                e.target.value = "";
              }}
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Typography</CardTitle>
            <CardDescription>Fonts and sizes in points.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field label="Body font" id="bodyFont">
              <Input
                id="bodyFont"
                value={style.bodyFont}
                onChange={(e) => update("bodyFont", e.target.value)}
              />
            </Field>
            <Field label="Heading font" id="headingFont">
              <Input
                id="headingFont"
                value={style.headingFont}
                onChange={(e) => update("headingFont", e.target.value)}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Body size (pt)" id="bodyFontSize">
                <Input
                  id="bodyFontSize"
                  type="number"
                  step="0.5"
                  min="6"
                  max="24"
                  value={style.bodyFontSize}
                  onChange={(e) => update("bodyFontSize", Number(e.target.value))}
                />
              </Field>
              <Field label="Heading size (pt)" id="headingFontSize">
                <Input
                  id="headingFontSize"
                  type="number"
                  step="0.5"
                  min="8"
                  max="48"
                  value={style.headingFontSize}
                  onChange={(e) => update("headingFontSize", Number(e.target.value))}
                />
              </Field>
            </div>
            <Field label="Line spacing" id="lineSpacing">
              <Input
                id="lineSpacing"
                type="number"
                step="0.05"
                min="1"
                max="3"
                value={style.lineSpacing}
                onChange={(e) => update("lineSpacing", Number(e.target.value))}
              />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Colors &amp; headings</CardTitle>
            <CardDescription>Hex values, with behavior toggles.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ColorField
              label="Accent color"
              id="accentColor"
              value={style.accentColor}
              onChange={(v) => update("accentColor", v)}
            />
            <ColorField
              label="Text color"
              id="textColor"
              value={style.textColor}
              onChange={(v) => update("textColor", v)}
            />
            <div className="flex items-center gap-6">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={style.headingBold}
                  onChange={(e) => update("headingBold", e.target.checked)}
                  className="h-4 w-4"
                />
                Bold headings
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={style.headingUppercase}
                  onChange={(e) => update("headingUppercase", e.target.checked)}
                  className="h-4 w-4"
                />
                Uppercase headings
              </label>
            </div>
            <Field label="Bullet character" id="bulletStyle">
              <Input
                id="bulletStyle"
                value={style.bulletStyle}
                onChange={(e) => update("bulletStyle", e.target.value)}
                maxLength={4}
              />
            </Field>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Page margins</CardTitle>
            <CardDescription>Inches.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Field label="Top" id="marginTop">
                <Input
                  id="marginTop"
                  type="number"
                  step="0.05"
                  min="0"
                  max="3"
                  value={style.marginTop}
                  onChange={(e) => update("marginTop", Number(e.target.value))}
                />
              </Field>
              <Field label="Bottom" id="marginBottom">
                <Input
                  id="marginBottom"
                  type="number"
                  step="0.05"
                  min="0"
                  max="3"
                  value={style.marginBottom}
                  onChange={(e) => update("marginBottom", Number(e.target.value))}
                />
              </Field>
              <Field label="Left" id="marginLeft">
                <Input
                  id="marginLeft"
                  type="number"
                  step="0.05"
                  min="0"
                  max="3"
                  value={style.marginLeft}
                  onChange={(e) => update("marginLeft", Number(e.target.value))}
                />
              </Field>
              <Field label="Right" id="marginRight">
                <Input
                  id="marginRight"
                  type="number"
                  step="0.05"
                  min="0"
                  max="3"
                  value={style.marginRight}
                  onChange={(e) => update("marginRight", Number(e.target.value))}
                />
              </Field>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Preview</CardTitle>
            <CardDescription>Live render with the current values.</CardDescription>
          </CardHeader>
          <CardContent>
            <StylePreview style={style} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Field({
  label,
  id,
  children,
}: {
  label: string;
  id: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

function ColorField({
  label,
  id,
  value,
  onChange,
}: {
  label: string;
  id: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="h-9 w-12 cursor-pointer rounded border bg-background"
          aria-label={`${label} picker`}
        />
        <Input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 font-mono text-sm"
        />
      </div>
    </div>
  );
}

function StylePreview({ style }: { style: StyleConfig }) {
  return (
    <div
      className="rounded-md border bg-white p-6 text-black shadow-sm"
      style={{
        fontFamily: `"${style.bodyFont}", system-ui, sans-serif`,
        fontSize: `${style.bodyFontSize}pt`,
        lineHeight: style.lineSpacing,
        color: style.textColor,
        paddingTop: `${style.marginTop}in`,
        paddingBottom: `${style.marginBottom}in`,
        paddingLeft: `${style.marginLeft}in`,
        paddingRight: `${style.marginRight}in`,
      }}
    >
      <div
        style={{
          fontFamily: `"${style.headingFont}", system-ui, sans-serif`,
          fontSize: `${style.headingFontSize}pt`,
          fontWeight: style.headingBold ? 700 : 400,
          textTransform: style.headingUppercase ? "uppercase" : "none",
          color: style.accentColor,
          marginBottom: "0.25em",
        }}
      >
        Jane Doe
      </div>
      <div style={{ marginBottom: "1em", fontStyle: "italic" }}>
        Senior Software Engineer
      </div>
      <div
        style={{
          fontFamily: `"${style.headingFont}", system-ui, sans-serif`,
          fontSize: `${style.headingFontSize * 0.75}pt`,
          fontWeight: style.headingBold ? 700 : 400,
          textTransform: style.headingUppercase ? "uppercase" : "none",
          color: style.accentColor,
          borderBottom: `1px solid ${style.accentColor}`,
          marginBottom: "0.5em",
        }}
      >
        Experience
      </div>
      <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
        <li style={{ marginBottom: "0.25em" }}>
          {style.bulletStyle} Led migration to a distributed build cache.
        </li>
        <li style={{ marginBottom: "0.25em" }}>
          {style.bulletStyle} Cut deploy time from 22 minutes to 4.
        </li>
      </ul>
    </div>
  );
}
