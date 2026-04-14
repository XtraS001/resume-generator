import path from "node:path";
import fs from "node:fs/promises";

export const STORAGE_ROOT = path.join(process.cwd(), "storage");

export const STORAGE_DIRS = {
  uploads: path.join(STORAGE_ROOT, "uploads"),
  styles: path.join(STORAGE_ROOT, "styles"),
  profiles: path.join(STORAGE_ROOT, "profiles"),
  generated: path.join(STORAGE_ROOT, "generated"),
} as const;

export async function ensureUserDir(
  category: keyof typeof STORAGE_DIRS,
  userId: string,
): Promise<string> {
  const dir = path.join(STORAGE_DIRS[category], userId);
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export function sanitizeFilename(name: string): string {
  return name
    .replace(/[^\w.\-]+/g, "_")
    .replace(/_{2,}/g, "_")
    .slice(0, 120);
}
