import { defineExtension, type ActionInput, type HostContext } from "@atat/api";

interface ReceiptFields {
  date: string;
  vendor: string;
  amount: string;
  summary: string;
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

export default defineExtension({
  actions: {
    async archive(input: ActionInput, ctx: HostContext) {
      const filePath = input.filePaths?.[0];
      let text = (input.text ?? "").trim();
      if (filePath && (!text || text === filePath)) {
        text = (await ctx.ocr(filePath)).trim();
      }
      if (!text) {
        throw new Error("No receipt text or readable file provided.");
      }

      const prompt = [
        "Extract invoice or receipt details from the text below.",
        'Return ONLY valid JSON: {"date":"YYYY-MM-DD","vendor":"short name","amount":"e.g. $49.00 or 128.00 CNY","summary":"one short line"}',
        "",
        text.slice(0, 8000),
      ].join("\n");

      const raw = await ctx.agent.ask(prompt, { timeoutMs: 45_000 });
      const fields = parseFields(raw);

      const fileName = `${sanitizeSlug(fields.date)}-${sanitizeSlug(fields.vendor)}.md`;
      const folder = typeof ctx.options.archiveFolder === "string" && ctx.options.archiveFolder.trim()
        ? ctx.options.archiveFolder.trim().replace(/\/+$/, "")
        : "";
      const targetPath = folder ? `${folder}/${fileName}` : fileName;

      const markdown = [
        `# ${fields.vendor} (${fields.date})`,
        "",
        `- **Date**: ${fields.date}`,
        `- **Vendor**: ${fields.vendor}`,
        `- **Amount**: ${fields.amount}`,
        filePath ? `- **Source**: \`${filePath}\`` : "",
        fields.summary ? `- **Summary**: ${fields.summary}` : "",
        "",
      ]
        .filter((line) => line !== "")
        .join("\n");

      await ctx.files.write(targetPath, { base64: encodeUTF8Base64(markdown) });
      ctx.notify(`Archived ${fields.vendor} · ${fields.amount}`);
      return JSON.stringify({
        archivedTo: targetPath,
        ...fields,
      });
    },
  },
});
