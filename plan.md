# AI Resume Generator — Claude Code Build Prompt

Copy and paste this entire prompt into Claude Code to scaffold and build the project.

---

## PROMPT START

You are building an AI-powered Resume Generator web application. I will describe the full architecture, features, data flow, and technical requirements. Build this project step by step, confirming each phase before moving to the next.

### Project Overview

An app where users upload their existing resumes (PDF/DOCX) and input their experience. The system parses everything into a structured "master profile" stored as Markdown. When the user provides a job description, the app calls an LLM (via OpenRouter API) to tailor the master profile to the JD, then generates a professionally formatted DOCX or PDF resume for download.

Users can also upload a resume as a "style reference" — the system extracts visual properties (fonts, colors, spacing, layout) from it and applies those to the structured generation templates under the hood. The user always gets a clean, reliable document structure, but styled to match their preferred look.

### Tech Stack

- **Frontend**: Next.js 14+ (App Router), React, TypeScript, Tailwind CSS, shadcn/ui components
- **Backend**: Next.js API Routes
- **LLM Provider**: OpenRouter API (OpenAI-compatible format, base URL: `https://openrouter.ai/api/v1`)
- **Document Parsing**: `pdf-parse` (PDF text extraction), `mammoth` (DOCX to text)
- **Document Style Extraction**: Unpack `.docx` as ZIP → parse `word/document.xml`, `word/styles.xml`, and `word/theme/theme1.xml` to extract fonts, colors, sizes, spacing
- **Document Generation**: `docx` npm package (the `docx` library for creating .docx files programmatically)
- **PDF Export**: Use `libreoffice --headless --convert-to pdf` CLI, or `puppeteer` rendering an HTML template
- **Database**: SQLite via Prisma ORM (for MVP), easy to swap to Postgres later
- **File Storage**: Local filesystem (`/uploads`, `/profiles`, `/generated` directories) for MVP
- **Auth**: NextAuth.js with credentials provider (email/password) for MVP

### Project Structure

```
resume-ai/
├── prisma/
│   └── schema.prisma
├── public/
│   └── template-previews/             # Thumbnail images for template picker
│       ├── modern.png
│       ├── classic.png
│       └── minimal.png
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx                    # Landing / dashboard
│   │   ├── auth/
│   │   │   ├── login/page.tsx
│   │   │   └── register/page.tsx
│   │   ├── profile/
│   │   │   ├── page.tsx                # View/edit master profile
│   │   │   └── upload/page.tsx         # Upload resumes for content parsing
│   │   ├── style/
│   │   │   └── page.tsx                # Upload style reference + preview extracted style
│   │   ├── generate/
│   │   │   ├── page.tsx                # Paste JD + select template + generate
│   │   │   └── [id]/page.tsx           # View/download generated resume
│   │   └── api/
│   │       ├── auth/[...nextauth]/route.ts
│   │       ├── profile/
│   │       │   ├── route.ts            # GET/PUT master profile
│   │       │   └── upload/route.ts     # POST upload resume files for content
│   │       ├── style/
│   │       │   ├── extract/route.ts    # POST upload .docx → extract style properties
│   │       │   └── route.ts            # GET/PUT user's saved style config
│   │       ├── generate/
│   │       │   └── route.ts            # POST generate tailored resume
│   │       └── download/
│   │           └── [id]/route.ts       # GET download DOCX/PDF
│   ├── components/
│   │   ├── ui/                         # shadcn/ui components
│   │   ├── ProfileEditor.tsx           # Markdown editor for master profile
│   │   ├── ResumeUploader.tsx          # Drag-and-drop file upload (shared)
│   │   ├── JobDescriptionInput.tsx     # JD textarea with paste detection
│   │   ├── TemplateSelector.tsx        # Visual template picker (3 built-in + "Your Style")
│   │   ├── StylePreview.tsx            # Shows extracted style properties visually
│   │   ├── ResumePreview.tsx           # Preview generated resume data
│   │   └── GenerationProgress.tsx      # Loading state with steps
│   ├── lib/
│   │   ├── openrouter.ts              # OpenRouter API client
│   │   ├── parser/
│   │   │   ├── pdf.ts                 # PDF text extraction
│   │   │   ├── docx.ts               # DOCX text extraction (via mammoth)
│   │   │   └── index.ts              # Router: detect file type, call parser
│   │   ├── style/
│   │   │   ├── extractor.ts           # Core: unpack .docx ZIP → parse XML → extract style
│   │   │   ├── xml-parser.ts          # Parse document.xml, styles.xml, theme1.xml
│   │   │   └── defaults.ts            # Fallback values when extraction is incomplete
│   │   ├── profile/
│   │   │   ├── builder.ts            # LLM call: raw text → structured profile
│   │   │   ├── merger.ts             # LLM call: merge new upload into existing profile
│   │   │   └── schema.ts             # Zod schema for profile JSON
│   │   ├── generator/
│   │   │   ├── tailor.ts             # LLM call: profile + JD → tailored resume JSON
│   │   │   ├── docx-builder.ts       # JSON + TemplateConfig → .docx file
│   │   │   ├── pdf-builder.ts        # Convert .docx → .pdf
│   │   │   └── templates/
│   │   │       ├── types.ts           # TemplateConfig interface
│   │   │       ├── modern.ts          # Modern template theme/config
│   │   │       ├── classic.ts         # Classic template theme/config
│   │   │       └── minimal.ts         # Minimal template theme/config
│   │   ├── db.ts                     # Prisma client
│   │   └── auth.ts                   # NextAuth config
│   └── types/
│       ├── resume.ts                  # TypeScript types for resume data
│       └── style.ts                   # TypeScript types for style config
├── storage/
│   ├── uploads/                       # Uploaded resume files (for content parsing)
│   ├── styles/                        # Uploaded style reference .docx files
│   ├── profiles/                      # Master profile .md files
│   └── generated/                     # Generated .docx/.pdf files
├── .env.example
├── package.json
├── tsconfig.json
├── tailwind.config.ts
└── README.md
```

### Database Schema (Prisma)

```prisma
model User {
  id            String    @id @default(cuid())
  email         String    @unique
  passwordHash  String
  name          String?
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  uploads       Upload[]
  profile       Profile?
  styleConfig   StyleConfig?
  generations   Generation[]
}

model Upload {
  id            String    @id @default(cuid())
  userId        String
  user          User      @relation(fields: [userId], references: [id])
  filename      String
  originalName  String
  filePath      String
  fileType      String    // "pdf" or "docx"
  parsedText    String?   // Extracted raw text
  createdAt     DateTime  @default(now())
}

model Profile {
  id            String    @id @default(cuid())
  userId        String    @unique
  user          User      @relation(fields: [userId], references: [id])
  markdownContent String  // The master profile as Markdown
  jsonData      String    // Structured JSON version
  updatedAt     DateTime  @updatedAt
}

model StyleConfig {
  id                String    @id @default(cuid())
  userId            String    @unique
  user              User      @relation(fields: [userId], references: [id])
  sourceFileName    String?   // Original uploaded file name
  sourceFilePath    String?   // Path to the style reference .docx
  extractedStyle    String    // JSON blob of ExtractedStyle
  updatedAt         DateTime  @updatedAt
}

model Generation {
  id            String    @id @default(cuid())
  userId        String
  user          User      @relation(fields: [userId], references: [id])
  jobDescription String
  tailoredJson  String    // LLM output JSON
  template      String    // "modern", "classic", "minimal", or "custom"
  docxPath      String?
  pdfPath       String?
  createdAt     DateTime  @default(now())
}
```

### Core Data Types

#### Resume JSON Schema (`src/types/resume.ts`)

This is the contract between the LLM and the doc generator. Also define as a Zod schema in `src/lib/profile/schema.ts`:

```typescript
interface ResumeData {
  name: string;
  title: string;
  contact: {
    email: string;
    phone: string;
    linkedin?: string;
    github?: string;
    location: string;
  };
  summary: string;
  skills: Record<string, string>;  // { "Category": "skill1, skill2, ..." }
  experiences: Array<{
    company: string;
    title: string;
    location: string;
    dates: string;
    bullets: string[];
  }>;
  education: Array<{
    degree: string;
    school: string;
    location: string;
    dates: string;
    details?: string;
  }>;
  certifications?: string[];
  projects?: Array<{
    name: string;
    link?: string;
    description: string;
  }>;
}
```

#### Style Config Types (`src/types/style.ts`)

```typescript
// What we extract from the user's uploaded .docx style reference
interface ExtractedStyle {
  fonts: {
    heading: string;       // e.g. "Calibri", "Georgia"
    body: string;          // e.g. "Arial", "Times New Roman"
  };
  fontSizes: {
    name: number;          // in half-points (docx uses half-points), e.g. 36 = 18pt
    sectionHeading: number;
    jobTitle: number;
    body: number;
  };
  colors: {
    primary: string;       // hex without #, e.g. "1B4F72"
    secondary: string;
    text: string;
    lightText: string;
  };
  spacing: {
    sectionGap: number;    // in DXA (twentieths of a point)
    paragraphGap: number;
    lineSpacing: number;
  };
  margins: {
    top: number;           // in DXA. 1440 = 1 inch
    right: number;
    bottom: number;
    left: number;
  };
  layout: {
    headerAlignment: "left" | "center" | "right";
    hasDividerLines: boolean;
    bulletStyle: "disc" | "dash" | "square";
  };
}

// The final config passed to the doc generator (extends TemplateConfig)
interface TemplateConfig {
  name: string;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    text: string;
    lightText: string;
  };
  fonts: {
    heading: string;
    body: string;
  };
  fontSizes: {
    name: number;
    sectionHeading: number;
    jobTitle: number;
    body: number;
  };
  spacing: {
    sectionGap: number;
    paragraphGap: number;
    lineSpacing: number;
  };
  margins: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
  layout: {
    headerAlignment: "left" | "center" | "right";
    hasDividerLines: boolean;
    bulletStyle: "disc" | "dash" | "square";
  };
}
```

### Style Extraction System (`src/lib/style/`)

This is the key feature that lets users "bring their own style." The system unpacks their `.docx` file, reads the XML, and extracts visual properties.

#### How DOCX style extraction works:

A `.docx` file is a ZIP archive containing XML. The relevant files are:

- `word/styles.xml` — Defines named styles (Heading1, Normal, etc.) with font, size, color, spacing
- `word/document.xml` — The actual content with inline formatting overrides
- `word/theme/theme1.xml` — Theme colors and theme fonts
- `word/settings.xml` — Page margins and document settings

#### Extractor implementation (`src/lib/style/extractor.ts`):

```typescript
import JSZip from 'jszip';
import { parseStylesXml, parseDocumentXml, parseThemeXml } from './xml-parser';
import { DEFAULT_STYLE } from './defaults';

export async function extractStyleFromDocx(buffer: Buffer): Promise<ExtractedStyle> {
  const zip = await JSZip.loadAsync(buffer);

  // 1. Parse theme (base colors and fonts)
  const themeXml = await zip.file('word/theme/theme1.xml')?.async('text');
  const theme = themeXml ? parseThemeXml(themeXml) : null;

  // 2. Parse styles.xml (named styles: Heading1, Normal, etc.)
  const stylesXml = await zip.file('word/styles.xml')?.async('text');
  const styles = stylesXml ? parseStylesXml(stylesXml) : null;

  // 3. Parse document.xml (scan first page for inline formatting patterns)
  const docXml = await zip.file('word/document.xml')?.async('text');
  const docStyles = docXml ? parseDocumentXml(docXml) : null;

  // 4. Merge with priority: inline overrides > named styles > theme > defaults
  return mergeStyles(docStyles, styles, theme, DEFAULT_STYLE);
}
```

#### XML Parser implementation (`src/lib/style/xml-parser.ts`):

Use a lightweight XML parser like `fast-xml-parser` to read:

**From `styles.xml`:**
- Find style with `w:styleId="Heading1"` → extract `w:rPr/w:rFonts/@w:ascii` (font), `w:rPr/w:sz/@w:val` (size in half-points), `w:rPr/w:color/@w:val` (color hex)
- Find style with `w:styleId="Normal"` → same extraction for body text
- Extract `w:pPr/w:spacing/@w:before` and `@w:after` for spacing values

**From `theme1.xml`:**
- `a:themeElements/a:fontScheme/a:majorFont/a:latin/@typeface` → heading font
- `a:themeElements/a:fontScheme/a:minorFont/a:latin/@typeface` → body font
- `a:themeElements/a:clrScheme/a:dk1`, `a:dk2`, `a:accent1`, etc. → theme colors

**From `document.xml`:**
- Scan the first ~20 paragraphs for inline formatting patterns
- Find the largest font size used (likely the name)
- Detect header alignment from `w:jc/@w:val`
- Check for `w:pBdr` (paragraph borders) to detect divider lines
- Extract margin from `w:sectPr/w:pgMar`

#### Defaults (`src/lib/style/defaults.ts`):

Provide sensible fallback values for anything that can't be extracted:

```typescript
export const DEFAULT_STYLE: ExtractedStyle = {
  fonts: { heading: "Arial", body: "Arial" },
  fontSizes: { name: 36, sectionHeading: 22, jobTitle: 21, body: 20 },
  colors: { primary: "1B4F72", secondary: "2E86C1", text: "2C3E50", lightText: "5D6D7E" },
  spacing: { sectionGap: 280, paragraphGap: 80, lineSpacing: 276 },
  margins: { top: 1080, right: 1440, bottom: 1080, left: 1440 },
  layout: { headerAlignment: "center", hasDividerLines: true, bulletStyle: "disc" },
};
```

#### How the extracted style feeds into generation:

When the user selects "Your Style" in the template picker (instead of Modern/Classic/Minimal), the system:
1. Loads their saved `ExtractedStyle` from the DB
2. Converts it into a `TemplateConfig` (mapping extracted values to the config the doc generator expects)
3. Passes it to `docx-builder.ts` just like any other template

The doc generator doesn't know or care whether the config came from a built-in template or a user's extracted style — it's the same `TemplateConfig` interface either way.

### OpenRouter API Client (`src/lib/openrouter.ts`)

```typescript
// OpenRouter uses OpenAI-compatible format
// Base URL: https://openrouter.ai/api/v1/chat/completions
// Auth: Bearer token in Authorization header
// The client should:
// 1. Accept a system prompt, user message, and optional model override
// 2. Default model: "anthropic/claude-sonnet-4" (configurable via env var)
// 3. Return the parsed content string
// 4. Handle errors gracefully with retries (max 2 retries)
// 5. Support streaming for the generation progress UI

const OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1/chat/completions";

export async function callLLM(options: {
  system: string;
  user: string;
  model?: string;
  jsonMode?: boolean;
}): Promise<string> {
  // Implementation here
}
```

### LLM Prompts

There are 3 LLM calls in the system. Each must be carefully prompted:

**Prompt 1 — Parse uploaded resume into structured profile** (`src/lib/profile/builder.ts`):
```
System: You are a resume parser. Convert the raw text extracted from a resume into structured JSON matching this exact schema: {schema}

Rules:
- Extract ALL information faithfully. Do not summarize or omit.
- Normalize dates to "Mon YYYY" or "YYYY" format.
- Group skills by category (Languages, Frameworks, Cloud, Tools, etc.).
- If information is ambiguous, include it and note uncertainty.
- Output ONLY valid JSON. No markdown fences, no preamble.

User: Here is the raw text from the uploaded resume:
{extracted_text}
```

**Prompt 2 — Merge new upload into existing master profile** (`src/lib/profile/merger.ts`):
```
System: You are a resume data merger. Given an existing master profile and a newly parsed resume, merge them into one unified profile.

Rules:
- Deduplicate job entries (same company + overlapping dates = same role).
- When both have bullets for the same role, keep the MORE detailed version.
- Combine skills from both, remove duplicates, keep categorization.
- Prefer the more recent contact information.
- Preserve ALL unique information from both sources.
- Output ONLY valid JSON matching this schema: {schema}

User:
EXISTING PROFILE:
{existing_json}

NEW RESUME DATA:
{new_json}
```

**Prompt 3 — Tailor resume to job description** (`src/lib/generator/tailor.ts`):
```
System: You are an expert resume writer. Given a master profile and a job description, produce a tailored resume optimized for this specific role.

Rules:
- ONLY use facts from the master profile. NEVER invent experience, skills, or achievements.
- Rewrite the summary to directly address the role's key requirements.
- Reorder and prioritize skills that appear in the JD.
- Rewrite bullet points to emphasize JD-relevant impact and keywords.
- Include only the most relevant 3-4 bullets per role.
- If the JD mentions specific technologies the candidate knows, make them prominent.
- Keep total content to 1 page worth (roughly: 3-4 line summary, 5-6 skill categories, 2-3 roles with 3-4 bullets each, education, select certifications).
- Output ONLY valid JSON matching this schema: {schema}

User:
MASTER PROFILE:
{master_profile_json}

JOB DESCRIPTION:
{job_description}
```

### Document Generator (`src/lib/generator/docx-builder.ts`)

Build a function `generateDocx(data: ResumeData, template: TemplateConfig): Promise<Buffer>` using the `docx` npm package.

The generator should:
1. Accept the ResumeData JSON and a TemplateConfig (which could be a built-in theme OR a user-extracted style — they use the same interface)
2. Read ALL visual properties from the TemplateConfig — never hardcode fonts, colors, sizes, or spacing. Every visual property must come from the config so that user-extracted styles work correctly.
3. Build the DOCX programmatically with proper formatting:
   - Header: name (config.fontSizes.name, bold), title (config.fontSizes.jobTitle), contact line (body size - 2pt) separated by "|". Alignment from config.layout.headerAlignment.
   - Divider line below header (only if config.layout.hasDividerLines is true)
   - Section headings: UPPERCASE, letter-spaced, colored bottom border (only if hasDividerLines). Font: config.fonts.heading, size: config.fontSizes.sectionHeading, color: config.colors.primary.
   - Skills: borderless table with bold category labels. Font: config.fonts.body.
   - Experience: company name (bold) + dates (right-aligned via tab stops), title (italic, secondary color) + location, bullet points. Use config.spacing values for all gaps.
   - Education: same layout pattern as experience
   - Certifications: bullet list
   - Projects: bold name + link, description paragraph
4. Use US Letter page size (12240 x 15840 DXA) with margins from config.margins
5. Use the `docx` library's numbering config for bullets (never unicode bullet characters). Bullet style from config.layout.bulletStyle.
6. Use config.spacing.sectionGap between sections, config.spacing.paragraphGap between paragraphs
7. Return the buffer via `Packer.toBuffer(doc)`

### Built-in Template Configs (`src/lib/generator/templates/`)

Each template implements the full `TemplateConfig` interface:

**Modern** (`modern.ts`):
- Colors: primary #1B4F72, secondary #2E86C1, accent #D4E6F1, text #2C3E50, lightText #5D6D7E
- Fonts: heading Arial, body Arial
- Font sizes: name 36, sectionHeading 22, jobTitle 21, body 20 (half-points)
- Spacing: sectionGap 280, paragraphGap 80, lineSpacing 276
- Margins: top 1080, right 1440, bottom 1080, left 1440
- Layout: center-aligned header, divider lines on, disc bullets

**Classic** (`classic.ts`):
- Colors: primary #1A1A1A, secondary #4A4A4A, accent #E8E8E8, text #333333, lightText #666666
- Fonts: heading Georgia, body Georgia
- Font sizes: name 34, sectionHeading 24, jobTitle 22, body 21
- Spacing: sectionGap 300, paragraphGap 100, lineSpacing 288
- Margins: top 1440, right 1440, bottom 1440, left 1440
- Layout: center-aligned header, divider lines on, disc bullets

**Minimal** (`minimal.ts`):
- Colors: primary #000000, secondary #555555, accent #F5F5F5, text #222222, lightText #888888
- Fonts: heading Calibri, body Calibri
- Font sizes: name 32, sectionHeading 22, jobTitle 20, body 20
- Spacing: sectionGap 240, paragraphGap 60, lineSpacing 264
- Margins: top 1080, right 1296, bottom 1080, left 1296
- Layout: left-aligned header, divider lines off, dash bullets

### Frontend Pages

**1. Dashboard (`/`)**
Show user's master profile summary (name, title, skill count, last updated), list of past generations with JD preview and download links, and CTA buttons for "Upload Resume", "Upload Style Reference", and "Generate New Resume."

**2. Upload Page (`/profile/upload`)**
Drag-and-drop zone accepting PDF and DOCX files (max 5MB each, max 5 files). Show upload progress. After upload, show extracted text preview and a "Build/Update Profile" button that triggers the LLM parse + merge. Clear label: "Upload resumes here to build your experience profile."

**3. Style Reference Page (`/style`)**
Separate from content upload. Clear label: "Upload a resume whose STYLE you want to match." Accepts a single .docx file only (not PDF — we need the XML for style extraction). After upload:
- Show a StylePreview component displaying the extracted properties visually: font names with samples, color swatches, spacing diagram, header alignment
- Show a "Save as My Style" button
- Show a note: "This extracts the visual design only — no content is read from this file."
Once saved, the template picker on the Generate page shows a 4th option: "Your Style" alongside Modern/Classic/Minimal.

**4. Profile Page (`/profile`)**
Display the master profile as editable Markdown (use a simple textarea or a Markdown editor component). Show a formatted preview alongside. "Save" button persists changes to both Markdown and JSON versions.

**5. Generate Page (`/generate`)**
Two-column layout. Left: textarea to paste job description (with a character count and a "Paste from clipboard" helper button). Right: template selector showing visual thumbnail cards — Modern, Classic, Minimal, and "Your Style" (only if a style has been saved; otherwise show a grayed-out card with "Upload a style reference" link). Below: "Generate Resume" button. Show GenerationProgress component during LLM call (with steps: "Analyzing job description...", "Tailoring your experience...", "Building document..."). After generation, show a preview of the tailored data and download buttons for DOCX and PDF.

**6. Generation Detail (`/generate/[id]`)**
Show the job description used, the tailored resume data (formatted), and download links. Allow re-generation with a different template.

### Environment Variables

```env
# .env.example
DATABASE_URL="file:./dev.db"
NEXTAUTH_SECRET="your-secret-here"
NEXTAUTH_URL="http://localhost:3000"

# OpenRouter
OPENROUTER_API_KEY="sk-or-..."
OPENROUTER_MODEL="anthropic/claude-sonnet-4"

# Optional: for PDF conversion via LibreOffice
LIBREOFFICE_PATH="/usr/bin/libreoffice"
```

### Build Phases

Execute these phases in order. After each phase, confirm it works before proceeding.

**Phase 1 — Project Setup & Auth**
- Initialize Next.js 14 project with TypeScript, Tailwind, App Router
- Install all dependencies: `next`, `react`, `typescript`, `tailwindcss`, `@prisma/client`, `prisma`, `next-auth`, `docx`, `mammoth`, `pdf-parse`, `jszip`, `fast-xml-parser`, `zod`, shadcn/ui
- Set up Prisma with SQLite (include all models: User, Upload, Profile, StyleConfig, Generation)
- Implement NextAuth with credentials provider (bcrypt for password hashing)
- Create login/register pages with shadcn/ui form components
- Create basic layout with navigation sidebar: Dashboard, Upload Resume, My Profile, Style Reference, Generate

**Phase 2 — File Upload & Parsing**
- Build the ResumeUploader component (drag-and-drop with file type validation)
- Implement PDF parsing with `pdf-parse`
- Implement DOCX text extraction with `mammoth`
- Create the upload API route (`/api/profile/upload`) that saves files to `storage/uploads/` and extracts text
- Store uploads in DB with extracted text
- Build the Upload page showing extracted text preview

**Phase 3 — Master Profile Building**
- Implement OpenRouter API client (`src/lib/openrouter.ts`)
- Build the profile builder (LLM: raw text → structured JSON)
- Build the profile merger (LLM: existing + new → merged)
- Create the Profile page with Markdown editor (left) and formatted preview (right)
- Store profiles in DB as both Markdown and JSON
- Add a "Rebuild Profile" button that re-processes all uploads

**Phase 4 — Style Extraction**
- Build the style extractor (`src/lib/style/extractor.ts`): unzip .docx with JSZip, parse XML with fast-xml-parser
- Implement XML parsers for styles.xml, theme1.xml, and document.xml
- Create the Style Reference page (`/style`) with upload zone (DOCX only)
- Build the StylePreview component showing extracted fonts, colors, spacing
- Create API routes for style extraction and saving
- Store extracted style as JSON in the StyleConfig DB table

**Phase 5 — Resume Tailoring & Generation**
- Build the tailor module (LLM: profile + JD → tailored JSON)
- Build the DOCX generator (`docx-builder.ts`) that reads ALL visual properties from TemplateConfig
- Create the 3 built-in template configs (modern.ts, classic.ts, minimal.ts)
- Add logic to convert ExtractedStyle → TemplateConfig for user custom styles
- Create the Generate page UI with JD input and template picker
- Implement the generation API route
- Store generations in DB with download paths

**Phase 6 — Download & Polish**
- Implement DOCX download endpoint with proper Content-Disposition headers
- Add PDF conversion (LibreOffice CLI or Puppeteer fallback)
- Add loading states and GenerationProgress component with step indicators
- Add error handling and validation throughout (Zod validation on all API inputs)
- Add toast notifications for success/error states (shadcn/ui toast)
- Handle edge cases: empty profile, missing style config, LLM returning invalid JSON (retry logic)
- Write README with setup instructions, environment variable documentation, and development workflow

### Important Technical Notes

1. **OpenRouter API format** — It's OpenAI-compatible. Use `choices[0].message.content` to get the response. You can also use the `openai` npm package with `baseURL: "https://openrouter.ai/api/v1"`.

2. **JSON from LLM** — Always strip markdown fences (```json ... ```) before parsing. Add try-catch with a retry on parse failure (re-prompt with "Your previous response was not valid JSON. Please output ONLY valid JSON with no preamble or markdown fences.").

3. **docx npm package** — Import from `docx`. Key classes: `Document`, `Packer`, `Paragraph`, `TextRun`, `Table`, `TableRow`, `TableCell`. Never use `\n` in text — always create separate Paragraph elements. Use `LevelFormat.BULLET` for bullet points, never unicode characters. Always set page size explicitly (US Letter: 12240 x 15840 DXA). Use `WidthType.DXA` for table widths, never percentage. Tables need both `columnWidths` and cell `width` set.

4. **Style extraction accuracy** — Not every .docx will have clean, extractable styles. Always merge extracted values with defaults. If a value can't be extracted (e.g., font returns null), fall back to the "Modern" template's values. Log what was and wasn't extracted for debugging.

5. **File size limits** — Set `bodyParser: { sizeLimit: '10mb' }` in API routes that handle file uploads.

6. **Streaming** — For the generation step, consider streaming the LLM response to show progress. OpenRouter supports streaming with `stream: true`.

7. **Master profile as Markdown** — The Markdown version is for human readability and LLM context. The JSON version is for the doc generator. Keep both in sync — when the user edits Markdown and saves, re-parse it to JSON (can use LLM for this if manual parsing is too brittle).

8. **Style reference vs content upload** — These are two SEPARATE flows. Content upload (for building the master profile) goes to `/profile/upload`. Style reference (for extracting visual properties) goes to `/style`. Make this distinction clear in the UI to avoid confusion.

9. **Error boundary** — Wrap the generate page in an error boundary. LLM calls can fail, and users should see a clear retry option, not a blank screen.

10. **Style reference accepts DOCX only** — PDF files don't contain extractable style XML. If a user tries to upload a PDF as a style reference, show a helpful message: "Style extraction requires a .docx file. If you only have a PDF, try one of our built-in templates instead."

Begin with Phase 1. Set up the project, install dependencies, and get auth working. Show me the commands and key files.

## PROMPT END