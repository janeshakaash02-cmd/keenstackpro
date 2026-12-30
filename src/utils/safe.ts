export function countWords(text: string): number {
  if (typeof text !== 'string') return 0;
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function safeLocalStorageGet<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    return safeJsonParse<T>(raw, fallback);
  } catch {
    return fallback;
  }
}

export function safeLocalStorageSet(key: string, value: unknown): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function safeLocalStorageRemove(key: string): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage removal errors (e.g., private browsing restrictions)
  }
}

export function makeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function formatShortTime(iso: string | null | undefined): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function formatFullDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString([], {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '';
  }
}

/**
 * RFC-4180 compliant CSV cell escaping.
 * Also guards against formula injection when opening in spreadsheet apps.
 */
export function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  const normalized = str.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const safe = /^[=+\-@\t\r]/.test(normalized) ? `'${normalized}` : normalized;
  if (/[",\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function triggerFileDownload(
  content: string,
  filename: string,
  mimeType = 'text/plain;charset=utf-8'
): { ok: boolean; error?: string } {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore
      }
    }, 1500);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to initiate file download.'
    };
  }
}

export async function copyToClipboard(text: string): Promise<{ ok: boolean; error?: string }> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return { ok: true };
    }
    // Fallback for restricted/non-HTTPS environments
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const success = document.execCommand('copy');
    document.body.removeChild(textarea);
    if (!success) {
      return { ok: false, error: 'Clipboard access was denied by the browser.' };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to copy text to clipboard.'
    };
  }
}

const ALLOWED_TEXT_EXTENSIONS = ['.txt', '.md', '.markdown', '.csv', '.log'];
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

export interface FileReadResult {
  ok: boolean;
  text?: string;
  fileName?: string;
  error?: string;
}

export function readTextDocument(file: File): Promise<FileReadResult> {
  return new Promise((resolve) => {
    try {
      const lowerName = (file.name || '').toLowerCase();
      const hasValidExt = ALLOWED_TEXT_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
      const isTextMime =
        typeof file.type === 'string' &&
        (file.type.startsWith('text/') ||
          file.type === 'application/csv' ||
          file.type === 'application/vnd.ms-excel');

      if (!hasValidExt && !isTextMime) {
        resolve({
          ok: false,
          error: `"${file.name}" looks like an unsupported binary or document format. Please paste the extracted text directly below or upload a .txt, .md, or .csv file.`
        });
        return;
      }

      if (file.size > MAX_UPLOAD_BYTES) {
        resolve({
          ok: false,
          error: `"${file.name}" exceeds the 2 MB limit. Please upload a smaller file or paste the relevant excerpt directly.`
        });
        return;
      }

      if (file.size === 0) {
        resolve({
          ok: false,
          error: `"${file.name}" appears to be empty. Please choose another file or paste text directly.`
        });
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === 'string' ? reader.result : '';
        // Guard against misnamed binary files containing null bytes
        if (result.includes('\u0000')) {
          resolve({
            ok: false,
            error: `"${file.name}" contains unreadable binary data. Please paste plain text directly or upload a UTF-8 .txt, .md, or .csv file.`
          });
          return;
        }
        resolve({
          ok: true,
          text: result.trim(),
          fileName: file.name
        });
      };
      reader.onerror = () => {
        resolve({
          ok: false,
          error: `Could not read "${file.name}". Please try again or paste the text directly.`
        });
      };
      reader.readAsText(file, 'UTF-8');
    } catch (err) {
      resolve({
        ok: false,
        error: err instanceof Error ? err.message : 'Unexpected error while reading file.'
      });
    }
  });
}

export function slugifyFilename(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'keenstack-package'
  );
}
