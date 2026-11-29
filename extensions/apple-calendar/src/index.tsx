// apple-calendar — the entry point.
//
// One floating view beside what the user clicked: extracts title, time, and location
// from selected text, clipboard entries, or screenshots, lets the user adjust any field,
// and creates the event in Apple Calendar.

import { useState } from "react";
import type { ReactElement } from "react";
import {
  Action,
  ActionPanel,
  Detail,
  Form,
  Panel,
  Toast,
  agent,
  defineExtension,
  environment,
  ocr,
  options,
  runAppleScript,
  showToast,
  usePromise,
} from "@atat/api";
import type { ActionInput, HostContext, ViewProps } from "@atat/api";
import { stringsFor } from "./text.js";
import {
  addCalendarEvent,
  defaultEventWindow,
  extractEventDetails,
  listCalendars,
  resolveSourceText,
  type CalendarInfo,
  type RunAppleScript,
} from "./calendar.js";

function formatEventTime(start: Date, end: Date, allDay: boolean, locale: string): string {
  if (allDay) {
    const startDay = start.toLocaleDateString(locale);
    const endDay = end.toLocaleDateString(locale);
    return startDay === endDay ? startDay : `${startDay} – ${endDay}`;
  }
  const sameDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate();
  if (sameDay) {
    return `${start.toLocaleString(locale, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })} – ${end.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}`;
  }
  return `${start.toLocaleString(locale)} – ${end.toLocaleString(locale)}`;
}

function AddEventView({ input }: ViewProps<ActionInput>): ReactElement {
  const copy = stringsFor(environment.locale);
  const run: RunAppleScript = (source, scriptInput) => runAppleScript(source, scriptInput);

  const calendars = usePromise(() => listCalendars(run), []);
  const source = usePromise(
    (actionInput: Readonly<ActionInput>) => resolveSourceText(actionInput, (path) => ocr(path)),
    [input]
  );

  const wantsExtraction = options.extractDetails !== false;
  const sourceText = source.data ?? "";
  const extraction = usePromise(
    (text: string, enabled: boolean) =>
      extractEventDetails(
        text,
        new Date(),
        enabled ? (prompt) => agent.ask(prompt, { timeoutMs: 20_000 }) : null
      ),
    [sourceText, wantsExtraction]
  );

  const [fallbackWindow] = useState(defaultEventWindow);
  const [title, setTitle] = useState<string | undefined>(undefined);
  const [calendarID, setCalendarID] = useState<string | undefined>(undefined);
  const [allDay, setAllDay] = useState<boolean | undefined>(undefined);
  const [start, setStart] = useState<Date | undefined>(undefined);
  const [end, setEnd] = useState<Date | undefined>(undefined);
  const [location, setLocation] = useState<string | undefined>(undefined);
  const [isAdding, setIsAdding] = useState(false);
  const [addedTo, setAddedTo] = useState<string | null>(null);

  const available: CalendarInfo[] = calendars.data ?? [];
  const chosenCalendar = calendarID ?? available[0]?.id ?? "";
  const shownTitle = title ?? extraction.data?.title ?? "";
  const shownAllDay = allDay ?? extraction.data?.allDay ?? false;
  const shownStart = start ?? extraction.data?.start ?? fallbackWindow.start;
  const shownEnd = end ?? extraction.data?.end ?? fallbackWindow.end;
  const shownLocation = location ?? extraction.data?.location ?? "";

  const notes =
    shownTitle.replace(/\s+/g, " ").trim() === sourceText.replace(/\s+/g, " ").trim()
      ? ""
      : sourceText;

  function handleStartChange(next: Date | null) {
    if (!next) return;
    const duration = Math.max(shownEnd.getTime() - shownStart.getTime(), 30 * 60 * 1000);
    setStart(next);
    if (!shownAllDay) {
      setEnd(new Date(next.getTime() + duration));
    } else if (shownEnd.getTime() < next.getTime()) {
      setEnd(next);
    }
  }

  function handleEndChange(next: Date | null) {
    if (!next) return;
    setEnd(next);
  }

  async function add() {
    if (isAdding) return;
    if (chosenCalendar.length === 0) {
      await showToast({ title: copy.noWritableCalendars, style: Toast.Style.Failure });
      return;
    }
    if (shownTitle.trim().length === 0) {
      await showToast({ title: copy.emptyTitle, style: Toast.Style.Failure });
      return;
    }
    if (!shownAllDay && shownEnd.getTime() < shownStart.getTime()) {
      await showToast({ title: copy.invalidRange, style: Toast.Style.Failure });
      return;
    }

    setIsAdding(true);
    try {
      const calendarName = await addCalendarEvent(
        {
          calendarID: chosenCalendar,
          title: shownTitle,
          location: shownLocation,
          notes,
          allDay: shownAllDay,
          start: shownStart.toISOString(),
          end: shownEnd.toISOString(),
        },
        run
      );
      setAddedTo(
        calendarName || available.find((cal) => cal.id === chosenCalendar)?.name || ""
      );
    } catch {
      await showToast({ title: copy.addFailed, style: Toast.Style.Failure });
    } finally {
      setIsAdding(false);
    }
  }

  if (addedTo !== null) {
    return (
      <Panel navigationTitle={copy.title}>
        <Panel.Section icon="check" title={copy.added}>
          <Detail.Metadata>
            <Detail.Metadata.Label title={copy.event} text={shownTitle} />
            <Detail.Metadata.Label title={copy.calendar} text={addedTo} />
            <Detail.Metadata.Label
              title={copy.when}
              text={formatEventTime(shownStart, shownEnd, shownAllDay, environment.locale)}
            />
            {shownLocation.trim().length > 0 ? (
              <Detail.Metadata.Label title={copy.location} text={shownLocation.trim()} />
            ) : null}
          </Detail.Metadata>
        </Panel.Section>
      </Panel>
    );
  }

  const noCalendarsError =
    !calendars.isLoading && !calendars.error && available.length === 0
      ? copy.noWritableCalendars
      : undefined;

  return (
    <Panel
      navigationTitle={copy.title}
      isLoading={calendars.isLoading || source.isLoading}
      error={calendars.error ? copy.cannotReach : noCalendarsError}
      onRetry={calendars.revalidate}
      actions={
        <ActionPanel>
          <Action title={isAdding ? copy.adding : copy.add} icon="check" onAction={add} />
        </ActionPanel>
      }
    >
      <Panel.Section>
        <Form.TextField
          id="title"
          title={copy.event}
          placeholder={extraction.isLoading ? copy.extracting : copy.titlePlaceholder}
          value={shownTitle}
          onChange={setTitle}
        />
        <Form.Dropdown
          id="calendar"
          title={copy.calendar}
          value={chosenCalendar}
          onChange={setCalendarID}
        >
          {available.map((cal) => (
            <Form.Dropdown.Item key={cal.id} value={cal.id} title={cal.name} />
          ))}
        </Form.Dropdown>
        <Form.Checkbox id="allDay" title={copy.allDay} value={shownAllDay} onChange={setAllDay} />
        <Form.DatePicker
          id="start"
          title={copy.starts}
          type={shownAllDay ? "date" : "dateTime"}
          value={shownStart}
          onChange={handleStartChange}
        />
        <Form.DatePicker
          id="end"
          title={copy.ends}
          type={shownAllDay ? "date" : "dateTime"}
          value={shownEnd}
          onChange={handleEndChange}
        />
        <Form.TextField
          id="location"
          title={copy.location}
          placeholder={copy.locationPlaceholder}
          value={shownLocation}
          onChange={setLocation}
        />
      </Panel.Section>
      {notes.length > 0 ? (
        <Panel.Section title={copy.notes}>
          <Panel.Text text={notes} />
        </Panel.Section>
      ) : null}
    </Panel>
  );
}

const routines = {
  calendars: (host: HostContext) =>
    listCalendars((source, scriptInput) => host.runAppleScript(source, scriptInput)),
  add: (
    host: HostContext,
    calendarID: string,
    title: string,
    location: string,
    notes: string,
    allDay: boolean,
    start: string,
    end: string
  ) =>
    addCalendarEvent(
      { calendarID, title, location, notes, allDay, start, end },
      (source, scriptInput) => host.runAppleScript(source, scriptInput)
    ),
  extract: async (host: HostContext, text: string, nowISO: string) => {
    const result = await extractEventDetails(text, new Date(nowISO), (prompt) =>
      host.agent.ask(prompt, { timeoutMs: 20_000 })
    );
    return {
      title: result.title,
      location: result.location,
      allDay: result.allDay,
      startYear: result.start.getFullYear(),
      startMonth: result.start.getMonth() + 1,
      startDay: result.start.getDate(),
      startHour: result.start.getHours(),
      startMinute: result.start.getMinutes(),
      endHour: result.end.getHours(),
      endMinute: result.end.getMinutes(),
    };
  },
  resolveText: (host: HostContext, actionInput: ActionInput) =>
    resolveSourceText(actionInput, (path) => host.ocr(path)),
};

export default defineExtension({ views: { add: AddEventView }, routines });
