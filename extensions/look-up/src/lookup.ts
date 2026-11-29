// Pure logic for dictionary lookup, structured entry parsing, and speech language detection.

import type { ActionInput } from "@atat/api";

/// Matches `ExtensionDictionaryService.maximumTermLength` in AtAt.
export const MAXIMUM_TERM_LENGTH = 64;

export type DefineFn = (term: string) => Promise<string | null>;
export type OcrFn = (filePath: string) => Promise<string>;

export interface DictionarySense {
  /// The core meaning — rendered in primary high-contrast typography.
  definition: string;
  /// Optional supporting examples — rendered quieter beneath the definition.
  examples: string[];
}

export interface DictionarySection {
  /// Part of speech (e.g. "noun", "adjective", "名"), when the dictionary names one.
  partOfSpeech?: string;
  senses: DictionarySense[];
}

export interface ParsedDefinition {
  /// Display headword without duplication (prefers syllabified form like `ser·en·dip·i·ty`).
  headword: string;
  /// Pronunciation string without surrounding pipes (e.g. `/ˌserənˈdipədē/` or `píngguǒ`).
  phonetic?: string;
  /// Primary definition groups, ordered by part of speech.
  sections: DictionarySection[];
  /// Related phrases / idioms (`PHRASES`, `▸ …`), kept quiet.
  phrases: string[];
  /// Derivative word forms (`DERIVATIVES`), stripped of inline IPA noise.
  derivatives: string[];
  /// Etymology / origin note (`ORIGIN`), kept quiet in a secondary section.
  origin?: string;
}

export type LookupOutcome =
  | { status: "empty" }
  | { status: "too-long"; original: string }
  | { status: "not-found"; term: string }
  | {
      status: "found";
      term: string;
      matchedTerm: string;
      raw: string;
      parsed: ParsedDefinition;
      markdown: string;
    };

const ENGLISH_POS = [
  "noun",
  "verb",
  "adjective",
  "adverb",
  "pronoun",
  "preposition",
  "conjunction",
  "interjection",
  "exclamation",
  "determiner",
  "abbreviation",
  "prefix",
  "suffix",
] as const;

const ENGLISH_POS_PATTERN = ENGLISH_POS.join("|");

/// Strips surrounding whitespace and outer quotes/punctuation that are often dragged
/// along when double-clicking or highlighting a word in prose.
export function normalizeTerm(raw: string): string {
  const collapsed = raw.replace(/\s+/g, " ").trim();
  const stripped = collapsed.replace(
    /^[\s"'`“”‘’「」『』《》〈〉【】()[\]{}.,;:!?，。；：！？、]+|[\s"'`“”‘’「」『』《》〈〉【】()[\]{}.,;:!?，。；：！？、]+$/g,
    ""
  );
  return stripped.length > 0 ? stripped : collapsed;
}

/// Looks up a term in macOS Dictionary, trying the cleaned spelling and a lowercase
/// fallback before reporting not-found.
export async function lookupWord(raw: string, define: DefineFn): Promise<LookupOutcome> {
  const trimmed = raw.replace(/\s+/g, " ").trim();
  if (trimmed.length === 0) return { status: "empty" };

  const cleaned = normalizeTerm(trimmed);
  if (cleaned.length === 0) return { status: "empty" };
  if (cleaned.length > MAXIMUM_TERM_LENGTH) {
    return { status: "too-long", original: trimmed };
  }

  const candidates = [cleaned];
  const lowered = cleaned.toLowerCase();
  if (lowered !== cleaned) candidates.push(lowered);
  if (trimmed !== cleaned && trimmed.length <= MAXIMUM_TERM_LENGTH) {
    candidates.push(trimmed);
  }

  for (const candidate of candidates) {
    const entry = await define(candidate);
    if (entry && entry.trim().length > 0) {
      const normalized = entry.trim();
      const parsed = parseDefinition(normalized, cleaned);
      return {
        status: "found",
        term: cleaned,
        matchedTerm: candidate,
        raw: normalized,
        parsed,
        markdown: formatDefinition(normalized, cleaned),
      };
    }
  }

  return { status: "not-found", term: cleaned };
}

/// Parses Apple's flat plain-text dictionary entry into clear visual tiers:
/// headword + phonetic, primary meaning per part of speech, quiet examples,
/// and secondary reference notes (phrases, derivatives, origin).
export function parseDefinition(raw: string, fallbackTerm: string): ParsedDefinition {
  let body = raw.replace(/\r\n?/g, "\n").replace(/\s+/g, " ").trim();
  let headword = fallbackTerm;
  let phonetic: string | undefined;

  // 1. Extract header: `word sy·lla·bles | ipa | rest` (Oxford English & English-Chinese).
  const pipeHeader = body.match(/^([^|]{1,100}?)\s*\|\s*([^|]{1,140}?)\s*\|\s*(.+)$/);
  if (pipeHeader) {
    headword = cleanHeadword((pipeHeader[1] ?? "").trim(), fallbackTerm);
    phonetic = cleanPhonetic((pipeHeader[2] ?? "").trim());
    body = (pipeHeader[3] ?? "").trim();
  } else {
    // 2. Chinese dictionary header: `苹果 píngguǒ 名 ...` or `一石二鸟 yīshí-èrniǎo ...`
    const zhHeader = body.match(
      /^([\u3400-\u9fff]{1,16})\s+([a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü'-]+(?:\s+[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü'-]+)*)\s+(.+)$/
    );
    if (zhHeader) {
      headword = (zhHeader[1] ?? fallbackTerm).trim();
      phonetic = (zhHeader[2] ?? "").trim();
      body = (zhHeader[3] ?? "").trim();
    }
  }

  // 3. Peel off trailing reference sections (`ORIGIN`, `DERIVATIVES`, `PHRASES`) so they
  //    never crowd or compete with the core meaning.
  let origin: string | undefined;
  let derivativesRaw = "";
  let phrasesRaw = "";

  const originIdx = body.search(/\bORIGIN\s+/);
  if (originIdx >= 0) {
    origin = body.slice(originIdx).replace(/^ORIGIN\s+/, "").trim();
    body = body.slice(0, originIdx).trim();
  }

  const derivIdx = body.search(/\bDERIVATIVES\s+/);
  if (derivIdx >= 0) {
    derivativesRaw = body.slice(derivIdx).replace(/^DERIVATIVES\s+/, "").trim();
    body = body.slice(0, derivIdx).trim();
  }

  const phrasesIdx = body.search(/\bPHRASES\s+/);
  if (phrasesIdx >= 0) {
    phrasesRaw = body.slice(phrasesIdx).replace(/^PHRASES\s+/, "").trim();
    body = body.slice(0, phrasesIdx).trim();
  }

  // Extract inline `▸ ...` phrase examples (common in Oxford English-Chinese).
  const inlinePhrases: string[] = [];
  if (body.includes("▸")) {
    const parts = body.split("▸").map((p) => p.trim()).filter(Boolean);
    body = parts[0] ?? "";
    for (const phrase of parts.slice(1)) {
      inlinePhrases.push(phrase);
    }
  }

  const phrases = [
    ...splitPhrases(phrasesRaw),
    ...inlinePhrases,
  ];
  const derivatives = parseDerivatives(derivativesRaw);
  const sections = parseSections(body);

  return {
    headword,
    phonetic,
    sections,
    phrases,
    derivatives,
    origin: origin && origin.length > 0 ? origin : undefined,
  };
}

/// Removes duplicate headword prefix (`serendipity ser·en·dip·i·ty` → `ser·en·dip·i·ty`).
function cleanHeadword(rawHead: string, fallbackTerm: string): string {
  const cleaned = rawHead.replace(/\d+$/g, "").trim();
  if (!cleaned) return fallbackTerm;
  const tokens = cleaned.split(/\s+/);
  if (tokens.length === 2) {
    const first = (tokens[0] ?? "").toLowerCase();
    const secondPlain = (tokens[1] ?? "").replace(/[·•]/g, "").toLowerCase();
    if (first === secondPlain) {
      return tokens[1] ?? cleaned;
    }
  }
  return cleaned;
}

function cleanPhonetic(rawPhonetic: string): string | undefined {
  const trimmed = rawPhonetic.trim();
  if (!trimmed) return undefined;
  // Already labelled (e.g. `BrE ..., AmE ...`)
  if (/^(BrE|AmE|UK|US)\b/.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/") && trimmed.endsWith("/")) return trimmed;
  return `/${trimmed}/`;
}

function parseDerivatives(raw: string): string[] {
  if (!raw) return [];
  // Matches `ephemerality | əˌfem(ə)ˈralədē | noun` or plain words separated by commas/POS.
  const withPipes = [...raw.matchAll(/([A-Za-z][A-Za-z'-]*)\s*\|[^|]*\|(?:\s*(?:noun|verb|adjective|adverb))?/g)]
    .map((m) => (m[1] ?? "").trim())
    .filter(Boolean);
  if (withPipes.length > 0) return unique(withPipes);

  const plain = raw
    .split(/[,;]+/)
    .map((s) => s.replace(/\b(?:noun|verb|adjective|adverb)\b/g, "").trim())
    .filter((s) => s.length > 0 && s.length <= 40);
  return unique(plain);
}

function splitPhrases(raw: string): string[] {
  if (!raw) return [];
  return raw
    .split(/\s*[•▸]\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseSections(body: string): DictionarySection[] {
  if (!body) return [];

  // Check for Chinese POS prefix at start (e.g. `名 落叶乔木...` or `①动 ... ②动 ...`).
  const zhPos = body.match(/^(名|动|形|副|代|介|连|助|叹|拟声)\s+(.+)$/);
  if (zhPos) {
    return [
      {
        partOfSpeech: zhPos[1],
        senses: parseSenses((zhPos[2] ?? "").trim()),
      },
    ];
  }

  // Split English entries at part-of-speech boundaries:
  // start of string OR right after a sentence-ending `.` / `!` / `?` followed by a POS word.
  const boundary = new RegExp(
    `(?:^|(?<=[.!?])\\s+)\\b(${ENGLISH_POS_PATTERN})\\b\\s+`,
    "g"
  );
  const matches = [...body.matchAll(boundary)];
  if (matches.length === 0) {
    return [{ senses: parseSenses(body) }];
  }

  const sections: DictionarySection[] = [];
  const leading = body.slice(0, matches[0]?.index ?? 0).trim();
  if (leading) {
    sections.push({ senses: parseSenses(leading) });
  }

  for (let i = 0; i < matches.length; i += 1) {
    const match = matches[i];
    if (!match || match.index === undefined) continue;
    const pos = match[1];
    const start = match.index + match[0].length;
    const end = matches[i + 1]?.index ?? body.length;
    const chunk = body.slice(start, end).trim();
    if (chunk) {
      sections.push({
        partOfSpeech: pos,
        senses: parseSenses(chunk),
      });
    }
  }

  return sections.length > 0 ? sections : [{ senses: parseSenses(body) }];
}

function parseSenses(chunk: string): DictionarySense[] {
  // Split numbered/bulleted senses (`•`, `①②③...`, or `1 ... 2 ...`).
  let rawItems: string[];
  if (/[①②③④⑤⑥⑦⑧⑨⑩]/.test(chunk)) {
    rawItems = chunk
      .split(/\s*[①②③④⑤⑥⑦⑧⑨⑩]\s*/)
      .map((s) => s.trim())
      .filter(Boolean);
  } else if (chunk.includes("•")) {
    rawItems = chunk
      .split(/\s*•\s*/)
      .map((s) => s.trim())
      .filter(Boolean);
  } else if (/\b1\s+/.test(chunk) && /\s2\s+/.test(chunk)) {
    rawItems = chunk
      .split(/(?:^|\s)\d+\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
  } else {
    rawItems = [chunk];
  }

  return rawItems.map(splitDefinitionAndExamples).filter((s) => s.definition.length > 0);
}

/// Splits Oxford-style `definition: example 1 | example 2.` into the crisp core meaning
/// and subordinate examples so each tier can be rendered with clear visual contrast.
function splitDefinitionAndExamples(item: string): DictionarySense {
  const cleaned = item.trim();
  const colonIdx = cleaned.indexOf(": ");
  if (colonIdx > 8) {
    const defPart = cleaned.slice(0, colonIdx).trim();
    const rest = cleaned.slice(colonIdx + 2).trim();
    // Avoid splitting when the text before `:` is just a tiny label like `formal:`.
    if (rest.length > 0 && defPart.split(/\s+/).length >= 2) {
      const examples = rest
        .split(/\s*\|\s*/)
        .map((ex) => ex.replace(/\.$/, "").trim())
        .filter(Boolean);
      return {
        definition: capitalizeLead(ensurePeriod(defPart)),
        examples,
      };
    }
  }

  return {
    definition: capitalizeLead(cleaned),
    examples: [],
  };
}

function capitalizeLead(text: string): string {
  if (!text) return text;
  if (/^[a-z]/.test(text)) {
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  return text;
}

function ensurePeriod(text: string): string {
  if (!text) return text;
  if (/[.!?。！？]$/.test(text)) return text;
  return `${text}.`;
}

function unique(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

/// Produces a clean plain-Markdown summary for copy/favorites and smoke verification.
export function formatDefinition(raw: string, fallbackTerm = ""): string {
  const parsed = parseDefinition(raw, fallbackTerm);
  const lines: string[] = [];
  const head = parsed.phonetic
    ? `**${parsed.headword}** · \`${parsed.phonetic}\``
    : `**${parsed.headword}**`;
  lines.push(head);

  for (const section of parsed.sections) {
    if (section.partOfSpeech) {
      lines.push(`\n*${section.partOfSpeech}*`);
    }
    section.senses.forEach((sense, idx) => {
      const prefix = section.senses.length > 1 ? `${idx + 1}. ` : "";
      lines.push(`${prefix}${sense.definition}`);
      if (sense.examples.length > 0) {
        lines.push(`> ${sense.examples.map((e) => `“${e}”`).join(" · ")}`);
      }
    });
  }

  if (parsed.derivatives.length > 0) {
    lines.push(`\n**DERIVATIVES** ${parsed.derivatives.join(", ")}`);
  }
  if (parsed.origin) {
    lines.push(`\n**ORIGIN** ${parsed.origin}`);
  }
  return lines.join("\n").trim();
}

/// Chooses an appropriate speech synthesis locale from the text's dominant script so
/// Chinese, Japanese, Korean, and Latin passages are read by a matching voice.
export function detectSpeechLanguage(text: string): string | undefined {
  let kana = 0;
  let hangul = 0;
  let han = 0;
  let latin = 0;
  let cyrillic = 0;

  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if ((code >= 0x3040 && code <= 0x30ff) || (code >= 0x31f0 && code <= 0x31ff)) {
      kana += 1;
    } else if ((code >= 0xac00 && code <= 0xd7af) || (code >= 0x1100 && code <= 0x11ff)) {
      hangul += 1;
    } else if (
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x3400 && code <= 0x4dbf) ||
      (code >= 0x20000 && code <= 0x2ebef)
    ) {
      han += 1;
    } else if ((code >= 0x0041 && code <= 0x005a) || (code >= 0x0061 && code <= 0x007a)) {
      latin += 1;
    } else if (code >= 0x0400 && code <= 0x04ff) {
      cyrillic += 1;
    }
  }

  if (kana >= 2 || (kana > 0 && kana + han > latin)) return "ja-JP";
  if (hangul > 0 && hangul >= latin) return "ko-KR";
  if (han > 0 && han * 2 >= latin) return "zh-CN";
  if (cyrillic > 0 && cyrillic >= latin) return "ru-RU";
  if (latin > 0) return "en-US";
  return undefined;
}

/// Resolves the speech language from the user's setting, falling back to script detection.
export function resolveSpeechLanguage(
  text: string,
  configured: string | boolean | undefined
): string | undefined {
  if (typeof configured === "string" && configured.length > 0 && configured !== "auto") {
    return configured;
  }
  return detectSpeechLanguage(text);
}

/// Pulls readable text from a selection, clipboard entry, or captured image (via OCR).
export async function resolveTextForSpeech(
  input: Readonly<ActionInput>,
  ocr: OcrFn
): Promise<string> {
  const direct = (input.text ?? "").trim();
  if (direct.length > 0) return direct;
  const imagePath = input.filePaths?.[0];
  if (!imagePath) return "";
  try {
    return (await ocr(imagePath)).trim();
  } catch {
    return "";
  }
}
