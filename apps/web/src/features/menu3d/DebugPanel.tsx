import { useMemo, useState, useSyncExternalStore } from 'react';
import { formatReport, getDiagnostics, subscribeDiagnostics } from './diagnostics';
import { collectEnvironment, collectGpuInfo } from './gpuInfo';

/**
 * Copies text to the clipboard, falling back to a hidden text area where the clipboard API is
 * blocked (plain http, some Android WebViews).
 * @param text - The text.
 * @returns True when it was copied.
 */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }
}

/**
 * The room's diagnostics panel, shown only with `?debug=room` in the address. It is a developer
 * tool for finding out why a phone shows the classic Home, so it is English only and not part of the
 * product's language files. It asks a throwaway WebGL context about the GPU, so it works even when the room failed.
 * @returns The panel element.
 */
export function DebugPanel() {
  const log = useSyncExternalStore(subscribeDiagnostics, getDiagnostics, getDiagnostics);
  const [copied, setCopied] = useState<'idle' | 'done' | 'failed'>('idle');
  const gpu = useMemo(collectGpuInfo, []);
  const env = useMemo(collectEnvironment, []);
  const report = formatReport(log, env, gpu);

  return (
    <aside
      data-testid="room-debug"
      aria-label="Room diagnostics"
      className="fixed left-1/2 top-2 z-[10000] max-h-[70vh] w-[min(460px,calc(100vw-16px))] -translate-x-1/2 overflow-auto rounded border-2 border-phosphor-mint bg-ink/95 p-3 font-mono text-xs text-inverse-on-surface"
    >
      <button
        type="button"
        onClick={() => void copyText(report).then((ok) => setCopied(ok ? 'done' : 'failed'))}
        className="mb-2 min-h-[44px] rounded border-2 border-phosphor-mint px-3 font-label text-label-lg text-phosphor-mint"
      >
        Copy report
      </button>
      <span role="status" className="ms-2">
        {copied === 'done' ? 'Copied' : copied === 'failed' ? 'Copy failed: select the text below' : ''}
      </span>
      <pre className="whitespace-pre-wrap [overflow-wrap:anywhere]" dir="ltr">
        {report}
      </pre>
    </aside>
  );
}
