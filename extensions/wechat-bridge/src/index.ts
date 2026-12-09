import { defineExtension, type ActionInput, type HostContext } from "@atat/api";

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

export default defineExtension({
  actions: {
    async readChat(_input: ActionInput, ctx: HostContext) {
      const seen = await ctx.app.see({ app: WECHAT_BUNDLE, ocr: true });
      const ocrLines = (seen.ocr ?? []).map((block) => block.text).filter(Boolean);
      const lines = seen.textLines.length > 0 ? seen.textLines : ocrLines;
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
      let transcript = (input.text ?? "").trim();
      if (!transcript) {
        const seen = await ctx.app.see({ app: WECHAT_BUNDLE, ocr: true });
        const ocrLines = (seen.ocr ?? []).map((block) => block.text).filter(Boolean);
        transcript = (seen.textLines.length > 0 ? seen.textLines : ocrLines)
          .slice(-30)
          .join("\n");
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
