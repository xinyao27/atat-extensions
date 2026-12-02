# CueCue Translate

Translate selected text in CueCue's floating popover, or open a screenshot in CueCue's interactive image translator.

Select text anywhere and click **Translate with CueCue** on AtAt's selection bar to open CueCue's floating translation popover right near your cursor, with language switching, tone controls, engine selection, speech, copy, and pin. Click it on a screenshot's Quick Access card to open that image directly in CueCue's interactive image translation window.

## What it touches

The extension sends text to CueCue through its AppleScript `show translation` command and images through `show image translation`, always passed as data parameters with no shell involved. CueCue uses whichever engine and languages you already configured in CueCue.

CueCue must be installed; if it is missing, the button dims and the extension page links to [cuecueapp.com](https://cuecueapp.com).
