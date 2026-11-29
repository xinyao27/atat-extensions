// Talking to Apple Calendar through AppleScript, plus structured event extraction.
//
// Both AppleScripts are fixed: one lists writable calendars, one creates an event.
// User-provided strings travel only through `on atatSelection(selectedText)` separated
// by ASCII unit separator (U+001F), never interpolated into script source.

import type { ActionInput } from "@atat/api";

/// U+001F, the unit separator: stripped from all user fields before packing.
export const FIELD_SEPARATOR = "\u001f";

export interface CalendarInfo {
  id: string;
  name: string;
}

export interface NewCalendarEvent {
  calendarID: string;
  title: string;
  location: string;
  notes: string;
  allDay: boolean;
  /// ISO 8601 instant for the event start.
  start: string;
  /// ISO 8601 instant for the event end.
  end: string;
}

export interface ExtractedEvent {
  title: string;
  location: string;
  allDay: boolean;
  start: Date;
  end: Date;
}

export type RunAppleScript = (source: string, input?: string) => Promise<string | null>;
export type AskAgent = (prompt: string) => Promise<string>;
export type OcrFn = (filePath: string) => Promise<string>;

/// Lists writable calendars: one per line as `<calendarIdentifier>\t<name>`.
/// Loops over `every calendar` with per-item `try` blocks instead of a `whose` filter,
/// because Calendar.app fails `whose writable is true` on accounts with subscribed or
/// read-only calendars.
export const LIST_SCRIPT = `tell application "Calendar"
  set output to ""
  repeat with aCal in every calendar
    try
      if (writable of aCal) is true then
        set calID to ""
        try
          set calID to (calendarIdentifier of aCal) as text
        end try
        set calName to (name of aCal) as text
        if calID is "" then set calID to calName
        set output to output & calID & tab & calName & linefeed
      end if
    end try
  end repeat
  return output
end tell`;

/// Fields (15 total, separated by ASCII 31):
/// 1: calendarID, 2: title, 3: location, 4: notes, 5: allDay ("1" | "0"),
/// 6..10: start year, month, day, hours, minutes,
/// 11..15: end year, month, day, hours, minutes.
/// Dates are constructed field by field (setting day to 1 first) so system date
/// locale formats never break parsing or roll over short months.
export const CREATE_SCRIPT = `on atatSelection(selectedText)
  set AppleScript's text item delimiters to (ASCII character 31)
  set fields to text items of selectedText
  set AppleScript's text item delimiters to ""
  set calID to item 1 of fields
  set eventTitle to item 2 of fields
  set eventLocation to item 3 of fields
  set eventNotes to item 4 of fields
  set isAllDay to (item 5 of fields) is "1"

  set startDate to current date
  set day of startDate to 1
  set year of startDate to (item 6 of fields) as integer
  set month of startDate to (item 7 of fields) as integer
  set day of startDate to (item 8 of fields) as integer
  set hours of startDate to (item 9 of fields) as integer
  set minutes of startDate to (item 10 of fields) as integer
  set seconds of startDate to 0

  set endDate to current date
  set day of endDate to 1
  set year of endDate to (item 11 of fields) as integer
  set month of endDate to (item 12 of fields) as integer
  set day of endDate to (item 13 of fields) as integer
  set hours of endDate to (item 14 of fields) as integer
  set minutes of endDate to (item 15 of fields) as integer
  set seconds of endDate to 0

  tell application "Calendar"
    set targetCal to missing value
    repeat with aCal in every calendar
      try
        if (writable of aCal) is true then
          set thisID to ""
          try
            set thisID to (calendarIdentifier of aCal) as text
          end try
          if thisID is calID or ((name of aCal) as text) is calID then
            set targetCal to aCal
            exit repeat
          end if
        end if
      end try
    end repeat
    if targetCal is missing value then error "Calendar not found"
    set eventProperties to {summary:eventTitle, start date:startDate, end date:endDate, allday event:isAllDay}
    if eventLocation is not "" then set eventProperties to eventProperties & {location:eventLocation}
    if eventNotes is not "" then set eventProperties to eventProperties & {description:eventNotes}
    tell targetCal
      make new event at end with properties eventProperties
    end tell
    return (name of targetCal) as text
  end tell
end atatSelection`;

export function parseCalendars(output: string | null): CalendarInfo[] {
  return (output ?? "")
    .split("\n")
    .map((line) => line.split("\t"))
    .filter((parts) => (parts[0] ?? "").trim().length > 0)
    .map(([id, ...name]) => ({ id: (id ?? "").trim(), name: name.join("\t").trim() }));
}

export async function listCalendars(run: RunAppleScript): Promise<CalendarInfo[]> {
  return parseCalendars(await run(LIST_SCRIPT));
}

/// Default slot when no time is detected: next whole hour, one hour long.
export function defaultEventWindow(now: Date = new Date()): { start: Date; end: Date } {
  const start = new Date(now.getTime());
  start.setMinutes(0, 0, 0);
  start.setHours(start.getHours() + 1);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  return { start, end };
}

/// Converts a Date into local calendar fields `[year, month, day, hours, minutes]`.
export function localDateFields(date: Date, allDayBoundary?: "start" | "end"): string[] {
  const hours = allDayBoundary === "start" ? 0 : allDayBoundary === "end" ? 23 : date.getHours();
  const minutes = allDayBoundary === "start" ? 0 : allDayBoundary === "end" ? 59 : date.getMinutes();
  return [
    String(date.getFullYear()),
    String(date.getMonth() + 1),
    String(date.getDate()),
    String(hours),
    String(minutes),
  ];
}

/// Creates one event in Calendar and returns the name of the calendar it went into.
export async function addCalendarEvent(
  event: NewCalendarEvent,
  run: RunAppleScript
): Promise<string> {
  const title = oneLine(event.title);
  if (title.length === 0) throw new Error("emptyTitle");
  const start = new Date(event.start);
  const end = new Date(event.end);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new Error("invalidDate");
  }
  const safeEnd = end.getTime() < start.getTime() ? start : end;
  const input = [
    clean(event.calendarID),
    title,
    oneLine(event.location),
    clean(event.notes),
    event.allDay ? "1" : "0",
    ...localDateFields(start, event.allDay ? "start" : undefined),
    ...localDateFields(safeEnd, event.allDay ? "end" : undefined),
  ].join(FIELD_SEPARATOR);
  return (await run(CREATE_SCRIPT, input)) ?? "";
}

/// Resolves text from selection/clipboard or OCR from a screenshot.
export async function resolveSourceText(
  input: Readonly<ActionInput>,
  ocr: OcrFn
): Promise<string> {
  const direct = (input.text ?? "").trim();
  if (direct.length > 0) return direct;
  const imagePath = input.filePaths?.[0];
  if (!imagePath) return "";
  try {
    return (await ocr(imagePath)).trim();
  } catch {
    return "";
  }
}

/// Parses a `YYYY-MM-DD HH:mm` or `YYYY-MM-DD` string in the Mac's local time zone.
export function parseLocalDateTime(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  const match = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::\d{2})?)?$/
  );
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hours = match[4] !== undefined ? Number(match[4]) : 9;
  const minutes = match[5] !== undefined ? Number(match[5]) : 0;
  const date = new Date(year, month - 1, day, hours, minutes, 0, 0);
  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

function formatLocalReference(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const weekday = weekdays[now.getDay()] ?? "";
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())} (${weekday})`;
}

/// Uses the user's configured agent to extract title, start, end, allDay, and location,
/// falling back cleanly to a plain title + default one-hour window.
export async function extractEventDetails(
  text: string,
  now: Date,
  ask: AskAgent | null
): Promise<ExtractedEvent> {
  const fallbackWindow = defaultEventWindow(now);
  const plain = oneLine(text);
  const fallback: ExtractedEvent = {
    title: plain.slice(0, 80),
    location: "",
    allDay: false,
    start: fallbackWindow.start,
    end: fallbackWindow.end,
  };

  if (plain.length === 0 || !ask) return fallback;

  const prompt = [
    "Extract calendar event details from the text below.",
    `Current local date and time: ${formatLocalReference(now)}.`,
    "Use the same language as the text for title and location.",
    'Reply with one JSON object only (no markdown fences, no commentary):',
    '{"title":"short event title","start":"YYYY-MM-DD HH:mm","end":"YYYY-MM-DD HH:mm","allDay":false,"location":""}',
    "Rules:",
    "- Resolve relative dates like tomorrow or next Thursday against the current local date.",
    "- If only a date is mentioned with no time, set allDay to true and start/end to that date at 00:00 and 23:59.",
    "- If start time is given without an end time, make the event 1 hour long.",
    "- If no date or time is mentioned at all, omit start and end (use empty strings).",
    "- Leave location empty if none is mentioned.",
    "",
    "<text>",
    text.slice(0, 4_000),
    "</text>",
  ].join("\n");

  try {
    const raw = (await ask(prompt)).trim();
    const jsonText = raw
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
    const startBrace = jsonText.indexOf("{");
    const endBrace = jsonText.lastIndexOf("}");
    if (startBrace < 0 || endBrace <= startBrace) return fallback;
    const parsed = JSON.parse(jsonText.slice(startBrace, endBrace + 1)) as Record<string, unknown>;

    const title =
      typeof parsed.title === "string" && oneLine(parsed.title).length > 0
        ? oneLine(parsed.title)
        : fallback.title;
    const location = typeof parsed.location === "string" ? oneLine(parsed.location) : "";
    const allDay = parsed.allDay === true;
    const start = parseLocalDateTime(parsed.start) ?? fallback.start;
    let end = parseLocalDateTime(parsed.end);
    if (!end || end.getTime() < start.getTime()) {
      end = allDay ? new Date(start.getTime()) : new Date(start.getTime() + 60 * 60 * 1000);
    }

    return { title, location, allDay, start, end };
  } catch {
    return fallback;
  }
}

function oneLine(text: string): string {
  return clean(text).replace(/\s*\n\s*/g, " ").trim().slice(0, 250);
}

function clean(text: string): string {
  return text.split(FIELD_SEPARATOR).join(" ").trim();
}
