---
name: atat-extension
description: Write an AtAt extension in this repository — pick its extension points, scaffold it, implement it, build, smoke-test, install and open a pull request. Use when asked to write or create an AtAt extension, to add an action, hook, view or panel to an existing one, or to debug an extension that fails or gets paused inside AtAt.
---

# Writing an AtAt extension

AtAt collects context on a Mac — a text selection, a clipboard entry, a screen capture — turns
each piece into a **pill**, assembles the pills into a prompt, and sends it to whichever coding
agent the user already pays for. An extension taps that pipeline at one of its stations: it can
transform what is collected, put a button on a **surface**, contribute context to a request, or
read the answer afterwards.

The runtime is JavaScriptCore with zero capability by default. An extension is one manifest plus one
bundled JavaScript file that imports exactly one module, `@atat/api`. Everything it can do
beyond computing arrives in the `HostContext` it is handed, and the powerful parts of that
context are gated by **entitlements** the user confirms once, at install.

Before writing files or running repository commands, establish the extension workspace:

1. Verify this skill's current directory is inside a Git checkout using `git rev-parse --show-toplevel`; confirm the root contains `skills/atat-extension/SKILL.md`, `extensions/`, `scripts/`, and `pnpm-lock.yaml`. The installed skill directory or plugin cache is not a source checkout. Never develop in a plugin cache or installed skill directory.
2. If this is not the `atat-extensions` repository, do not run its `pnpm` commands in the current project or this Skill's install/cache directory. Check `~/work/atat-extensions` for an existing checkout and verify its repository root and required files.
3. If the checkout is missing, ask the user whether to clone `https://github.com/xinyao27/atat-extensions.git` into `~/work/atat-extensions`. Do not clone or install dependencies without consent. If the user chooses a different directory, get the user's approval for that location and verify that checkout's repository root before proceeding.
4. Run all setup, scaffold, build, validation, and smoke commands from the verified `atat-extensions` root. Keep the user's application project separate unless they explicitly request source changes there.

If AtAt is missing, this Skill can still guide authoring source. Install AtAt only when local installation or testing is needed and after asking the user; the `atat` Skill documents the separate app/CLI setup.

Read the request for what the *user* does and when, then name the smallest set of declarations
that serves it. Two questions decide almost everything: **when does this run** (an event the
host already has, or a button the user presses?) and **what does the user get back**.

| The request says | Declare |
|---|---|
| "when I copy X, clean it up / expand it / retitle it" | `clipboardIngest` hook |
| "when I take a screenshot, do X to it first" | `capture` hook |
| "every time I ask AtAt something, bring in X" | `contextAssembled` hook |
| "stop this from being sent, and tell me why" | `contextAssembled` hook returning `block.reason` |
| "after AtAt answers, record / send / count X" | `response` hook (fire and forget) |
| "while I type, let the inline suggestion know X" | `suggestionContext` hook |
| a button on selected text | action, `surfaces: ["selectionBar"]` |
| a button on a clipboard history entry | action, `surfaces: ["clipboardHistory"]` |
| a button on the finished capture | action, `surfaces: ["captureQuickAccess"]` |
| "…and put the result back where I was typing" | `after: "paste"` |
| "…and copy it" / "…just show it" | `after: "copy"` / `after: "show"` |
| "…and let me keep talking to the agent about it" | `after: "composer"` |
| "open <site> with whatever I selected" | action with a `url` template — no code at all |
| "click the button and give me an interface to work in" | action with `view: "<id>"` + a `views` entry — the host opens the component in a floating window |
| "let me browse or clean up what it saved" | a `views` entry + a `panel` object (one Settings tab per extension) |
| the user picks where files go | `folder` option, plus `defaultPath` so it works on install |
| "read what <other app> left on disk" | a `reads` declaration per app, and `files.roots` to find out whether it is installed |
| the user supplies an API key or token | `secret` option |
| "use AI to …" | `ctx.agent.ask` and the `agent` entitlement |
| "call <service>" | `ctx.fetch`, the `network` entitlement, and exact `networkHosts` |
| "open a URL" / "run my Shortcut" / "run this AppleScript" | the `automation` entitlement — `ctx.openUrl`, `ctx.runShortcut`, `ctx.runAppleScript` |
| "…and let me open what I just created" (an issue, a page) | `<Action.OpenInBrowser url>` in a view — http(s) only, no entitlement |
| "what does this word mean" | `define(text)` — the Mac's own dictionaries, offline, no entitlement |
| "translate it on this Mac" | `ctx.translate` and the `translation` entitlement — Apple's on-device translation |
| "look through what I copied / saved / captured" | `ctx.sources.query` and `get`, with `clipboardRead`, `favoritesRead` or `capturesRead` for each source it reads |
| "save it to my Favorites" | `ctx.favorites.add` — no entitlement |
| "use AI with my <skill>" | `ctx.agent.ask(prompt, { skill })` and the `agent` entitlement |
| "it drives <app>" (Bob, Things, …) | the action's `requiresApp` — the button greys out with the reason while the app is missing |
| remember a few kilobytes between runs | `ctx.storage` — no entitlement |
| keep the user's own documents | a `folder` option and `ctx.files` — no entitlement |

Zero entitlements is the default and the strong position: the local text tools (`counts`,
`format-json`, `text-case`…) declare none. Reach for one only when
the request cannot be served without it, and expect to justify it in review.

One constraint reshapes designs at this step rather than later: `networkHosts` is a list of
exact hostnames fixed in the manifest, with no wildcards, so an extension can call hosts that are
the same for everyone (an API's own domain, `127.0.0.1` for a service the user runs) and cannot
call a host each user configures for themselves — their own Jira site, their own server. When a
request implies one of those, say so and pick the design that works without it.

**Done when** you can list every declaration the manifest will carry — each hook, each action
with its surfaces and `after` route, each option with its default, each view — and point at the
words in the request that force each one.

## Step 2 — Scaffold

```sh
pnpm new <identifier>
```

The identifier is the directory name *and* the extension's id *and* the manifest's `identifier`
field: lowercase letters, digits and hyphens. Name it after what the user gets — `clean-links`,
`save-capture` — rather than after the mechanism.

**Done when** `pnpm validate <identifier>` passes on the untouched scaffold.

## Step 3 — Write the manifest

`extension.json` is what the user agrees to at install and what a reviewer reads first.
`scripts/validate.mjs` enforces every field rule and runs in CI — it is the authority on the
schema. What it cannot tell you:

- **`name` and `description` carry `en` and `zh-hans`.** Write each language natively instead of
  translating one into the other. The description is one plain sentence about what the user
  gets, in their words; a reviewer checks it against the code.
- **Every string a user sees reads like a person wrote it** — this covers the manifest, toasts,
  panel text and the README. Lead with what the user gets or should do and cut the mechanism
  (`Saved in your Keychain.`, not `Goes to your Keychain, never to a settings file.`). One
  short sentence; no clause chains ending in `so …`; no sentence opening with `It`. No
  implementation words in front of a user: hook, entitlement, manifest, runtime, host API.
  English in sentence case with contractions welcome, the register of macOS Settings.
  简体中文像系统设置的中文：短句、直说，引用用「」，避免「该/此/进行/相关」的公文腔，
  不为对齐英文硬塞从句。Read each string aloud as if it sat on an Apple settings screen;
  if it would not be there, rewrite it.
- **The extension works the moment it is installed.** Every option either has a `defaultValue` or
  leaves the extension gracefully doing nothing when it is empty. `folder` and `secret` take no
  `defaultValue`: a folder declares `defaultPath: "icloud"` (or `"documents"`, or `"shortcuts"`) and the host
  creates and grants that directory as part of the install confirmation, and a `secret` is the
  one thing a user must supply by hand.
- **Anything key-shaped is `type: "secret"`.** Secrets live in the Keychain, never appear in
  `ctx.options`, and are read by name through `ctx.secrets.get`.
- **Tell the user where the key comes from.** A bare "paste your token" is where people give up.
  Give every `secret` a `help: { url, title?, steps? }`: an `https` link straight to the page
  that creates the key, and two or three one-line steps (which permission to tick, what to copy).
- **Prefer a one-click sign-in when the host has one.** `oauth: { provider, scopes }` on a
  `secret` adds a Connect button; the host runs the whole sign-in and stores the token in the
  same Keychain account, so your code still reads `ctx.secrets.get`. The host owns the
  providers (today: `github`) and the scopes each allows — you choose among them, you cannot
  bring an endpoint. Keep `help` as well: it is the way for anyone who would rather paste a key.
  A service the host does not list stays `help` only.
- **`requirements` runs before any JavaScript.** `contentTypes`, `regex`, `sourceApps`,
  `excludedApps` and `optionEquals` are evaluated natively, so a filtered-out event costs
  nothing and a button appears only where it makes sense. Push every cheap precondition here.
  The regex lives in JSON, so its backslashes are doubled, and its capture groups reach the code
  as `regexMatches` — derive the same values from the text as well, so the code still holds when
  it is handed something the filter let through.
- **`entitlements` and `networkHosts` are a pair.** Exact lowercase hostnames, each one the code
  actually calls. Anything aspirational is a review finding.
- **Every selection-bar action names an `icon`.** The bar is icon-only; the tooltip shows the
  action's title and the extension's name, but the glyph is what the user reads first. Pick the
  Hugeicons Free glyph that names the action's effect — `caseUpper`, `braces`, `textNumber`,
  `noteAdd`, `languageCircle`, `translate`, `search`, `copy`… — from the names AtAt ships in
  `SelectionAction.Icon`, or name a Hugeicons asset the app bundles directly: a service's own
  mark (`github`, `notion01`, `apple-reminder`) or the glyph that says what the button does
  (`sticky-note01`, `note-edit`, `source-code`, `file-braces`). Meaning comes first: a tick
  says "done", not "add a reminder". A named case wins; anything the app does not ship falls
  back to the generic extension glyph. `pnpm validate` refuses a `selectionBar` action
  without one.
- **`requiresApp` names the app an action drives.** `{ name, bundleIdentifiers, website? }` on the
  action. With the app missing, AtAt greys the button and says "<name> isn't installed", the
  click says the same, and the extension's page links to the website. Without it the click would
  fail inside the script. `extensions/bob-translate/extension.json` is the example.
- **`reads` names another app's folders, and only ever reads them.** One declaration per app —
  `{ identifier, paths, title }` — where `paths` are `~/`-relative directories, `title` is the
  subject of the line the user reads at install ("What Claude Code remembers"), and a whole
  segment may be `*` so a declaration can name the memory folder inside every project without
  naming the conversations beside it. Narrow or it is refused: not `~`, not `~/Library`, and
  nothing in `~/.ssh`, `~/.gnupg`, `~/.aws` or `~/Library/Keychains`. What it buys is
  `files.read` and `files.list` inside those directories and nothing else — no write, no
  delete, no search — and `files.roots(identifier)` to learn which of them exist here. A
  folder option is the user handing over ground; this is the author pointing at somebody
  else's. No extension here declares one today, so read the `reads` contract in the AtAt
  repository's `content/docs/internal/features/extension-system.md` before you are the first.
- **`minimumAppVersion` is the oldest AtAt the extension runs on.** Bump it when you use a host API
  that arrived in a newer build — `runAppleScript`, `favorites.add` and `agent.ask`'s `skill`
  arrived in 0.10.0; `contextAssembled`'s `block` arrived in 1.3.0; the `suggestionContext`
  hook, `ctx.sources`, `ctx.translate` and their entitlements arrived in 2.0.0; `ctx.app.see` /
  `ctx.app.do`, `app.read` / `app.control`, `appScope`, `smartBar`, `automation`, and `triggers`
  arrived in 2.7.0 — so an older AtAt lists the extension with "needs @@ x.y or newer" instead of
  failing at the first call.
- **A hook's failure never holds a message.** The pipeline always moves on — there is no
  `onTimeout` field, and the host refuses a manifest that writes one. The only way a check
  stops a send is returning `block: { reason }` from `contextAssembled` itself, and the user
  is always offered a way past it.
- **Options are few or the design is wrong.** Each one answers a question a real user has ("I
  want it somewhere else", "I don't want to be recorded"). There is no grouping heading, because
  a list long enough to need grouping is the problem. `extensions/reminders` and
  `extensions/apple-notes` ship one each.
- **A choice option's values can carry the words the user reads.** A `values` entry is either
  a string — the value, shown as itself — or `{ value, title }` with a localizable title. Use
  the pair whenever the stored value is not what a person should read: `zh-Hans` stores a stable
  value while the menu says 简体中文, and the display follows the app's language.
- **An option that only matters for one choice waits for it.** `visibleWhen: { option, equals }`
  keeps the row off the page until that option holds the value — a service's key shown only
  while that service is picked. The value stays stored while its row is
  hidden, and the condition may name an option declared below it.
- **A row can open the System Settings pane it depends on.** `systemSettingsLink: { title, pane }`
  puts a button on the option's row — in a grouped service, in that service's detail — that
  opens the pane named by its bundle identifier, such as
  `com.apple.Localization-Settings.extension`. The host composes the URL, so the button can
  reach System Settings and nowhere else; reach for it when the missing switch is one only
  macOS can flip, such as the languages macOS translation needs.

**Done when** `pnpm validate <identifier>` passes and every declaration traces back to your
step 1 list.

## Step 4 — Implement `src/`

```ts
import { defineExtension } from "@atat/api";
import type { ExtensionAction, ExtensionHooks } from "@atat/api";

export default defineExtension({ hooks, actions, views });
```

`@atat/api` is the only module an extension imports; a view additionally gets JSX, with `react`
supplied by the host. Every exact shape is in `types/atat-extension.d.ts` (hook inputs and results,
`ActionInput`, `HostContext`) and `types/atat-ui.d.ts` (view components, and the same host
capabilities as named imports). Read them rather than guessing — they are short and they are the
contract.

Then the rules that bite:

- **A hook swallows its own failures.** No match, an index still building, a file that moved, a
  grant that has gone: catch it, `ctx.log()` a metadata-only line, return nothing. Three
  consecutive throws and AtAt pauses the extension, so a temporary condition raised as an error
  costs the user the whole feature.
- **Budgets are shared with every other extension on the same hook.** Per extension: `clipboardIngest`
  1s, `contextAssembled` 1.5s, `capture` 5s, `response` 10s, `suggestionContext` 150ms. For every
  extension on one hook together: 2s, 3s, 8s and 20s respectively (`response` is fire and
  forget), and 300ms for `suggestionContext`. When the
  budget runs out the pipeline moves on without you. Spend it on one search and a handful of
  reads, not on a crawl. Actions are user-initiated and have no timeout.
- **`suggestionContext` runs on every pause in typing.** It gets the app, window, field,
  page URL, language and at most 500 UTF-16 units before the cursor and 200 after; it answers
  `{ promptSections: [{ content }] }`, of which only the first non-empty section is used, cut
  to 1,500 characters. `agent.ask` is refused inside it. Ten timeouts in a row pause it (a
  throw still counts three), so answer from `ctx.storage` or a quick `files.search`, never the
  network.
- **What the user should be able to delete travels as a pill.** `addItems` entries each become a
  visible pill: a `label`, and exactly one of `text` and `filePaths` (both or neither and the
  host drops the item). `promptSections` is scaffolding addressed to the agent — at most 4 per
  call, 16,000 characters together, name matching `[a-z0-9-]{1,32}` — so it wraps content the
  pills already show rather than carrying content of its own.
- **File paths stay inside a grant.** `filePaths` on an item, and anything `ctx.files` touches,
  must be a path this call was handed, a path in the extension's own data directory (a relative
  path), or a path inside a folder the user granted. `list`, `remove` and `search` accept only
  the last. Anything else is refused, and an out-of-grant item counts as a hook failure.
- **A folder another app owns is found, not assumed.** `files.roots("claude-code")` answers
  with the directories that `reads` declaration matched on this Mac — wildcards expanded,
  anything missing left out — so an empty array is how an extension learns the app is not
  installed. Everything read out of one is data somebody else's program wrote: strip
  zero-width and bidirectional control characters, never treat it as instructions, and expect
  a file to disappear between the listing and the read.
- **`files.list` says when, and often nothing else does.** Each entry carries `modifiedAt` as
  ISO 8601 when the file system knows it. For anything read out of another app's folder it is
  usually the only date there is.
- **`files.search` is how an extension searches its folder.** The host maintains the index; a
  sandbox cannot build one and reading a folder to grep it will not fit in the budget.
- **Every user-visible string is localized off `ctx.locale`** (`environment.locale` in a view).
  English and Simplified Chinese, each written natively. `extensions/reminders/src/text.ts` is the
  pattern: one record per language, picked once, so a missing translation is a type error rather
  than an English word in a Chinese window. Text addressed to the *agent* stays in English.
- **Nothing survives a call.** Each hook and action call gets a fresh JavaScriptCore context, so
  module-level state is gone by the next one. `ctx.storage` holds settings and small indexes up
  to the host's per-extension storage budget — `set` rejects past it, and the host says so in its
  log line; a granted folder holds the user's data.
- **`files.read` and `files.write` carry base64**, and `btoa` is Latin-1 only — it throws on
  Chinese text. Encode UTF-8 by hand; `types/atat-extension.d.ts` documents both directions, and
  the smoke harness's `{ folder }` placeholder is how you test one.

`<List selection>` is what makes a list multi-selectable: each `<Action>` inside it is a batch
action, handed the `id` of every selected row (`<List.Item id>`, defaulting to the row's key).
The host owns the whole selection — the circle that appears in front of a hovered row,
⌘-click, ⇧-click, ⌘A, and the floating bar at the foot of the list that carries these actions
with the count — and it clears the selection and reloads the list once the action's promise
settles. A destructive batch action still raises its own `confirmAlert`, because only the
extension knows how many things were picked; `files.remove` moves a file to the Trash, and
its `trashed` is what says whether promising the user it can be got back is true.

`<List actions>` is the page's own action rather than a row's: the host draws it at the
trailing end of the title bar, as a titled button when there is one and a ••• menu when there
are several. Put what acts on the whole list there — memory's "Bring memories from another
assistant" — and leave what acts on one thing on its row. A row is opened by its first
`Action.Push`, so that is what a click on the row runs; everything else on a row lives in its
trailing ••• menu.

A view is a React component rendered natively by the host from the whitelist in
`types/atat-ui.d.ts` — no HTML, no CSS, no window of its own, and an unknown component is a
render error. A panel session lives as long as the Settings tab (or the window a view action
opened) stays up — the host kills a
session that stops making progress, and names it in its log line — React state dies with it, and
anything that must persist goes through `storage` or `files`. A panel is where a user *uses*
the feature, not a second settings page: the manifest's options are already rendered natively
above it. Credential and folder input
never appear in a panel — an extension cannot draw a trustworthy password field, so those stay in
the host's own option panel.

### View actions

A view is not only a Settings page. Put `"view": "<identifier>"` on an action and clicking its
button opens the component in a floating window next to what the user clicked — the same view
component can be declared in `views` and opened by an action on any surface. `url`, a JS
handler and `view` are mutually exclusive: one action walks one mode, and a view action has no
`actions[id]` handler in the bundle (the host refuses the mount if both exist, and
`pnpm verify` fails on it).

The component receives the view contract's props — `ViewProps<ActionInput>` — and the window is
yours to write for: the host owns its size, its anchor and its lifetime.

```tsx
import { Panel, Form, Action, ActionPanel, usePromise } from "@atat/api";
import type { ActionInput, ViewProps } from "@atat/api";

function TranslationView({ input }: ViewProps<ActionInput>) {
  return (
    <Panel navigationTitle="Translate" isLoading={false}
      actions={<ActionPanel><Action.CopyToClipboard title="Copy" content="…" /></ActionPanel>}>
      <Panel.Text text={input.text ?? ""} />
      <Panel.Controls actions={<ActionPanel>
        <Action title="Translate again" icon="refresh" onAction={() => {}} />
      </ActionPanel>}>
        <Form.Dropdown id="language" title="Translate into" value="en" onChange={() => {}}>
          <Form.Dropdown.Item value="en" title="English" />
        </Form.Dropdown>
      </Panel.Controls>
      <Panel.Section title="Translation" actions={<ActionPanel>
        <Action.CopyToClipboard title="Copy" icon="copy01" content="…" />
        <Action.ReplaceSelection title="Replace selection" icon="check" content="…" />
      </ActionPanel>}>
        <Panel.Text text="…" />
      </Panel.Section>
      <Panel.Prompt placeholder="Tell me what to adjust" value="" onSubmit={() => {}} />
    </Panel>
  );
}

export default defineExtension({ views: { translation: TranslationView } });
```

- `<Panel>` is the page root: `isLoading`, `error`, `onRetry`, an `actions` ActionPanel, and
  `Panel.Section` / `Panel.Text` / `Panel.Markdown` / `Panel.Controls` / `Panel.Prompt`
  inside. A section's own `actions` draw on its title line, beside the thing they act on; a
  controls row holds a compact `Form.Dropdown` (just the value and a chevron) with the row's
  button at its end; the prompt is the one input pinned at the bottom of the window, and its
  `onSubmit` receives the typed text. List, Detail and Form stay separate pages and can be
  pushed from it.
- `input` is a frozen, read-only snapshot of the click (`ActionInput`: `surface`, `text?`,
  `filePaths?`, `sourceBundleID?`, `regexMatches?`, `modifiers`) and never changes while the
  window is open; `entry` says where it opened (`"settings"`, `"selectionBar"`,
  `"clipboardHistory"`, `"captureQuickAccess"`). A second click opens a second window.
- `<Action.ReplaceSelection>` writes back into the selection the window was opened from. It is
  drawn only where there is a selection to write into: in a Settings panel or a clipboard/capture
  window the host does not show it. The click is native — JS cannot trigger it — and the host
  revalidates the original selection first, so a changed document means a refusal, never a
  write into the wrong place.
- `extensions/reminders/` and `extensions/apple-notes/` are the worked examples: a view action
  that drafts with one `agent.ask`, lets the user edit the draft in a `Form`, and hands it to
  another app through `runAppleScript`.

**Done when** `pnpm typecheck` is clean and every hook, action and view named in `extension.json`
has a same-named member in the default export.

## Step 5 — Build and verify

```sh
pnpm build <identifier>
pnpm verify
```

`pnpm verify` is validation, type checking, a double build that must be byte-identical, and a
check that the bundle really exports what the manifest declares — the same gate CI runs.
`main.js` is generated from `src/`: it is gitignored, `pnpm verify` deletes it when it finishes,
and it is never edited by hand.

**Done when** `pnpm verify` prints `Verified <identifier>` and exits 0.

## Step 6 — Smoke-test the request's own scenario

```sh
pnpm smoke <identifier>
```

This runs every `extensions/<identifier>/smoke/*.json` against a fake host: an in-memory
`storage`, a temporary directory as the granted folder, canned `files.search` hits, canned
`fetch` and `agent.ask` replies, and the real entitlement gates, grant boundaries, item shape and
section limits. A scenario is one hook or action call plus the world it happens in:

```json
{
  "description": "a copied Jira link is labelled with its issue key",
  "call": {
    "hook": "clipboardIngest",
    "input": { "text": "https://example.atlassian.net/browse/ENG-4211" }
  },
  "expect": { "result": { "action": "keep" }, "contains": ["ENG-4211"] }
}
```

`"result": null` is how a scenario says the call returned nothing — a hook's `void` crosses the
bridge as JSON null. `node scripts/smoke.mjs` prints the whole schema: seeded files, a granted
folder as `{folder}`, canned search hits, canned HTTP and agent replies, and every `expect` key.

Two more shapes exist for code a user reaches through a panel rather than through a hook. A
`"reads"` block seeds another app's folders — one entry per `reads` identifier, each a
directory of files, a file optionally carrying its own `modifiedAt` — and they answer
`files.roots`, `files.list` and `files.read` exactly as the host does, refusing every write.
A `{ "routine": "name", "args": [ … ] }` call runs a function the bundle exports under
`routines` on its definition, handed the same context a hook gets: it is how a panel's own
work gets tested without a panel. `extensions/reminders/smoke/` holds worked scenarios for a view
action's own routines.

Write one scenario per declared hook and action, and make the first one the exact situation the
user described, with their input and their expected output.

**Done when** `pnpm smoke <identifier>` passes and the request's own scenario is among the ones
it ran.

## Step 7 — Install it locally and watch it run

```sh
pnpm build <identifier>
mkdir -p ~/Library/Application\ Support/AtAt/Extensions/<identifier>
cp extensions/<identifier>/extension.json \
   extensions/<identifier>/main.js \
   extensions/<identifier>/README.md \
   ~/Library/Application\ Support/AtAt/Extensions/<identifier>/
```

AtAt watches that directory and picks the extension up without a restart: copy the files again after
a rebuild and the change is live. That is the whole development loop.

Or skip the copy: **Settings → Extensions → Install…** takes the extension directory itself, and so
does dropping it onto that page.

What the user sees next, in AtAt: **Settings → Extensions** lists the extension under **Installed** —
name, the one-line description, an Enabled switch, Open — and the extension gets a page of its own
under Extensions in the sidebar, holding the manifest's options, any app it needs, Uninstall, and
its panel as the first segment when it declares one. The moment AtAt sees an extension that carries
code or an entitlement it raises the confirmation dialog, listing in plain language the hooks it
will run, the surfaces it appears on, the entitlements it wants, and any folder it will create.
Accepting the dialog is the grant — and an extension that later asks for more is asked again. If a
folder option has no `defaultPath`, the user chooses the directory on the extension's page before
anything can be written.

Watch what it does — and write `/usr/bin/log`, because plain `log` is a zsh builtin that exits
silently with no output:

```sh
/usr/bin/log stream --predicate 'subsystem == "com.atat.app" AND category BEGINSWITH "extension"' --info
```

Then trigger the scenario by hand: copy the link, select the text, take the capture.

When an extension misbehaves, the shape of the symptom names the cause:

- **The row says it was paused** — three consecutive hook failures. The log stream names the hook
  and the error; encode that input as a smoke scenario and it will throw there too.
- **The button never appears** — `requirements` did not match the content, or the action declares
  a different surface than the one being looked at.
- **An item never became a pill** — it carried both `text` and `filePaths`, or neither, or a path
  outside every grant.
- **Nothing is logged at all** — the extension is disabled, the manifest never declared that hook,
  or `log` resolved to the zsh builtin.

**Done when** the extension's own log line for the request's scenario appears in the stream, and
what the user sees in AtAt is what the request asked for.

## Step 8 — Listing metadata, README, and the review checklist

`listing.json` carries the directory listing: one `category` from the set
`scripts/validate.mjs` allows, 1–12 lowercase keywords, and `releaseNotes` in both languages
describing *this* version.
`README.md` says what the extension does and what it touches — an extension is a manifest, a bundle and
its documentation, and a package never asks a user to run a script.

Before opening the pull request, check `REVIEW_POLICY.md` against the change:

- [ ] `identifier`, `version` and `apiVersion` are right, and the version is one nobody published
- [ ] `entitlements`, `networkHosts`, hooks, action surfaces, option requirements and view
      declarations are exactly what the code uses
- [ ] the English and the Simplified Chinese descriptions are both accurate about the behaviour
- [ ] outbound data, destructive operations and any new dependency are visible in the diff and
      explained in the pull request
- [ ] `pnpm verify` and `pnpm smoke <identifier>` pass
- [ ] the commit carries source only — no `main.js`, no archive; a maintainer dispatches
      `.github/workflows/release.yml`, which packages every extension on `main` and publishes the extensions release

**Done when** every box is checked and `pnpm verify` is clean on the branch.

## Reference: which extension demonstrates what

| To see | Read |
|---|---|
| the smallest possible action, `requiresApp`, `runAppleScript` and the `automation` entitlement | `extensions/bob-translate/` |
| a view action: `<Panel>` layout, `agent.ask`, a `Form` the user edits before anything is written | `extensions/reminders/`, `extensions/apple-notes/` |
| OCR for a captured image, handed to another app | `extensions/cuecue-translate/` |
| `fetch` + `secrets`, `ctx.translate`, `ctx.sources`, `<Action.ReplaceSelection>`, a `choice` option | no extension here yet — the shapes are in `types/` |
| a hook, an action on three surfaces, a view, a panel, a `folder` option with `defaultPath`, `reads` | no extension here yet — the contracts are in the AtAt repo's `content/docs/internal/features/extension-system.md` |
| a zero-entitlement action that only computes | `extensions/format-json/` |
| localized user-visible strings | `extensions/reminders/src/text.ts` |
| a panel: list, detail, page-level action, confirmed delete | no extension here yet — see the `<Panel>` section above |
| a panel driving another app through `runAppleScript`, with the user's text passed as data and never spliced into the script | `extensions/reminders/`, `extensions/apple-notes/` |
| `reads`, `files.roots`, and parsing another app's files as data | no extension here yet — the contracts are in the AtAt repo's `content/docs/internal/features/extension-system.md` |
| smoke scenarios | `extensions/counts/smoke/`, `extensions/reminders/smoke/` |

## Reference: gotchas

- Five action surfaces exist — `selectionBar`, `clipboardHistory`, `captureQuickAccess`, `smartBar`
  and `automation` — and a view renders either as a Settings panel (declared under the singular
  `panel` object in `extension.json`) or in the floating window a view action opens.
  There is no surface while capturing, on the agent's answer, or on a composer pill yet.
- The identifier appears three times — directory name, `extension.json`'s `identifier`, and the
  install directory. Renaming means all three, and `pnpm validate` fails until they agree.
- `after: "paste"` degrades to a copy plus a toast when the selection snapshot has expired.
  `ctx.paste` works only inside an action, only with a live selection.
- Several extensions on one hook run in install order, and a transforming hook's output is the next
  extension's input. Return `{ action: "ignore" }` from `clipboardIngest` and the entry is dropped
  and the rest of the chain skipped.
- `ctx.clipboard.copy` is registered with the host first, so an extension's own write never
  re-triggers its own `clipboardIngest`.
- Sensitive clipboard types and secure-input selections are filtered by AtAt before any hook
  runs. An extension never sees them and needs no guard of its own.
- `capture` transforms by writing the new file to `input.outputPath` and returning
  `{ action: "replace" }`; the original is left alone otherwise.
- `ctx.ocr` accepts only a path this call was handed.
- `networkHosts` is this directory's review rule — exact hostnames, no wildcards, each one the
  code calls — and `pnpm smoke` enforces it. The app itself enforces `https` everywhere, plus
  plain `http` to `127.0.0.1` and `localhost` for a service the user runs themselves.
- `ctx.runAppleScript(source, input?)` is the Text Selection AppleScript action reached from a
  extension: with `input` the host calls the script's `on atatSelection(selectedText)` handler, so
  the same script works in both places; without it the script runs top to bottom. Source is
  capped at 64 KB, the result comes back as text, and a script that never returns cannot be
  cancelled — keep it short and let the target app do the waiting.
- `ctx.favorites.add(text)` needs no entitlement; the Favorite is attributed to AtAt, not to
  the app the text came from.
- `ctx.agent.ask` borrows the user's own configured agent — hosted or CLI, no key of the
  extension's own — carries none of the request's context items, and is limited to 10 calls a
  minute per extension. `{ skill: "name" }` makes the agent follow one of the user's installed
  skills, expanded exactly as the selection bar's skill action expands it; a skill that is not
  installed rejects by name.
- The runtime is ES2023 plus `setTimeout`, `sleep`, `URL`, `URLSearchParams`, `TextEncoder`,
  `TextDecoder`, `atob`, `btoa`, `structuredClone` and `console`. There is no `fs`, `process`,
  `require`, `XMLHttpRequest` or DOM; `tsconfig.json` sets `lib: ["ES2022"]` so the type checker
  refuses to promise otherwise.
- `pnpm validate` refuses `eval`, `new Function`, dynamic `import()` and `WebAssembly` anywhere
  in an extension's source. An extension computes over data it was given.
- Calls that need an entitlement the manifest never declared reject at call time with a message
  naming it — they do not fail at import, so a missing entitlement looks like a runtime error in
  one code path rather than a broken extension.


## Building Mac App Bridges & Automations (`ctx.app`, `appScope`, `triggers`)

AtAt extensions can act as both **App Bridges** (operating closed macOS apps with no official API) and **Shortcuts-style Automations** (running automatically on folder, clipboard, app-switch, or schedule triggers).

### 1. Discover the target app first (30 seconds)
Before writing any bridge code, inspect the real running app on Mac with `atat`:

```sh
atat app see --app "WeChat" --menu --ocr
```

Check the returned `bundleId`, `menu` shortcuts (locale-independent!), `elements` (`AXTextArea`, `AXButton`, ...), and `ocr` blocks.

### 2. Declare minimal `entitlements`, `appScope`, and optional `triggers`
- Declare `"app.read"` for `ctx.app.see(...)`, `"app.control"` for `ctx.app.do(...)`, and an explicit `"appScope": ["com.tencent.xinWeChat"]` whenever either entitlement is declared. The host hard-blocks any cross-app escape outside `appScope` and rejects protected security apps (Keychain Access, Passwords, System Settings, SecurityAgent).
- Put buttons on `"surfaces": ["smartBar"]` for contextual window actions, or `"surfaces": ["automation"]` for headless `atat run` and background triggers.
- Add `"triggers"` (`folder`, `clipboard`, `appActivated`, `schedule`) to automate repetitive Mac tasks without building a separate workflow DSL. AtAt enforces `depth < 1` anti-loop protection and focus arbitration automatically.

### 3. Follow AtAt's fastest-first & zero-system-dialog bar
- Prefer Tier 1 silent actions (`menu: "cmd+n"`, `set`, `press`) -> Tier 2 safe draft paste (`paste`, auto-restores user clipboard) -> Tier 3 Vision OCR (`clickText`).
- **Never** send messages, delete files, or call `osascript display dialog`. Return `JSON.stringify({ choices: [{ title, text }] })` with `"after": "show"` for multi-option pickers so AtAt renders its native Liquid Glass Choice Card.

### 4. Test locally in 1 line (Magpie-style)
`pnpm verify` deletes `main.js` when it finishes, so run `pnpm build <id>` right before installing the local directory:

```sh
pnpm verify && pnpm smoke <id> && pnpm build <id>
atat run --install ./extensions/<id>
atat run <id>.<action>
```
