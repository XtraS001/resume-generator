import { callLLMForJson } from "@/lib/openrouter";
import { parseResumeData, RESUME_SCHEMA_FOR_PROMPT, type ResumeData } from "./schema";

const MARKDOWN_PARSER_SYSTEM = `You convert a Markdown-formatted resume into structured JSON matching this exact schema:

${RESUME_SCHEMA_FOR_PROMPT}

Rules:
- Preserve ALL content from the Markdown faithfully. Do not summarize.
- Group skills by the categories given in the Markdown (or "Skills" if uncategorized).
- Normalize dates to "Mon YYYY" or "YYYY" format.
- Leave optional fields out when not present; use empty strings for required fields with no data.
- Output ONLY a single valid JSON object. No markdown fences, no preamble, no explanation.`;

export async function profileFromMarkdown(markdown: string): Promise<ResumeData> {
  const raw = await callLLMForJson({
    system: MARKDOWN_PARSER_SYSTEM,
    user: `Here is the Markdown resume:\n\n${markdown}`,
    temperature: 0.1,
  });
  return parseResumeData(raw);
}
