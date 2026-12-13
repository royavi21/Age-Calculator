export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;opacity:0;top:0';
    // Inside an open dialog the textarea must live in the dialog to be selectable.
    (document.querySelector('dialog[open]') ?? document.body).appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

export const canNativeShare = () => typeof navigator.share === 'function';

export type ShareOutcome = 'shared' | 'cancelled' | 'copied' | 'failed';

/** Native share sheet when available, otherwise copy to clipboard. */
export async function shareOrCopy(data: { title: string; text: string; url?: string }): Promise<ShareOutcome> {
  if (canNativeShare()) {
    try {
      await navigator.share(data);
      return 'shared';
    } catch (err) {
      if ((err as Error).name === 'AbortError') return 'cancelled';
    }
  }
  return (await copyText(data.url ? `${data.text}\n${data.url}` : data.text)) ? 'copied' : 'failed';
}

/** Saves a text file. iOS home-screen apps get the share sheet ("Save to Files"). */
export async function saveFile(name: string, contents: string, preferShare: boolean): Promise<boolean> {
  if (preferShare && navigator.canShare) {
    const file = new File([contents], name, { type: 'application/json' });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return true;
      } catch (err) {
        if ((err as Error).name === 'AbortError') return false;
      }
    }
  }
  const url = URL.createObjectURL(new Blob([contents], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
