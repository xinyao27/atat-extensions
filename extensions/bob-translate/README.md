# Bob Translate

Select text, click **Translate with Bob**, and Bob opens with the translation. The same button
sits on text entries in Clipboard History.

## What it does

One action, on the selection bar and in Clipboard History. It hands the text to
[Bob](https://bobtranslate.com) through the same AppleScript you could paste into
Text Selection → Add action → AppleScript:

```applescript
on atatSelection(selectedText)
    tell application id "com.hezongyidev.Bob"
        launch
        translate selectedText
    end tell
end atatSelection
```

## What it touches

- **Bob has to be installed.** Without it the button is greyed out, and the extension's page in
  Settings links to Bob's website.
- **Bob, through AppleScript** (`automation`), and nothing else. The first time it runs,
  macOS asks whether AtAt may control Bob.
- No network, no storage, nothing written anywhere.
