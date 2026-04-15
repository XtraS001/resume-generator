import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  ExternalHyperlink,
  HeadingLevel,
  AlignmentType,
  BorderStyle,
} from "docx";
import type { ResumeData } from "@/lib/profile/schema";
import type { StyleConfig } from "@/lib/style/schema";

const INCH_TO_TWIP = 1440;

export async function renderResumeDocx(
  resume: ResumeData,
  style: StyleConfig,
): Promise<Buffer> {
  const halfPt = (pt: number) => Math.round(pt * 2);
  const bodyHalfPt = halfPt(style.bodyFontSize);
  const headingHalfPt = halfPt(style.headingFontSize);
  const sectionHalfPt = halfPt(Math.max(style.bodyFontSize + 1, style.headingFontSize * 0.7));
  const accent = stripHash(style.accentColor);
  const text = stripHash(style.textColor);
  const lineTwip = Math.round(style.lineSpacing * 240);

  const children: Paragraph[] = [];

  children.push(
    new Paragraph({
      alignment: AlignmentType.LEFT,
      spacing: { after: 60, line: lineTwip },
      children: [
        new TextRun({
          text: resume.name || "Your Name",
          bold: true,
          size: headingHalfPt,
          color: accent,
          font: style.headingFont,
          allCaps: style.headingUppercase,
        }),
      ],
    }),
  );

  if (resume.title) {
    children.push(
      new Paragraph({
        spacing: { after: 80, line: lineTwip },
        children: [
          new TextRun({
            text: resume.title,
            italics: true,
            size: bodyHalfPt,
            color: text,
            font: style.bodyFont,
          }),
        ],
      }),
    );
  }

  const contactParts: (string | { label: string; href: string })[] = [];
  if (resume.contact.email) contactParts.push(resume.contact.email);
  if (resume.contact.phone) contactParts.push(resume.contact.phone);
  if (resume.contact.location) contactParts.push(resume.contact.location);
  if (resume.contact.linkedin)
    contactParts.push({ label: "LinkedIn", href: ensureUrl(resume.contact.linkedin) });
  if (resume.contact.github)
    contactParts.push({ label: "GitHub", href: ensureUrl(resume.contact.github) });

  if (contactParts.length > 0) {
    const runs: (TextRun | ExternalHyperlink)[] = [];
    contactParts.forEach((part, i) => {
      if (i > 0) {
        runs.push(
          new TextRun({
            text: "  |  ",
            size: bodyHalfPt,
            color: text,
            font: style.bodyFont,
          }),
        );
      }
      if (typeof part === "string") {
        runs.push(
          new TextRun({
            text: part,
            size: bodyHalfPt,
            color: text,
            font: style.bodyFont,
          }),
        );
      } else {
        runs.push(
          new ExternalHyperlink({
            link: part.href,
            children: [
              new TextRun({
                text: part.label,
                size: bodyHalfPt,
                color: accent,
                font: style.bodyFont,
                underline: {},
              }),
            ],
          }),
        );
      }
    });
    children.push(
      new Paragraph({
        spacing: { after: 200, line: lineTwip },
        children: runs,
      }),
    );
  }

  if (resume.summary) {
    children.push(
      sectionHeading("Summary", style, sectionHalfPt, accent),
      new Paragraph({
        spacing: { after: 160, line: lineTwip },
        children: [
          new TextRun({
            text: resume.summary,
            size: bodyHalfPt,
            color: text,
            font: style.bodyFont,
          }),
        ],
      }),
    );
  }

  const skillCategories = Object.entries(resume.skills ?? {}).filter(
    ([, v]) => typeof v === "string" && v.trim().length > 0,
  );
  if (skillCategories.length > 0) {
    children.push(sectionHeading("Skills", style, sectionHalfPt, accent));
    for (const [category, value] of skillCategories) {
      children.push(
        new Paragraph({
          spacing: { after: 60, line: lineTwip },
          children: [
            new TextRun({
              text: `${category}: `,
              bold: true,
              size: bodyHalfPt,
              color: text,
              font: style.bodyFont,
            }),
            new TextRun({
              text: value,
              size: bodyHalfPt,
              color: text,
              font: style.bodyFont,
            }),
          ],
        }),
      );
    }
    children.push(spacer());
  }

  if (resume.experiences.length > 0) {
    children.push(sectionHeading("Experience", style, sectionHalfPt, accent));
    for (const exp of resume.experiences) {
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 20, line: lineTwip },
          children: [
            new TextRun({
              text: exp.title,
              bold: true,
              size: bodyHalfPt,
              color: text,
              font: style.bodyFont,
            }),
            new TextRun({
              text: exp.company ? ` — ${exp.company}` : "",
              size: bodyHalfPt,
              color: text,
              font: style.bodyFont,
            }),
          ],
        }),
        new Paragraph({
          spacing: { after: 60, line: lineTwip },
          children: [
            new TextRun({
              text: [exp.location, exp.dates].filter(Boolean).join("  |  "),
              italics: true,
              size: bodyHalfPt,
              color: text,
              font: style.bodyFont,
            }),
          ],
        }),
      );
      for (const bullet of exp.bullets) {
        children.push(
          new Paragraph({
            spacing: { after: 40, line: lineTwip },
            indent: { left: 360, hanging: 180 },
            children: [
              new TextRun({
                text: `${style.bulletStyle}  ${bullet}`,
                size: bodyHalfPt,
                color: text,
                font: style.bodyFont,
              }),
            ],
          }),
        );
      }
    }
    children.push(spacer());
  }

  if (resume.education.length > 0) {
    children.push(sectionHeading("Education", style, sectionHalfPt, accent));
    for (const edu of resume.education) {
      children.push(
        new Paragraph({
          spacing: { after: 20, line: lineTwip },
          children: [
            new TextRun({
              text: edu.degree,
              bold: true,
              size: bodyHalfPt,
              color: text,
              font: style.bodyFont,
            }),
            new TextRun({
              text: edu.school ? ` — ${edu.school}` : "",
              size: bodyHalfPt,
              color: text,
              font: style.bodyFont,
            }),
          ],
        }),
        new Paragraph({
          spacing: { after: 80, line: lineTwip },
          children: [
            new TextRun({
              text: [edu.location, edu.dates].filter(Boolean).join("  |  "),
              italics: true,
              size: bodyHalfPt,
              color: text,
              font: style.bodyFont,
            }),
          ],
        }),
      );
      if (edu.details) {
        children.push(
          new Paragraph({
            spacing: { after: 60, line: lineTwip },
            children: [
              new TextRun({
                text: edu.details,
                size: bodyHalfPt,
                color: text,
                font: style.bodyFont,
              }),
            ],
          }),
        );
      }
    }
    children.push(spacer());
  }

  if (resume.certifications && resume.certifications.length > 0) {
    children.push(sectionHeading("Certifications", style, sectionHalfPt, accent));
    for (const cert of resume.certifications) {
      children.push(
        new Paragraph({
          spacing: { after: 40, line: lineTwip },
          indent: { left: 360, hanging: 180 },
          children: [
            new TextRun({
              text: `${style.bulletStyle}  ${cert}`,
              size: bodyHalfPt,
              color: text,
              font: style.bodyFont,
            }),
          ],
        }),
      );
    }
    children.push(spacer());
  }

  if (resume.projects && resume.projects.length > 0) {
    children.push(sectionHeading("Projects", style, sectionHalfPt, accent));
    for (const project of resume.projects) {
      children.push(
        new Paragraph({
          spacing: { after: 20, line: lineTwip },
          children: [
            new TextRun({
              text: project.name,
              bold: true,
              size: bodyHalfPt,
              color: text,
              font: style.bodyFont,
            }),
            project.link
              ? new TextRun({
                  text: ` (${project.link})`,
                  size: bodyHalfPt,
                  color: accent,
                  font: style.bodyFont,
                })
              : new TextRun({ text: "" }),
          ],
        }),
        new Paragraph({
          spacing: { after: 80, line: lineTwip },
          children: [
            new TextRun({
              text: project.description,
              size: bodyHalfPt,
              color: text,
              font: style.bodyFont,
            }),
          ],
        }),
      );
    }
  }

  const doc = new Document({
    creator: "Resume AI",
    title: `${resume.name || "Resume"} — Tailored`,
    styles: {
      default: {
        document: {
          run: {
            font: style.bodyFont,
            size: bodyHalfPt,
            color: text,
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: Math.round(style.marginTop * INCH_TO_TWIP),
              bottom: Math.round(style.marginBottom * INCH_TO_TWIP),
              left: Math.round(style.marginLeft * INCH_TO_TWIP),
              right: Math.round(style.marginRight * INCH_TO_TWIP),
            },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}

function sectionHeading(
  label: string,
  style: StyleConfig,
  sizeHalfPt: number,
  accent: string,
): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 120, after: 60 },
    border: {
      bottom: {
        color: accent,
        space: 2,
        style: BorderStyle.SINGLE,
        size: 6,
      },
    },
    children: [
      new TextRun({
        text: label,
        bold: style.headingBold,
        size: sizeHalfPt,
        color: accent,
        font: style.headingFont,
        allCaps: style.headingUppercase,
      }),
    ],
  });
}

function spacer(): Paragraph {
  return new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: "" })] });
}

function stripHash(hex: string): string {
  return hex.replace(/^#/, "").toUpperCase();
}

function ensureUrl(value: string): string {
  if (/^https?:\/\//i.test(value)) return value;
  return `https://${value.replace(/^\/+/, "")}`;
}
