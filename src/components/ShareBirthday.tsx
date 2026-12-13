import { Copy, Share2 } from 'lucide-react';
import { useState } from 'react';
import { ageOn, nextBirthday } from '../lib/age';
import { parseISO } from '../lib/date';
import { formatDate, formatYMD, plural } from '../lib/format';
import { canNativeShare, copyText, shareOrCopy } from '../lib/share';
import { useStore } from '../state/store';
import { Button, Sheet } from './ui';

export function ShareBirthday({ name, dob, onClose }: { name?: string; dob: string; onClose: () => void }) {
  const { settings, today, notify } = useStore();
  const date = parseISO(dob)!;
  const age = ageOn(date, today, settings.leapRule);
  const next = nextBirthday(date, today, settings.leapRule);
  const who = name ? `${name}'s` : 'My';
  const [message, setMessage] = useState(() => [
    next.isToday ? `🎉 Happy birthday${name ? `, ${name}` : ' to me'}! Turning ${next.turning} today.` : `🎂 ${who} birthday`,
    `Born: ${formatDate(date, settings.dateFormat)}`,
    `Age: ${formatYMD(age)}`,
    next.isToday ? '' : `Next birthday: ${formatDate(next.date, settings.dateFormat)} (turning ${next.turning}), ${plural(next.daysRemaining, 'day')} to go 🥳`,
  ].filter(Boolean).join('\n'));

  return (
    <Sheet title={name ? `Share ${name}'s birthday` : 'Share your birthday'} onClose={onClose}>
      <label className="field-label" htmlFor="share-text">Message (you can edit it)</label>
      <textarea id="share-text" className="input min-h-40 py-3" rows={6} value={message} onChange={(e) => setMessage(e.target.value)} />
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button icon={Copy} onClick={async () => (await copyText(message)) ? notify('Message copied') : notify('Copying is blocked here. Select the text and copy it.', 'error')}>Copy message</Button>
        {canNativeShare() && (
          <Button variant="primary" icon={Share2} onClick={async () => {
            const result = await shareOrCopy({ title: `${who} birthday`, text: message });
            if (result === 'copied') notify('Sharing unavailable, so the message was copied');
            if (result === 'failed') notify('Could not share. Select the text and copy it.', 'error');
          }}>Share message</Button>
        )}
      </div>
    </Sheet>
  );
}
