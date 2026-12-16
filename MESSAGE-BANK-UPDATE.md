# Message bank import and export

The Lines screen now includes a Message bank backup section.

- Export creates a JSON file containing the complete bundled library, custom messages, and personal reasons.
- Import accepts a Meridian message-bank export, a compatible JSON object with `custom` or `messages` arrays, or a plain array of message objects.
- Imports merge into the existing bank; they do not overwrite app settings, favorites, hidden messages, or existing custom messages.
- Duplicate message/reason text is ignored case-insensitively.
- Custom message category, phase, tone, and short-message settings are retained. Missing optional fields use safe defaults.
- Imports are limited to 5 MB and 5,000 custom messages per file.

The export is local: it is generated in the browser and is not uploaded to a server.

## Verification

- Four focused message-bank parser tests pass.
- Twelve focused daily-task and notification tests pass.
- Full dependency installation timed out in this environment, so full typecheck, web build, and Android APK build remain unverified.
