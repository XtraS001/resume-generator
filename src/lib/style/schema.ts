import { z } from "zod";

export const styleConfigSchema = z.object({
  bodyFont: z.string().default("Calibri"),
  headingFont: z.string().default("Calibri Light"),
  bodyFontSize: z.number().default(11),
  headingFontSize: z.number().default(16),
  lineSpacing: z.number().default(1.15),
  accentColor: z.string().default("#2E74B5"),
  textColor: z.string().default("#000000"),
  marginTop: z.number().default(1),
  marginBottom: z.number().default(1),
  marginLeft: z.number().default(1),
  marginRight: z.number().default(1),
  headingBold: z.boolean().default(true),
  headingUppercase: z.boolean().default(false),
  bulletStyle: z.string().default("\u2022"),
});

export type StyleConfig = z.infer<typeof styleConfigSchema>;

export const EMPTY_STYLE: StyleConfig = {
  bodyFont: "Calibri",
  headingFont: "Calibri Light",
  bodyFontSize: 11,
  headingFontSize: 16,
  lineSpacing: 1.15,
  accentColor: "#2E74B5",
  textColor: "#000000",
  marginTop: 1,
  marginBottom: 1,
  marginLeft: 1,
  marginRight: 1,
  headingBold: true,
  headingUppercase: false,
  bulletStyle: "\u2022",
};

export function parseStyleConfig(raw: unknown): StyleConfig {
  return styleConfigSchema.parse(raw);
}
