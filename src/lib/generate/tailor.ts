import { callLLMForJson } from "@/lib/openrouter";
import {
  parseResumeData,
  RESUME_SCHEMA_FOR_PROMPT,
  type ResumeData,
} from "@/lib/profile/schema";

const TAILOR_SYSTEM = `You are a resume tailoring assistant. You rewrite a candidate's master profile so it better matches a target job description — without inventing facts.

Follow these rules strictly:
- DO NOT invent experience, companies, titles, dates, degrees, or skills. Every bullet, skill, and fact must trace back to the master profile.
- Rewrite the SUMMARY to be 2-3 sentences, tuned to the job description, using the candidate's real background.
- For each EXPERIENCE, you may reorder bullets, tighten wording, and emphasize matched keywords — but do not fabricate new accomplishments. You may lightly rephrase existing bullets.
- Reorder SKILLS so the categories and entries most relevant to the job description appear first. Keep all categories the candidate already has. Do not add skills that are not present in the master profile.
- Preserve all other fields (name, title, contact, education, certifications, projects) EXACTLY as given.
- Output a JSON object matching this schema exactly:

${RESUME_SCHEMA_FOR_PROMPT}

Output ONLY a single valid JSON object. No markdown fences, no preamble, no explanation.`;

export async function tailorResume(
  profile: ResumeData,
  jobDescription: string,
): Promise<ResumeData> {
  const userMessage = `MASTER PROFILE (JSON):
${JSON.stringify(profile, null, 2)}

JOB DESCRIPTION:
${jobDescription}

Produce the tailored resume JSON now.`;

  const raw = await callLLMForJson({
    system: TAILOR_SYSTEM,
    user: userMessage,
    temperature: 0.3,
  });

  return parseResumeData(raw);
}
