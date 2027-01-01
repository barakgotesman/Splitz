/**
 * Builds the invite URL of a room on the current origin. The code is appended as is: it is Latin
 * and safe in a URL path.
 * @param origin - The page origin, for example `https://splitz.example`.
 * @param code - The room code.
 * @returns The URL that opens the Join screen with the code filled in.
 */
export function inviteUrl(origin: string, code: string): string {
  return `${origin}/room/${encodeURIComponent(code)}`;
}

/**
 * Copies text with the old `execCommand` API, for browsers and contexts (plain http, older
 * webviews) where the Clipboard API is missing or blocked.
 * @param text - Text to copy.
 * @returns True when the browser reported success.
 */
function legacyCopy(text: string): boolean {
  if (typeof document === 'undefined' || typeof document.execCommand !== 'function') return false;
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  // Off-screen but focusable, so selection works on iOS too.
  field.style.position = 'fixed';
  field.style.insetBlockStart = '0';
  field.style.opacity = '0';
  document.body.appendChild(field);
  try {
    field.select();
    field.setSelectionRange(0, text.length);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(field);
  }
}

/**
 * Copies text to the clipboard: the Clipboard API first, then the legacy way.
 * @param text - Text to copy.
 * @returns True when the text was copied; false when both ways failed (show it so it can be copied by hand).
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Permission denied or insecure context: fall through to the legacy path.
  }
  return legacyCopy(text);
}
