import { defineExtension } from "@atat/api";
import type { ActionInput, ExtensionAction, ExtensionHooks, HostContext } from "@atat/api";
import { SHOW_IMAGE_TRANSLATION_SCRIPT, SHOW_TRANSLATION_SCRIPT } from "./cuecue";
import { strings } from "./text";

/** One member per hook declared in extension.json. */
const hooks: ExtensionHooks = {};

/** One member per action declared in extension.json that is not a URL template. */
const actions: Record<string, ExtensionAction> = {
  /** Opens a captured screenshot/image in CueCue's interactive image translation window,
   *  or hands selected/copied text straight to CueCue's floating translation popover. */
  translate: async (input: ActionInput, ctx: HostContext) => {
    const path = input.filePaths?.[0]?.trim() ?? "";
    if (path.length > 0) {
      try {
        await ctx.runAppleScript(SHOW_IMAGE_TRANSLATION_SCRIPT, path);
      } catch {
        ctx.notify(strings(ctx.locale).failed);
      }
      return;
    }

    const text = (input.text ?? "").trim();
    if (text.length > 0) {
      try {
        await ctx.runAppleScript(SHOW_TRANSLATION_SCRIPT, text);
      } catch {
        ctx.notify(strings(ctx.locale).failed);
      }
      return;
    }

    ctx.notify(strings(ctx.locale).empty);
  },
};

export default defineExtension({ hooks, actions });
