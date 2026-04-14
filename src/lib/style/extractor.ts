import JSZip from "jszip";
import { XMLParser } from "fast-xml-parser";
import { EMPTY_STYLE, parseStyleConfig, type StyleConfig } from "./schema";

const parser = new XMLParser({
  ignoreAttributes: false,
  removeNSPrefix: true,
  parseAttributeValue: false,
});

export async function extractDocxStyle(buffer: Buffer): Promise<StyleConfig> {
  const zip = await JSZip.loadAsync(buffer);

  const stylesRaw = await zip.file("word/styles.xml")?.async("string");
  const documentRaw = await zip.file("word/document.xml")?.async("string");
  const themeRaw = await zip.file("word/theme/theme1.xml")?.async("string");

  if (!stylesRaw && !documentRaw) {
    throw new Error("DOCX is missing word/styles.xml and word/document.xml — not a valid Word document.");
  }

  const stylesDoc = stylesRaw ? safeParse(stylesRaw) : null;
  const documentDoc = documentRaw ? safeParse(documentRaw) : null;
  const themeDoc = themeRaw ? safeParse(themeRaw) : null;

  const docDefaults = stylesDoc?.styles?.docDefaults;
  const rPrDefault = docDefaults?.rPrDefault?.rPr;
  const pPrDefault = docDefaults?.pPrDefault?.pPr;

  const bodyFont =
    attr(rPrDefault?.rFonts, "ascii") ??
    attr(rPrDefault?.rFonts, "asciiTheme") ??
    EMPTY_STYLE.bodyFont;

  const bodyFontSize = halfPointToPoint(attr(rPrDefault?.sz, "val")) ?? EMPTY_STYLE.bodyFontSize;

  const textColorHex = attr(rPrDefault?.color, "val");
  const textColor = normalizeHex(textColorHex) ?? EMPTY_STYLE.textColor;

  const spacing = pPrDefault?.spacing;
  const lineVal = attr(spacing, "line");
  const lineRule = attr(spacing, "lineRule") ?? "auto";
  let lineSpacing = EMPTY_STYLE.lineSpacing;
  if (lineVal && lineRule === "auto") {
    const parsed = Number(lineVal) / 240;
    if (isFinite(parsed) && parsed > 0) {
      lineSpacing = Number(parsed.toFixed(2));
    }
  }

  const heading1 = findStyleById(stylesDoc, "Heading1");
  const heading1rPr = heading1?.rPr;

  const headingFont =
    attr(heading1rPr?.rFonts, "ascii") ??
    attr(heading1rPr?.rFonts, "asciiTheme") ??
    resolveMajorFont(themeDoc) ??
    EMPTY_STYLE.headingFont;

  const headingFontSize =
    halfPointToPoint(attr(heading1rPr?.sz, "val")) ?? EMPTY_STYLE.headingFontSize;

  const headingBold = heading1rPr?.b !== undefined;
  const headingCaps = heading1rPr?.caps !== undefined || heading1rPr?.smallCaps !== undefined;

  const headingColorHex = attr(heading1rPr?.color, "val");
  const headingColorResolved = resolveThemeColor(headingColorHex, attr(heading1rPr?.color, "themeColor"), themeDoc);
  const accentColor =
    headingColorResolved ??
    resolveAccentColor(themeDoc) ??
    EMPTY_STYLE.accentColor;

  const body = documentDoc?.document?.body;
  const sectPr = body?.sectPr;
  const pgMar = sectPr?.pgMar;
  const marginTop = twipsToInches(attr(pgMar, "top")) ?? EMPTY_STYLE.marginTop;
  const marginBottom = twipsToInches(attr(pgMar, "bottom")) ?? EMPTY_STYLE.marginBottom;
  const marginLeft = twipsToInches(attr(pgMar, "left")) ?? EMPTY_STYLE.marginLeft;
  const marginRight = twipsToInches(attr(pgMar, "right")) ?? EMPTY_STYLE.marginRight;

  const config: StyleConfig = {
    bodyFont,
    headingFont,
    bodyFontSize,
    headingFontSize,
    lineSpacing,
    accentColor,
    textColor,
    marginTop,
    marginBottom,
    marginLeft,
    marginRight,
    headingBold,
    headingUppercase: headingCaps,
    bulletStyle: EMPTY_STYLE.bulletStyle,
  };

  return parseStyleConfig(config);
}

function safeParse(xml: string): any | null {
  try {
    return parser.parse(xml);
  } catch {
    return null;
  }
}

function attr(node: any, name: string): string | undefined {
  if (!node || typeof node !== "object") return undefined;
  const v = node[`@_${name}`];
  return typeof v === "string" ? v : typeof v === "number" ? String(v) : undefined;
}

function halfPointToPoint(val: string | undefined): number | undefined {
  if (!val) return undefined;
  const n = Number(val);
  if (!isFinite(n) || n <= 0) return undefined;
  return n / 2;
}

function twipsToInches(val: string | undefined): number | undefined {
  if (!val) return undefined;
  const n = Number(val);
  if (!isFinite(n)) return undefined;
  return Number((n / 1440).toFixed(2));
}

function normalizeHex(val: string | undefined): string | undefined {
  if (!val) return undefined;
  const cleaned = val.trim().replace(/^#/, "");
  if (cleaned.toLowerCase() === "auto") return undefined;
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return undefined;
  return `#${cleaned.toUpperCase()}`;
}

function findStyleById(stylesDoc: any, id: string): any | null {
  const raw = stylesDoc?.styles?.style;
  if (!raw) return null;
  const arr = Array.isArray(raw) ? raw : [raw];
  return (
    arr.find(
      (s: any) =>
        s?.["@_styleId"] === id ||
        s?.["@_styleId"] === id.toLowerCase() ||
        s?.["@_styleId"] === "heading 1",
    ) ?? null
  );
}

function resolveAccentColor(themeDoc: any): string | undefined {
  const accent = themeDoc?.theme?.themeElements?.clrScheme?.accent1;
  const hex = attr(accent?.srgbClr, "val");
  return normalizeHex(hex);
}

function resolveMajorFont(themeDoc: any): string | undefined {
  const latin = themeDoc?.theme?.themeElements?.fontScheme?.majorFont?.latin;
  return attr(latin, "typeface");
}

function resolveThemeColor(
  directHex: string | undefined,
  themeColor: string | undefined,
  themeDoc: any,
): string | undefined {
  const direct = normalizeHex(directHex);
  if (direct) return direct;
  if (!themeColor) return undefined;
  const scheme = themeDoc?.theme?.themeElements?.clrScheme;
  if (!scheme) return undefined;
  const map: Record<string, string> = {
    accent1: "accent1",
    accent2: "accent2",
    accent3: "accent3",
    accent4: "accent4",
    accent5: "accent5",
    accent6: "accent6",
    text1: "dk1",
    text2: "dk2",
    background1: "lt1",
    background2: "lt2",
  };
  const key = map[themeColor];
  const node = key ? scheme[key] : undefined;
  return normalizeHex(attr(node?.srgbClr, "val"));
}
