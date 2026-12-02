// Talking to CueCue through its AppleScript UI commands.
//
// `show translation` opens CueCue's floating liquid-glass translation popover near the cursor
// (supporting language switching, tones, engine selection, speech, copy, and pin).
// `show image translation` opens an image in CueCue's interactive image translation window.
// Inputs travel as handler parameters, never spliced into a script, with no shell involved.

export const SHOW_TRANSLATION_SCRIPT = `on atatSelection(selectedText)
  tell application id "com.cuecue.app"
    launch
    show translation selectedText
  end tell
end atatSelection`;

export const SHOW_IMAGE_TRANSLATION_SCRIPT = `on atatSelection(imagePath)
  tell application id "com.cuecue.app"
    launch
    show image translation imagePath
  end tell
end atatSelection`;
