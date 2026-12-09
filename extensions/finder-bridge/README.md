# Finder Bridge

Drive Finder from SmartBar or `atat run` using AtAt's scoped `ctx.app` control primitives.

## Actions

- **Suggest Clean Names** (`smartBar`, `atat run finder-bridge.suggestNames`): Reads the active Finder selection or window and proposes clean, consistent filenames.
- **New Folder** (`smartBar`, `atat run finder-bridge.newFolder`): Silently triggers Finder's New Folder menu item via locale-independent shortcut matching (`cmd+shift+n`) with zero mouse movement.
