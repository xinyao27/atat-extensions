// look-up — Look Up & Speak entry point.
//
// Two actions in one zero-entitlement extension:
// - `lookUp` opens a floating Panel with clear visual hierarchy: core definitions stand out
//   in primary contrast, examples sit quieter underneath, and etymology/derivatives live in
//   a calm secondary card below.
// - `speak` reads the selected, copied, or OCR'd screenshot text aloud directly.

import { useRef, useState } from "react";
import type { ReactElement } from "react";
import {
  Action,
  ActionPanel,
  Color,
  Detail,
  Form,
  Panel,
  define,
  defineExtension,
  environment,
  favorites,
  options,
  speak,
  stopSpeaking,
  usePromise,
} from "@atat/api";
import type { ActionInput, ExtensionAction, HostContext, ViewProps } from "@atat/api";
import { stringsFor } from "./text.js";
import {
  lookupWord,
  resolveSpeechLanguage,
  resolveTextForSpeech,
  type DictionarySection,
  type LookupOutcome,
} from "./lookup.js";

function LookUpView({ input }: ViewProps<ActionInput>): ReactElement {
  const copy = stringsFor(environment.locale);
  const initialText = (input.text ?? "").trim();

  const [query, setQuery] = useState(initialText);
  const [draft, setDraft] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [originOpen, setOriginOpen] = useState(false);
  const speechRun = useRef(0);

  const result = usePromise(
    (term: string) => lookupWord(term, (word) => define(word)),
    [query]
  );

  const outcome: LookupOutcome | undefined = result.data;
  const spokenText =
    outcome?.status === "found"
      ? outcome.term
      : outcome?.status === "not-found"
        ? outcome.term
        : outcome?.status === "too-long"
          ? outcome.original
          : query;

  async function toggleSpeak() {
    if (speaking) {
      speechRun.current += 1;
      setSpeaking(false);
      await stopSpeaking();
      return;
    }
    const text = spokenText.trim();
    if (text.length === 0) return;
    const run = speechRun.current + 1;
    speechRun.current = run;
    setSpeaking(true);
    try {
      const language = resolveSpeechLanguage(text, options.voiceLanguage);
      await speak(text, language ? { language } : undefined);
    } finally {
      if (speechRun.current === run) setSpeaking(false);
    }
  }

  async function saveToFavorites(content: string) {
    await favorites.add(content);
    setSaved(true);
    await sleep(1500);
    setSaved(false);
  }

  function handleCopied() {
    setCopied(true);
    void sleep(1500).then(() => setCopied(false));
  }

  function handleSearchSubmit(next: string) {
    const trimmed = next.trim();
    if (trimmed.length === 0) return;
    if (speaking) {
      speechRun.current += 1;
      setSpeaking(false);
      void stopSpeaking();
    }
    setOriginOpen(false);
    setQuery(trimmed);
    setDraft("");
  }

  const speakAction = (
    <Action
      title={speaking ? copy.stop : copy.speak}
      icon={speaking ? "stop" : "volume-high"}
      onAction={toggleSpeak}
    />
  );

  const parsed = outcome?.status === "found" ? outcome.parsed : undefined;
  const primarySection: DictionarySection | undefined = parsed?.sections[0];
  const extraSections: DictionarySection[] = parsed ? parsed.sections.slice(1) : [];

  const headerTitle = parsed
    ? parsed.phonetic
      ? `${parsed.headword}  ·  ${parsed.phonetic}`
      : parsed.headword
    : "";

  const hasNotes =
    Boolean(parsed) &&
    ((parsed?.derivatives.length ?? 0) > 0 || (parsed?.phrases.length ?? 0) > 0);

  return (
    <Panel
      navigationTitle={copy.title}
      isLoading={result.isLoading}
      error={result.error ? copy.lookupFailed : undefined}
      onRetry={result.revalidate}
    >
      {outcome?.status === "found" && parsed && primarySection ? (
        <>
          <Panel.Section title={headerTitle} icon="book-open-text">
            {primarySection.senses.map((sense, index) => {
              const numbered =
                primarySection.senses.length > 1
                  ? `${index + 1}. ${sense.definition}`
                  : sense.definition;
              return sense.examples.length > 0 ? (
                <Form.Description
                  key={`primary-${index}`}
                  title={numbered}
                  text={sense.examples.map((ex) => `“${ex}”`).join("\n")}
                />
              ) : (
                <Panel.Text key={`primary-${index}`} text={numbered} />
              );
            })}

            <ActionPanel>
              {speakAction}
              <Action.CopyToClipboard
                title={copied ? copy.copied : copy.copy}
                icon={copied ? "check" : "copy01"}
                content={outcome.markdown}
                onCopy={handleCopied}
              />
              <Action
                title={saved ? copy.favorited : copy.favorite}
                icon={saved ? "check" : "bookmark01"}
                onAction={() => saveToFavorites(outcome.markdown)}
              />
            </ActionPanel>

            {primarySection.partOfSpeech ? (
              <Panel.Badge title={copy.partOfSpeech} value={primarySection.partOfSpeech} />
            ) : null}
          </Panel.Section>

          {extraSections.map((section, sIdx) => (
            <Panel.Section
              key={`extra-${sIdx}`}
              title={section.partOfSpeech ?? copy.definition}
            >
              {section.senses.map((sense, idx) => {
                const numbered =
                  section.senses.length > 1
                    ? `${idx + 1}. ${sense.definition}`
                    : sense.definition;
                return sense.examples.length > 0 ? (
                  <Form.Description
                    key={`extra-${sIdx}-${idx}`}
                    title={numbered}
                    text={sense.examples.map((ex) => `“${ex}”`).join("\n")}
                  />
                ) : (
                  <Panel.Text key={`extra-${sIdx}-${idx}`} text={numbered} />
                );
              })}
            </Panel.Section>
          ))}

          {hasNotes ? (
            <Panel.Section title={copy.moreDetails}>
              {parsed.derivatives.length > 0 ? (
                <Detail.Metadata>
                  <Detail.Metadata.TagList title={copy.derivatives}>
                    {parsed.derivatives.map((word) => (
                      <Detail.Metadata.TagList.Item
                        key={word}
                        text={word}
                        color={Color.SecondaryText}
                      />
                    ))}
                  </Detail.Metadata.TagList>
                </Detail.Metadata>
              ) : null}

              {parsed.phrases.length > 0 ? (
                <Form.Description
                  title={parsed.derivatives.length > 0 ? copy.phrases : undefined}
                  text={parsed.phrases.join("\n")}
                />
              ) : null}
            </Panel.Section>
          ) : null}

          {parsed.origin ? (
            <Panel.Section
              title={copy.origin}
              actions={
                <ActionPanel>
                  <Action
                    title={originOpen ? copy.hideOrigin : copy.showOrigin}
                    icon={originOpen ? "arrow-up01" : "arrow-down01"}
                    onAction={() => setOriginOpen((open) => !open)}
                  />
                </ActionPanel>
              }
            >
              {originOpen ? <Form.Description text={parsed.origin} /> : null}
            </Panel.Section>
          ) : null}
        </>
      ) : null}

      {outcome?.status === "not-found" ? (
        <Panel.Section
          title={outcome.term}
          icon="book-open-text"
          actions={
            <ActionPanel>
              {speakAction}
              <Action.SendToComposer
                title={copy.askAtAt}
                icon="search"
                content={outcome.term}
                label={outcome.term}
              />
            </ActionPanel>
          }
        >
          <Form.Description title={copy.notFoundTitle} text={copy.notFoundHint} />
        </Panel.Section>
      ) : null}

      {outcome?.status === "too-long" ? (
        <Panel.Section
          title={copy.tooLongTitle}
          icon="book-open-text"
          actions={<ActionPanel>{speakAction}</ActionPanel>}
        >
          <Form.Description text={copy.tooLongHint} />
        </Panel.Section>
      ) : null}

      {outcome?.status === "empty" ? (
        <Panel.Section>
          <Form.Description text={copy.emptyInput} />
        </Panel.Section>
      ) : null}

      <Panel.Prompt
        placeholder={copy.promptPlaceholder}
        value={draft}
        onSubmit={handleSearchSubmit}
      />
    </Panel>
  );
}

const speakAction: ExtensionAction = async (input, ctx) => {
  const copy = stringsFor(ctx.locale);
  const text = await resolveTextForSpeech(input, (path) => ctx.ocr(path));
  if (text.length === 0) {
    ctx.notify(copy.noTextToSpeak);
    return;
  }
  const language = resolveSpeechLanguage(text, ctx.options.voiceLanguage);
  await ctx.speak(text, language ? { language } : undefined);
};

const routines = {
  lookup: (host: HostContext, text: string) =>
    lookupWord(text, (word) => host.define(word)),
  language: (host: HostContext, text: string) =>
    resolveSpeechLanguage(text, host.options.voiceLanguage) ?? null,
};

export default defineExtension({
  actions: { speak: speakAction },
  views: { lookup: LookUpView },
  routines,
});
