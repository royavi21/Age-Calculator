import { useState, type FormEvent } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import { AVATAR_COLORS, type Person } from '../lib/types';
import { newId, useStore } from '../state/store';
import { Avatar } from './Avatar';
import { DateField } from './DateField';
import { Button, Sheet, cx, focusFirstInvalid } from './ui';

/** Centre-crops and shrinks a photo so it stays small in storage and backups. */
async function toThumbnail(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 160;
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    canvas.getContext('2d')!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 160, 160);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function PersonForm({ person, initialDob, initialTime, onClose }: { person?: Person; initialDob?: string; initialTime?: string; onClose: () => void }) {
  const { save, notify, people } = useStore();
  const [name, setName] = useState(person?.name ?? '');
  const [dob, setDob] = useState(person?.dob ?? initialDob ?? '');
  const [time, setTime] = useState(person?.time ?? initialTime ?? '');
  const [color, setColor] = useState(person?.color ?? people.length % AVATAR_COLORS.length);
  const [photo, setPhoto] = useState(person?.photo);
  const [touched, setTouched] = useState(false);
  const [tried, setTried] = useState(false);
  const nameError = (touched || tried) && !name.trim();

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setTried(true);
    if (!name.trim() || !dob) return focusFirstInvalid(e.currentTarget);
    const row: Person = { id: person?.id ?? newId(), name: name.trim(), dob, color, updatedAt: Date.now() };
    if (time) row.time = time;
    if (photo) row.photo = photo;
    if (await save('people', row, person ? `Updated ${row.name}` : `Saved ${row.name}`)) onClose();
  }

  return (
    <Sheet title={person ? 'Edit birthday' : 'Add birthday'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-2">
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <Avatar person={{ name: name || '?', color, photo }} size={64} />
          <label className="btn btn-secondary cursor-pointer">
            <Camera size={18} aria-hidden /> {photo ? 'Change photo' : 'Add photo'}
            <input type="file" accept="image/*" className="sr-only" onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              try { setPhoto(await toThumbnail(file)); } catch { notify('That image could not be opened. Try a JPG or PNG.', 'error'); }
            }} />
          </label>
          {photo && <Button variant="ghost" icon={Trash2} onClick={() => setPhoto(undefined)}>Remove photo</Button>}
        </div>
        <fieldset className="pb-3">
          <legend className="field-label">Avatar colour</legend>
          <div className="flex flex-wrap gap-1">
            {AVATAR_COLORS.map((c, i) => (
              <label key={c} className="grid size-11 cursor-pointer place-items-center">
                <input type="radio" name="color" className="peer sr-only" checked={color === i} onChange={() => setColor(i)} aria-label={`Colour ${i + 1}`} />
                <span className={cx('size-7 rounded-full peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-accent', color === i && 'ring-2 ring-ink ring-offset-2 ring-offset-raised')} style={{ background: c }} />
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label className="field-label" htmlFor="person-name">Name</label>
          <input id="person-name" data-autofocus className="input" value={name} maxLength={80} autoComplete="off"
            aria-invalid={nameError || undefined} aria-describedby="person-name-error"
            onChange={(e) => { setName(e.target.value); setTried(false); setTouched(false); }} onBlur={() => setTouched(true)} />
          <p id="person-name-error" className="field-error" role="alert">{nameError ? 'Enter a name for this birthday.' : ''}</p>
        </div>
        <DateField label="Date of birth" value={dob} onChange={setDob} noFuture showRequired={tried} />
        <div>
          <label className="field-label" htmlFor="person-time">Time of birth (optional)</label>
          <input id="person-time" type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
        <div className="flex justify-end gap-2 pt-4">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">Save birthday</Button>
        </div>
      </form>
    </Sheet>
  );
}
