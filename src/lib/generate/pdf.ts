import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";

export interface PdfConversionResult {
  ok: boolean;
  pdfPath?: string;
  reason?: string;
}

export async function convertDocxToPdf(docxPath: string): Promise<PdfConversionResult> {
  const sofficeBin = process.env.LIBREOFFICE_PATH;
  if (!sofficeBin) {
    return { ok: false, reason: "LIBREOFFICE_PATH not set" };
  }

  try {
    await fs.access(sofficeBin);
  } catch {
    return { ok: false, reason: `LibreOffice binary not found at ${sofficeBin}` };
  }

  const outputDir = path.dirname(docxPath);
  const expectedPdf = path.join(
    outputDir,
    `${path.basename(docxPath, path.extname(docxPath))}.pdf`,
  );

  try {
    await runSoffice(sofficeBin, docxPath, outputDir);
    await fs.access(expectedPdf);
    return { ok: true, pdfPath: expectedPdf };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[generate/pdf] conversion failed:", message);
    return { ok: false, reason: message };
  }
}

function runSoffice(bin: string, input: string, outDir: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn(
      bin,
      ["--headless", "--convert-to", "pdf", "--outdir", outDir, input],
      { windowsHide: true },
    );

    let stderr = "";
    proc.stderr.on("data", (d) => {
      stderr += d.toString();
    });

    const timeout = setTimeout(() => {
      proc.kill();
      reject(new Error("LibreOffice conversion timed out after 45s"));
    }, 45_000);

    proc.on("error", (err) => {
      clearTimeout(timeout);
      reject(err);
    });

    proc.on("close", (code) => {
      clearTimeout(timeout);
      if (code === 0) resolve();
      else reject(new Error(`LibreOffice exited with code ${code}: ${stderr.trim()}`));
    });
  });
}
