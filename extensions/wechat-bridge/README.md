# WeChat Bridge

Read the active WeChat conversation, pick from 3 natural replies in SmartBar's native Liquid Glass Choice Card, or safely draft replies from `atat run`.

## Actions

- **Smart Reply** (`smartBar`): Reads the active WeChat chat (AX + Vision OCR fallback) and returns 3 concise reply tones. Clicking a choice or pressing `1` / `2` / `3` pastes it straight into WeChat's input box without auto-sending.
- **Read Current Chat** (`atat run wechat-bridge.readChat`): Returns structured chat lines as JSON for any agent.
- **Draft Reply** (`atat run wechat-bridge.draftReply --input "..."`): Pastes a draft reply into WeChat and restores your clipboard. Never presses Return automatically.
