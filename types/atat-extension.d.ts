// Type declarations for a extension's hooks, actions and host context.
//
// Transcribed from the manifest and Host API sections of AtAt's extension specification and
// checked against the public `@atat/api` contract. This temporary declaration mirror keeps
// the extensions monorepo buildable before the first npm publication; it is removed as soon
// as the package is available from the registry.

declare module "@atat/api" {
  import type { ComponentType } from "react";
  // -------------------------------------------------------------- host context

  export interface FetchInit {
    method?: string;
    headers?: Record<string, string>;
    body?: string | { base64: string };
    /** Default 30s, ceiling 120s. */
    timeoutMs?: number;
  }

  export interface FetchResponse {
    status: number;
    headers: Record<string, string>;
    text(): Promise<string>;
    json(): Promise<unknown>;
  }

  export interface DirectoryEntry {
    name: string;
    isDirectory: boolean;
    /**
     * When the entry last changed, as ISO 8601 with the Mac's own offset
     * (`2026-08-24T01:15:00+08:00`). Absent when the file system does not say.
     */
    modifiedAt?: string;
  }

  /**
   * One result from `files.search`, the host's index over a granted directory.
   *
   * `path` is absolute and inside the directory that was searched. `snippet` is the passage
   * around the match, taken from the file itself. `score` orders the results and nothing else:
   * the host's ranking is hybrid and its scale is not a contract.
   */
  export interface FileSearchHit {
    path: string;
    snippet: string;
    score: number;
  }

  /**
   * Injected into every hook and action call. Absent capabilities are not missing
   * properties — they are calls that reject, naming the entitlement they need.
   */
  export interface HostContext {
    extension: { identifier: string; version: string };
    locale: string;
    /** Secret-typed options are absent by construction. A folder option's value is a path. */
    options: Record<string, string | boolean>;

    storage: {
      get(key: string): Promise<unknown | null>;
      set(key: string, value: unknown): Promise<void>;
      remove(key: string): Promise<void>;
    };

    /** Entitlement: `secrets`. */
    secrets: {
      get(key: string): Promise<string | null>;
      set(key: string, value: string): Promise<void>;
    };

    /** Entitlement: `network`. HTTPS, plus plain HTTP to the loopback host. */
    fetch(url: string, init?: FetchInit): Promise<FetchResponse>;

    sources: SourcesAPI;
    clipboard: { copy(text: string): Promise<void> };
    /** Adds a text Favorite in Clipboard History, attributed to AtAt. No entitlement. */
    favorites: { add(text: string): Promise<void> };
    paste(text: string): Promise<void>;
    notify(message: string): void;
    progress(message: string, fraction?: number): void;

    /**
     * A relative path resolves inside the extension's own data directory. An absolute one has
     * to be a path this call was handed, or one inside a folder the user granted through a
     * `folder` option — `remove` and `search` accept only the latter, and `list` accepts it
     * plus the directories the manifest's `reads` named. `read` is the widest of the four;
     * nothing writes anywhere but a granted folder and this call's own output path.
     *
     * `write` creates the directories on the way to the file, so a extension's own layout inside
     * a granted folder comes into being on first write.
     */
    files: {
      read(path: string): Promise<{ base64: string }>;
      write(path: string, data: { base64: string }): Promise<void>;
      list(dirPath: string): Promise<DirectoryEntry[]>;
      /**
       * Moves the file to the Trash, which is the only undo a delete has. `trashed` is false
       * when the file could not go there and was deleted outright — say so before promising
       * a user they can get it back.
       */
      remove(path: string): Promise<{ trashed: boolean }>;
      /**
       * The host's own index over a granted directory: markdown and text, recursive, lexical
       * and semantic together. It is the way a extension searches its files — a JavaScript
       * sandbox cannot build an index, and reading a folder to grep it is not one either.
       */
      search(
        dirPath: string,
        query: string,
        opts?: { limit?: number; mode?: "hybrid" | "keyword" }
      ): Promise<FileSearchHit[]>;
      /**
       * The directories one `reads` declaration found on this Mac: wildcard segments
       * expanded against the disk, anything that is not there left out. An empty array is
       * how a extension learns another app is not installed, without listing the folder
       * above it — and the only paths in it are ones `read` and `list` will accept.
       */
      roots(identifier: string): Promise<string[]>;
    };

    ocr(filePath: string): Promise<string>;

    /**
     * Entitlement: `translation`. Apple's on-device translation. The language pair has to be
     * downloaded on this Mac already; a pair that is not rejects instead of offering the
     * download. Resolves with the translated text and the language it ran from.
     */
    translate(
      text: string,
      options: { target: string; source?: string; timeoutMs?: number }
    ): Promise<{ text: string; source: string }>;

    /**
     * Reads text aloud with the Mac's own voice, choosing a voice for `language` when one is
     * installed. No entitlement: it is local and as harmless as `notify`. Resolves when the
     * utterance finishes or is stopped, so a button can toggle on the same promise.
     */
    speak(text: string, options?: { language?: string }): Promise<void>;
    /** Stops whatever `speak` is reading, if anything. No entitlement. */
    stopSpeaking(): Promise<void>;
    /**
     * The entry the Mac's own dictionaries have for a word or short phrase, as one
     * plain-text paragraph, or `null`. Offline; no entitlement; ≤ 64 characters.
     */
    define(text: string): Promise<string | null>;

    /** Entitlement: `automation`. */
    openUrl(url: string): Promise<void>;
    /** Entitlement: `automation`. */
    runShortcut(name: string, input?: string): Promise<string | null>;
    /**
     * Entitlement: `automation`. The same script the Text Selection AppleScript action takes:
     * with `input`, the host calls the script's `on atatSelection(selectedText)` handler with
     * it; without, the script runs top to bottom. Resolves with the script's result as text.
     * Source is capped at 64 KB, and a script that never returns cannot be cancelled.
     */
    runAppleScript(source: string, input?: string): Promise<string | null>;

    /** Entitlement: `agent`. Ten calls a minute, per extension. `skill` names one of the user's
     * installed skills (`~/.agents/skills/<name>`); the host expands it for whichever agent
     * answers, and rejects when no such skill is installed.
     */
    agent: {
      ask(prompt: string, opts?: { timeoutMs?: number; skill?: string }): Promise<string>;
    };

    /**
     * Scoped macOS app inspection and control routed through AtAt's `AppControlKernel`.
     * - `see` requires `app.read` (or `app.control`).
     * - `do` requires `app.control` AND a non-empty `appScope` in `extension.json`.
     * Destructive or external actions (Send, Delete, Quit, Return) automatically pause for
     * user confirmation in AtAt's native Liquid Glass bar; password fields are hard-refused.
     */
    app: {
      see(options?: AppSeeOptions): Promise<AppSeeResult>;
      do(options: AppDoOptions): Promise<AppDoResult>;
    };

    /**
     * Entitlement: `tasksRead`. Redacted snapshot of AtAt's foreground and background tasks.
     */
    tasks: {
      list(opts?: { includeIdle?: boolean; includeRemote?: boolean }): Promise<unknown>;
    };

    /** Open or configure AtAt's 3D Agent Town window. */
    town: {
      open(patch?: { season?: string; weather?: string; timeOfDay?: string; demo?: boolean }): Promise<void>;
      configure(patch: { season?: string; weather?: string; timeOfDay?: string; demo?: boolean }): Promise<void>;
    };

    log(message: string): void;
  }

  export interface AppSeeOptions {
    app?: string;
    menu?: boolean;
    ocr?: boolean;
    screenshot?: boolean;
  }

  export interface AppElementInfo {
    ref: string;
    role: string;
    name: string;
    frame: { x: number; y: number; width: number; height: number };
  }

  export interface AppMenuItemInfo {
    path: string;
    title: string;
    shortcut?: string;
    enabled: boolean;
  }

  export interface AppOCRBlock {
    text: string;
    frame: { x: number; y: number; width: number; height: number };
  }

  export interface AppSeeResult {
    snapshotId: string;
    app: string;
    bundleId: string;
    pid: number;
    window: { x: number; y: number; width: number; height: number };
    elapsedMs: number;
    textLines: string[];
    elements: AppElementInfo[];
    menu?: AppMenuItemInfo[];
    ocr?: AppOCRBlock[];
    screenshot?: string;
  }

  export interface AppDoOptions {
    app?: string;
    snapshotId?: string;
    background?: boolean;
    menu?: string;
    press?: string;
    focus?: string;
    select?: string;
    set?: string;
    value?: string;
    paste?: string;
    restoreClipboard?: boolean;
    key?: string;
    click?: { x: number; y: number };
    clickText?: string;
    count?: number;
  }

  export interface AppDoResult {
    app: string;
    bundleId: string;
    tier: string;
    action: string;
    detail: string;
    elapsedMs: number;
  }

  // -------------------------------------------------------------------- hooks

  export interface ContextItemSnapshot {
    id: string;
    /** `"screenshot" | "selection" | "clipboard" | … | "extension"`. */
    source: string;
    text?: string;
    filePaths?: string[];
    label?: string;
  }

  export interface ContextAssembledInput {
    prompt: string;
    items: ContextItemSnapshot[];
    interactionSource: string;
  }

  /** Exactly one of `text` and `filePaths`; both or neither and the host drops the item. */
  export interface ExtensionContextItem {
    label: string;
    text?: string;
    filePaths?: string[];
  }

  export interface PromptSection {
    /** `[a-z0-9-]{1,32}`. At most four per extension per call, 16000 characters together. */
    name: string;
    content: string;
  }

  export interface ContextAssembledResult {
    addItems?: ExtensionContextItem[];
    removeItemIDs?: string[];
    promptSections?: PromptSection[];
    /**
     * Say this interaction should not be sent. The user is always offered a way past it —
     * a wrong block must not be able to break the entry point — and the reason is shown.
     */
    block?: { reason: string };
  }

  export interface ResponseInput {
    prompt: string;
    /** Truncated to 32000 characters by the host. */
    responseText: string;
    items: ContextItemSnapshot[];
    interactionSource: string;
  }

  /**
   * What the extension is told while the user types, for one inline suggestion. A snapshot
   * of what the suggestion already uses, never a handle to read more through.
   */
  export interface SuggestionContextInput {
    app: { name?: string; bundleID?: string };
    window?: string;
    /** The focused field as one sentence: role, label and placeholder. */
    field?: string;
    pageURL?: string;
    /** At most the last 500 UTF-16 units before the cursor. */
    textBeforeCursor: string;
    /** At most the first 200 UTF-16 units after it. */
    textAfterCursor: string;
    /** The language detected in the field, which is not always the system's. */
    language?: string;
  }

  /**
   * Only the first non-empty section is used, trimmed to 1,500 characters. A `name` is
   * ignored: the host names the block after the extension.
   */
  export interface SuggestionContextResult {
    promptSections?: { content: string }[];
  }

  export interface ClipboardIngestInput {
    text?: string;
    html?: string;
    fileURLs?: string[];
    imagePath?: string;
    sourceBundleID?: string;
    regexMatches?: string[];
  }

  export interface ClipboardIngestResult {
    action?: "keep" | "ignore";
    text?: string;
    html?: string;
    title?: string;
  }

  export interface CaptureInput {
    filePath: string;
    outputPath: string;
    kind: "screenshot";
    sourceFrame?: { x: number; y: number; width: number; height: number };
    ocrText?: string;
  }

  export interface CaptureResult {
    action?: "keep" | "replace";
  }

  // ------------------------------------------------------------------ actions

  export type Surface =
    | "selectionBar"
    | "clipboardHistory"
    | "captureQuickAccess"
    | "smartBar"
    | "automation";

  export interface ActionInput {
    surface: Surface;
    text?: string;
    filePaths?: string[];
    sourceBundleID?: string;
    sourceURL?: string;
    workingDirectory?: string;
    regexMatches?: string[];
    /** `["command", "option", "shift", "control"]`, in that order. */
    modifiers: string[];
  }

  // ------------------------------------------------------------------ exports

  export interface ExtensionHooks {
    clipboardIngest?: (
      input: ClipboardIngestInput,
      ctx: HostContext
    ) => Promise<ClipboardIngestResult | void>;
    capture?: (input: CaptureInput, ctx: HostContext) => Promise<CaptureResult | void>;
    contextAssembled?: (
      input: ContextAssembledInput,
      ctx: HostContext
    ) => Promise<ContextAssembledResult | void>;
    response?: (input: ResponseInput, ctx: HostContext) => Promise<void>;
    /** Runs on every pause in typing with a 150 ms budget; `agent.ask` is refused here. */
    suggestionContext?: (
      input: SuggestionContextInput,
      ctx: HostContext
    ) => Promise<SuggestionContextResult | void>;
    /** Fires when AtAt's foreground or background task state changes (requires `tasksRead`). */
    activityChanged?: (input: unknown, ctx: HostContext) => Promise<void>;
  }

  /** A string return goes to the action's `after` route; `void` means it handled itself. */
  export type ExtensionAction = (
    input: ActionInput,
    ctx: HostContext
  ) => Promise<string | void>;

  /**
   * The props every view component receives, whatever opened it.
   *
   * `input` is a read-only snapshot — frozen on the JavaScript side, and never updated
   * while the view is open — and `entry` names the place that opened it (`"settings"`,
   * `"selectionBar"`, `"clipboardHistory"`, `"captureQuickAccess"`). An action's view
   * receives `ViewProps<ActionInput>`. A component that needs no input can ignore both.
   */
  export interface ViewProps<Input = unknown> {
    readonly input: Readonly<Input>;
    readonly entry: string;
  }

  /**
   * A view action: the manifest declares `view: "<identifier>"` on the action and
   * `views: [{ identifier }]` at the root, and the host mounts the component when the
   * button is clicked. `url`, a JS action handler and a view are mutually exclusive.
   */
  export interface ExtensionDefinition {
    hooks?: ExtensionHooks;
    actions?: Record<string, ExtensionAction>;
    // Each view declares its own narrower input type; the host entry that mounts it is the
    // one that knows which shape it passes.
    views?: Record<string, ComponentType<ViewProps<any>>>;
  }

  export function defineExtension<Definition extends ExtensionDefinition>(
    extension: Definition
  ): Definition;
}
