// The signed-in staff member's own profile photo: pick, take or remove it.
import { useRef, useState } from 'react';
import { Camera, ImagePlus, Trash2 } from 'lucide-react';
import { api, fileUrl, queryClient, upload } from '../lib/api.js';
import { initials } from '../lib/format.js';
import { useSession } from '../lib/session.jsx';
import { toast } from '../lib/toast.js';
import { Button, Dialog, cx } from './ui.jsx';

/** A square, centre-cropped JPEG no larger than 512 pixels, so uploads stay small on mobile data. */
async function squareJpeg(file, size = 512) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => fail(new Error('This image could not be opened')); i.src = url; });
    const side = Math.min(img.naturalWidth, img.naturalHeight); const out = Math.min(size, side);
    const canvas = document.createElement('canvas'); canvas.width = out; canvas.height = out;
    canvas.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, out, out);
    const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.86));
    return new File([blob], 'profile.jpg', { type: 'image/jpeg' });
  } finally { URL.revokeObjectURL(url); }
}

/** The round picture: the photo when there is one, otherwise initials. */
export const Face = ({ name, photo, className }) => (photo
  ? <img src={fileUrl(photo)} alt="" className={cx('shrink-0 rounded-full object-cover', className)} />
  : <span aria-hidden className={cx('grid shrink-0 place-items-center rounded-full font-semibold', className)}>{initials(name)}</span>);

/** Sheet with a large preview and the three choices. */
export function PhotoDialog({ onClose }) {
  const { me } = useSession(); const photo = me.user.photo; const choose = useRef(null); const camera = useRef(null); const [busy, setBusy] = useState(null);
  const save = async (id, what) => {
    setBusy(what);
    try { await api.put('/me/photo', { photo: id }); await queryClient.invalidateQueries({ queryKey: ['/me'] }); toast(id ? 'Profile photo updated' : 'Profile photo removed'); onClose(); } catch (e) { toast(e.message, 'bad'); } finally { setBusy(null); }
  };
  const picked = async (e, what) => {
    const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
    if (!file.type.startsWith('image/')) { toast('Choose an image file', 'bad'); return; }
    setBusy(what);
    try { const { id } = await upload(await squareJpeg(file)); await save(id, what); } catch (err) { toast(err.message, 'bad'); setBusy(null); }
  };
  return (
    <Dialog title="Profile photo" sub="Shown to your team in the app." onClose={onClose}>
      <div className="flex flex-col items-center pb-2">
        <Face name={me.user.name} photo={photo} className="size-32 bg-brand-wash text-4xl text-brand-text ring-4 ring-brand-wash" />
        <p className="mt-3 font-semibold">{me.user.name}</p>
      </div>
      <input ref={choose} type="file" accept="image/*" hidden onChange={(e) => picked(e, 'choose')} />
      <input ref={camera} type="file" accept="image/*" capture="user" hidden onChange={(e) => picked(e, 'camera')} />
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <Button kind="primary" icon={ImagePlus} busy={busy === 'choose'} disabled={Boolean(busy)} onClick={() => choose.current.click()}>{photo ? 'Choose a new photo' : 'Choose a photo'}</Button>
        <Button icon={Camera} busy={busy === 'camera'} disabled={Boolean(busy)} onClick={() => camera.current.click()}>Take a photo</Button>
        {photo && <Button kind="ghost" icon={Trash2} className="text-bad sm:col-span-2" busy={busy === 'remove'} disabled={Boolean(busy)} onClick={() => save(null, 'remove')}>Remove photo</Button>}
      </div>
    </Dialog>
  );
}
