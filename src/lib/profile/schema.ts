import { z } from "zod";

export const resumeContactSchema = z.object({
  email: z.string().default(""),
  phone: z.string().default(""),
  linkedin: z.string().optional(),
  github: z.string().optional(),
  location: z.string().default(""),
});

export const resumeExperienceSchema = z.object({
  company: z.string().default(""),
  title: z.string().default(""),
  location: z.string().default(""),
  dates: z.string().default(""),
  bullets: z.array(z.string()).default([]),
});

export const resumeEducationSchema = z.object({
  degree: z.string().default(""),
  school: z.string().default(""),
  location: z.string().default(""),
  dates: z.string().default(""),
  details: z.string().optional(),
});

export const resumeProjectSchema = z.object({
  name: z.string().default(""),
  link: z.string().optional(),
  description: z.string().default(""),
});

export const resumeDataSchema = z.object({
  name: z.string().default(""),
  title: z.string().default(""),
  contact: resumeContactSchema.default({
    email: "",
    phone: "",
    location: "",
  }),
  summary: z.string().default(""),
  skills: z.record(z.string()).default({}),
  experiences: z.array(resumeExperienceSchema).default([]),
  education: z.array(resumeEducationSchema).default([]),
  certifications: z.array(z.string()).optional(),
  projects: z.array(resumeProjectSchema).optional(),
});

export type ResumeData = z.infer<typeof resumeDataSchema>;

export const EMPTY_RESUME: ResumeData = {
  name: "",
  title: "",
  contact: { email: "", phone: "", location: "" },
  summary: "",
  skills: {},
  experiences: [],
  education: [],
};

export function parseResumeData(raw: unknown): ResumeData {
  return resumeDataSchema.parse(raw);
}

export const RESUME_SCHEMA_FOR_PROMPT = `{
  "name": string,
  "title": string,
  "contact": {
    "email": string,
    "phone": string,
    "location": string,
    "linkedin": string (optional),
    "github": string (optional)
  },
  "summary": string,
  "skills": { "<Category>": "<comma-separated skills>" },
  "experiences": [
    {
      "company": string,
      "title": string,
      "location": string,
      "dates": string,
      "bullets": [string]
    }
  ],
  "education": [
    {
      "degree": string,
      "school": string,
      "location": string,
      "dates": string,
      "details": string (optional)
    }
  ],
  "certifications": [string] (optional),
  "projects": [
    {
      "name": string,
      "link": string (optional),
      "description": string
    }
  ] (optional)
}`;
