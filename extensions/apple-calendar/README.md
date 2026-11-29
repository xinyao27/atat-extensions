# Apple Calendar

Turn selected text, a clipboard item, or a screenshot of an invite or poster into an event in Apple Calendar.

## What it does

- Opens a floating card with the event title, writable calendar picker, all-day toggle, start and end time, optional location, and full original text as notes.
- When **Extract event details** is on, your configured agent reads the text (or recognized text from a screenshot) and pre-fills the title, date, time, and location for you to review before adding.

## Permissions

- **Automation**: lists your writable calendars and creates the event in Apple Calendar through AppleScript. Your text is passed as data and never spliced into script source.
- **Agent**: optional; only used to pre-fill event fields when **Extract event details** is enabled.
