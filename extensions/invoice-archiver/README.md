# Invoice Archiver

A Shortcuts-style folder automation packaged as a single AtAt extension.

## How it works

1. Watches `~/Downloads` for new `*.pdf` files (or invoke manually via `atat run invoice-archiver.archive --file <path>`).
2. Runs Apple Vision OCR via `ctx.ocr(...)` and extracts structured `{ date, vendor, amount, summary }` using your configured agent.
3. Saves a clean Markdown receipt summary into your granted Archive folder and notifies you via AtAt's native toast.
