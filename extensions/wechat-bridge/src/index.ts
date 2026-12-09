import { defineExtension, type ActionInput, type AppSeeResult, type HostContext } from "@atat/api";

const WECHAT_BUNDLE = "com.tencent.xinWeChat";

interface ReplyChoice {
  title: string;
  text: string;
}

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced?.[1] ? fenced[1].trim() : trimmed;
}

function parseChoices(raw: string): ReplyChoice[] | null {
  try {
    const parsed = JSON.parse(stripCodeFences(raw)) as { choices?: unknown };
    if (!Array.isArray(parsed.choices)) return null;
    const valid = parsed.choices.filter(
      (item): item is ReplyChoice =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as ReplyChoice).title === "string" &&
        typeof (item as ReplyChoice).text === "string" &&
        (item as ReplyChoice).title.trim().length > 0 &&
        (item as ReplyChoice).text.trim().length > 0
    );
    return valid.length > 0 ? valid.slice(0, 4) : null;
  } catch {
    return null;
  }
}

async function inspectWeChat(ctx: HostContext): Promise<{ seen: AppSeeResult; lines: string[] }> {
  let seen: AppSeeResult;
  try {
    seen = await ctx.app.see({ app: WECHAT_BUNDLE, ocr: true });
  } catch {
    // Screen Recording may not be granted yet; fall back cleanly to Accessibility-only reading.
    seen = await ctx.app.see({ app: WECHAT_BUNDLE, ocr: false });
  }
  const axLines = (seen.textLines ?? []).map((line) => line.trim()).filter(Boolean);
  const ocrLines = (seen.ocr ?? []).map((block) => block.text.trim()).filter(Boolean);
  // WeChat often exposes sparse window chrome in AX while the conversation body lives in pixels;
  // prefer OCR when AX has fewer than 3 lines and OCR found richer content.
  const lines = axLines.length >= 3 || ocrLines.length === 0 ? axLines : ocrLines;
  return { seen, lines };
}

export default defineExtension({
  actions: {
    async readChat(_input: ActionInput, ctx: HostContext) {
      const { seen, lines } = await inspectWeChat(ctx);
      return JSON.stringify({
        app: seen.app,
        bundleId: seen.bundleId,
        lines: lines.slice(-40),
        elapsedMs: seen.elapsedMs,
      });
    },

    async draftReply(input: ActionInput, ctx: HostContext) {
      const text = (input.text ?? "").trim();
      if (!text) {
        throw new Error("Provide reply text via --input");
      }
      // Best-effort focus on WeChat's message input box before pasting so text lands in the composer.
      try {
        const seen = await ctx.app.see({ app: WECHAT_BUNDLE, ocr: false });
        const composer = seen.elements.find(
          (el) => el.role === "AXTextArea" || el.role === "AXTextField"
        );
        if (composer) {
          await ctx.app.do({
            app: WECHAT_BUNDLE,
            snapshotId: seen.snapshotId,
            focus: composer.ref,
          });
        }
      } catch {
        // Proceed to paste even if AX does not expose the input box explicitly.
      }
      const done = await ctx.app.do({
        app: WECHAT_BUNDLE,
        paste: text,
        restoreClipboard: true,
      });
      return JSON.stringify({
        drafted: true,
        tier: done.tier,
        detail: done.detail,
      });
    },

    async smartReply(input: ActionInput, ctx: HostContext) {
      let transcript = "";
      // On SmartBar, always read the live WeChat conversation first so stale clipboard fallback
      // text never hijacks the reply suggestions.
      if (input.surface === "smartBar") {
        try {
          const { lines } = await inspectWeChat(ctx);
          transcript = lines.slice(-30).join("\n").trim();
        } catch {
          transcript = "";
        }
        if (!transcript) {
          transcript = (input.text ?? "").trim();
        }
      } else {
        transcript = (input.text ?? "").trim();
        if (!transcript) {
          const { lines } = await inspectWeChat(ctx);
          transcript = lines.slice(-30).join("\n").trim();
        }
      }
      if (!transcript) {
        throw new Error("Open a WeChat conversation first.");
      }

      const isChinese = ctx.locale.toLowerCase().startsWith("zh") || /[\u4e00-\u9fff]/.test(transcript);
      const prompt = isChinese
        ? [
            "根据下面这段微信聊天记录，帮我拟 3 条可以直接发送的自然回复（不要像客服或 AI，不要感叹号堆砌，口语简短真实）。",
            '只输出合法 JSON，格式严格为：{"choices":[{"title":"轻松自然","text":"..."},{"title":"简短直接","text":"..."},{"title":"礼貌稳妥","text":"..."}]}',
            "",
            transcript,
          ].join("\n")
        : [
            "Based on this WeChat conversation, draft 3 natural, concise replies a real person would send (no corporate phrasing).",
            'Return ONLY valid JSON: {"choices":[{"title":"Casual","text":"..."},{"title":"Direct","text":"..."},{"title":"Polite","text":"..."}]}',
            "",
            transcript,
          ].join("\n");

      const raw = await ctx.agent.ask(prompt, { timeoutMs: 45_000 });
      const choices = parseChoices(raw);
      return choices ? JSON.stringify({ choices }) : stripCodeFences(raw);
    },
  },
});
