# Daily task progress update

The daily checklist and task editor were already present in the supplied project. This update keeps that implementation and tightens the progress estimate.

## Behaviour

- Daily tasks remain configurable in Plan settings and checkable on Today.
- The default study window remains 06:00–20:00.
- Expected checklist progress advances proportionally through the configured window, using rounded task milestones.
- No progress is expected before the start time; all tasks are expected by the end time.
- A single-task checklist now reaches its midpoint expectation halfway through the study window rather than only at the end.
- Invalid or reversed study windows pause expectations and show a settings hint.

## Verification

- 12 focused Node tests passed: 7 existing notification-plan tests and 5 new daily-pace tests.
- Full dependency installation could not complete in this environment, so the complete TypeScript check, application build, and Android APK build were not run here. The GitHub Actions workflow remains configured to run typecheck, tests, and the Android build after dependencies are installed.
