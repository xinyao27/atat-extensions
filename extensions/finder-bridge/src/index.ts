import { defineExtension, type ActionInput, type HostContext } from "@atat/api";

const FINDER_BUNDLE = "com.apple.finder";
const FILE_LIST_ROLES = new Set(["AXRow", "AXCell", "AXTextField", "AXStaticText"]);

function baseName(path: string): string {
  const parts = path.split("/");
  return parts[parts.length - 1] || path;
}

function looksLikeFilename(name: string): boolean {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 200) return false;
  // Filter out common Finder chrome labels (toolbar, sidebar counts, status bar).
  if (/^\d+\s+(items?|selected|项|个项目)/i.test(trimmed)) return false;
  return /\.[a-z0-9]{1,8}$/i.test(trimmed);
}

export default defineExtension({
  actions: {
    async suggestNames(input: ActionInput, ctx: HostContext) {
      let items = (input.filePaths ?? []).map(baseName).filter(Boolean);
      if (items.length === 0) {
        const seen = await ctx.app.see({ app: FINDER_BUNDLE });
        const fromElements = seen.elements
          .filter((el) => FILE_LIST_ROLES.has(el.role) && looksLikeFilename(el.name))
          .map((el) => el.name.trim());
        const fromLines = seen.textLines.filter(looksLikeFilename);
        items = [...new Set([...fromElements, ...fromLines])].slice(0, 25);
      }
      if (items.length === 0) {
        throw new Error("Select one or more files in Finder first.");
      }
      const isChinese = ctx.locale.toLowerCase().startsWith("zh");
      const prompt = isChinese
        ? `给下面这些文件名分别建议一个简洁、统一、无空格的规范文件名（保留原扩展名），每行输出「原名 -> 新名」：\n\n${items.join("\n")}`
        : `Suggest a clean, consistent kebab-case filename (keeping each extension) for each item below. Output one "old -> new" line per file:\n\n${items.join("\n")}`;
      return (await ctx.agent.ask(prompt, { timeoutMs: 30_000 })).trim();
    },

    async newFolder(_input: ActionInput, ctx: HostContext) {
      const done = await ctx.app.do({
        app: FINDER_BUNDLE,
        menu: "cmd+shift+n",
      });
      return JSON.stringify({
        created: true,
        tier: done.tier,
        detail: done.detail,
      });
    },
  },
});
