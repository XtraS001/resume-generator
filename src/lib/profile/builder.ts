import { callLLMForJson } from "@/lib/openrouter";
import { parseResumeData, RESUME_SCHEMA_FOR_PROMPT, type ResumeData } from "./schema";

const BUILDER_SYSTEM = `You are a resume parser. Convert the raw text extracted from a resume into structured JSON matching this exact schema:

${RESUME_SCHEMA_FOR_PROMPT}

Rules:
- Extract ALL information faithfully. Do not summarize or omit content.
- Normalize dates to "Mon YYYY" or "YYYY" format (e.g. "Jan 2022", "2020 - Present").
- Group skills by category (Languages, Frameworks, Cloud, Databases, Tools, etc.). Each category value is a comma-separated string of skills.
- If a field is missing from the source, use an empty string; omit optional fields entirely.
- Output ONLY a single valid JSON object. No markdown fences, no preamble, no explanation.`;

export async function buildProfileFromText(rawText: string): Promise<ResumeData> {
  const raw = await callLLMForJson({
    system: BUILDER_SYSTEM,
    user: `Here is the raw text extracted from a resume:\n\n${rawText}`,
    temperature: 0.2,
  });
  return parseResumeData(raw);
}
