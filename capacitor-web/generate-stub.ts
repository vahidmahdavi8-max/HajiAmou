/**
 * Android build replacement for src/lib/meridian/generate.ts.
 * The original is a TanStack Start server function; the APK has no server,
 * and bundling it crashes at startup ("AsyncLocalStorage is not a constructor").
 */
export async function draftLine(_args: { data: unknown }) {
  return {
    ok: false as const,
    error: "Drafts are unavailable in the app. The library still rotates.",
  };
}
