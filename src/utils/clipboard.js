/**
 * Safe cross-device clipboard, Web Share, download, and reduced-motion utilities.
 */

export async function copyToClipboard(text) {
  if (!text) return false;

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back to execCommand below for restricted/older mobile contexts
    }
  }

  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function canWebShare() {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export async function shareText({ title = 'BoloHinglish Script', text }) {
  if (!text) return { shared: false, reason: 'empty' };
  if (!canWebShare()) return { shared: false, reason: 'unsupported' };
  try {
    await navigator.share({ title, text });
    return { shared: true };
  } catch (err) {
    if (err?.name === 'AbortError') return { shared: false, reason: 'cancelled' };
    return { shared: false, reason: 'failed' };
  }
}

export function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  if (typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
