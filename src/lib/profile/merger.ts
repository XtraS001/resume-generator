import { callLLMForJson } from "@/lib/openrouter";
import { parseResumeData, RESUME_SCHEMA_FOR_PROMPT, type ResumeData } from "./schema";

const MERGER_SYSTEM = `You are a resume data merger. Given an existing master profile and a newly parsed resume, merge them into one unified profile matching this schema:

${RESUME_SCHEMA_FOR_PROMPT}

Rules:
- Deduplicate job entries: same company + overlapping dates = the same role. Combine their bullets.
- When both sources have bullets for the same role, keep the MORE detailed version. Do not drop information.
- Combine skills from both sources into the existing categories. Remove duplicate skill names.
- Prefer the more recent contact information (email, phone, location).
- Preserve ALL unique information from both sources. Nothing should be lost.
- Output ONLY a single valid JSON object. No markdown fences, no preamble, no explanation.`;

export async function mergeProfiles(
  existing: ResumeData,
  incoming: ResumeData,
): Promise<ResumeData> {
  const raw = await callLLMForJson({
    system: MERGER_SYSTEM,
    user: `EXISTING PROFILE:\n${JSON.stringify(existing, null, 2)}\n\nNEW RESUME DATA:\n${JSON.stringify(incoming, null, 2)}`,
    temperature: 0.2,
  });
  return parseResumeData(raw);
}
