import { defineExtension, type ActionInput, type HostContext } from "@atat/api";

interface ReceiptFields {
  date: string;
  vendor: string;
  amount: string;
  summary: string;
}

interface ArchivedReceipt extends ReceiptFields {
  archivedTo: string;
  sourceFile?: string;
}

function encodeUTF8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary);
}

function sanitizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "receipt";
}

/** Deterministic 6-hex-char fingerprint so two same-day same-vendor receipts never overwrite each other. */
function shortHash(seed: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0").slice(0, 6);
}

function parseFields(raw: string): ReceiptFields {
  const stripped = raw.trim().replace(/^```(?:json)?\s*|\s*```$/gi, "").trim();
  try {
    const parsed = JSON.parse(stripped) as Partial<ReceiptFields>;
    return {
      date: String(parsed.date || "unknown-date").trim(),
      vendor: String(parsed.vendor || "unknown-vendor").trim(),
      amount: String(parsed.amount || "unknown").trim(),
      summary: String(parsed.summary || "").trim(),
    };
  } catch {
    return {
      date: "unknown-date",
      vendor: "receipt",
      amount: "unknown",
      summary: stripped.slice(0, 240),
    };
  }
}

async function archiveSingle(
  filePath: string | undefined,
  providedText: string,
  folder: string,
  ctx: HostContext
): Promise<ArchivedReceipt> {
  let text = providedText.trim();
  if (filePath && (!text || text === filePath)) {
    text = (await ctx.ocr(filePath)).trim();
  }
  if (!text) {
    throw new Error(filePath ? `Could not extract text from ${filePath}.` : "No receipt text or readable file provided.");
  }

  const prompt = [
    "Extract invoice or receipt details from the text below.",
    'Return ONLY valid JSON: {"date":"YYYY-MM-DD","vendor":"short name","amount":"e.g. $49.00 or 128.00 CNY","summary":"one short line"}',
    "",
    text.slice(0, 8000),
  ].join("\n");

  const raw = await ctx.agent.ask(prompt, { timeoutMs: 45_000 });
  const fields = parseFields(raw);

  const suffix = shortHash(`${filePath ?? ""}|${text.slice(0, 512)}`);
  const fileName = `${sanitizeSlug(fields.date)}-${sanitizeSlug(fields.vendor)}-${suffix}.md`;
  const targetPath = folder ? `${folder}/${fileName}` : fileName;

  const bullets = [
    `- **Date**: ${fields.date}`,
    `- **Vendor**: ${fields.vendor}`,
    `- **Amount**: ${fields.amount}`,
    filePath ? `- **Source**: \`${filePath}\`` : null,
    fields.summary ? `- **Summary**: ${fields.summary}` : null,
  ].filter((line): line is string => line !== null);

  const markdown = [`# ${fields.vendor} (${fields.date})`, "", ...bullets, ""].join("\n");

  await ctx.files.write(targetPath, { base64: encodeUTF8Base64(markdown) });
  return {
    archivedTo: targetPath,
    ...(filePath ? { sourceFile: filePath } : {}),
    ...fields,
  };
}

export default defineExtension({
  actions: {
    async archive(input: ActionInput, ctx: HostContext) {
      const folder = typeof ctx.options.archiveFolder === "string" && ctx.options.archiveFolder.trim()
        ? ctx.options.archiveFolder.trim().replace(/\/+$/, "")
        : "";
      const filePaths = (input.filePaths ?? []).map((p) => p.trim()).filter(Boolean);

      if (filePaths.length > 1) {
        const archived: ArchivedReceipt[] = [];
        for (const filePath of filePaths) {
          archived.push(await archiveSingle(filePath, "", folder, ctx));
        }
        ctx.notify(`Archived ${archived.length} receipts`);
        return JSON.stringify({ count: archived.length, archived });
      }

      const single = await archiveSingle(filePaths[0], input.text ?? "", folder, ctx);
      ctx.notify(`Archived ${single.vendor} · ${single.amount}`);
      return JSON.stringify(single);
    },
  },
});
