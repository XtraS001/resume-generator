import type { ResumeData } from "./schema";

export function resumeToMarkdown(data: ResumeData): string {
  const lines: string[] = [];

  if (data.name) lines.push(`# ${data.name}`);
  if (data.title) lines.push(`**${data.title}**`);

  const contactParts: string[] = [];
  if (data.contact.email) contactParts.push(data.contact.email);
  if (data.contact.phone) contactParts.push(data.contact.phone);
  if (data.contact.location) contactParts.push(data.contact.location);
  if (data.contact.linkedin) contactParts.push(data.contact.linkedin);
  if (data.contact.github) contactParts.push(data.contact.github);
  if (contactParts.length > 0) lines.push(contactParts.join(" · "));

  if (data.summary) {
    lines.push("", "## Summary", "", data.summary);
  }

  const skillCategories = Object.entries(data.skills);
  if (skillCategories.length > 0) {
    lines.push("", "## Skills", "");
    for (const [cat, skills] of skillCategories) {
      lines.push(`- **${cat}:** ${skills}`);
    }
  }

  if (data.experiences.length > 0) {
    lines.push("", "## Experience", "");
    for (const exp of data.experiences) {
      lines.push(`### ${exp.company} — ${exp.title}`);
      const meta = [exp.dates, exp.location].filter(Boolean).join(" · ");
      if (meta) lines.push(`*${meta}*`);
      lines.push("");
      for (const bullet of exp.bullets) {
        lines.push(`- ${bullet}`);
      }
      lines.push("");
    }
  }

  if (data.education.length > 0) {
    lines.push("## Education", "");
    for (const edu of data.education) {
      lines.push(`### ${edu.degree} — ${edu.school}`);
      const meta = [edu.dates, edu.location].filter(Boolean).join(" · ");
      if (meta) lines.push(`*${meta}*`);
      if (edu.details) lines.push("", edu.details);
      lines.push("");
    }
  }

  if (data.certifications && data.certifications.length > 0) {
    lines.push("## Certifications", "");
    for (const cert of data.certifications) {
      lines.push(`- ${cert}`);
    }
    lines.push("");
  }

  if (data.projects && data.projects.length > 0) {
    lines.push("## Projects", "");
    for (const proj of data.projects) {
      const header = proj.link ? `[${proj.name}](${proj.link})` : proj.name;
      lines.push(`### ${header}`);
      lines.push("", proj.description, "");
    }
  }

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}
