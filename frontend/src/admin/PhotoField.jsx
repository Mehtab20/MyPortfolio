import { useRef, useState } from 'react';
import { adminFetch } from './data';
import { photoOf } from '../data/site';

const SIZE = 640; // px, square: enough for the 320 px hero on sharp screens
const MAX_FILE = 20 * 1024 * 1024;

/** Centre-crop to a square, shrink to SIZE and encode (WebP where the browser can, else JPEG). */
async function squarePicture(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('That file couldn’t be opened as a picture.'));
      i.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const out = Math.min(SIZE, side);
    const canvas = document.createElement('canvas');
    canvas.width = out;
    canvas.height = out;
    canvas.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, out, out);
    const encode = (type) => new Promise((resolve) => canvas.toBlob(resolve, type, 0.86));
    let blob = await encode('image/webp');
    if (!blob || blob.type !== 'image/webp') blob = await encode('image/jpeg');
    if (!blob) throw new Error('That picture couldn’t be prepared. Try another one.');
    const data = await new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1]);
      r.readAsDataURL(blob);
    });
    return { contentType: blob.type, data, width: out, height: out };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The profile photo: preview, replace, or go back to the one built into the site. Saved with the draft. */
export default function PhotoField({ value, onChange }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const uploaded = Boolean(value.photo);

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return setMsg('Choose a picture file (JPEG, PNG or WebP).');
    if (file.size > MAX_FILE) return setMsg('That file is over 20 MB. Choose a smaller picture.');
    setBusy(true);
    setMsg('Uploading…');
    try {
      const picture = await squarePicture(file);
      const { url } = await adminFetch('upload-image', { body: picture });
      onChange({ ...value, photo: url });
      setMsg('New photo ready. Save draft or Publish to use it on the site.');
    } catch (err) {
      setMsg(err.message === 'OFFLINE' ? 'Can’t reach the server. Check your connection and try again.' : err.message || 'Upload failed. Try again.');
    } finally {
      setBusy(false);
    }
  };
  const useOriginal = () => {
    const rest = { ...value };
    delete rest.photo;
    onChange(rest);
    setMsg('Back to the original photo. Save draft or Publish to use it.');
  };

  return (
    <fieldset className="adm-group adm-photo">
      <legend>Profile photo</legend>
      <div className="adm-photo__row">
        <img className="adm-photo__img" src={photoOf(value)} alt={uploaded ? 'New profile photo' : 'Current profile photo (built into the site)'} width="96" height="96" />
        <div className="adm-photo__tools">
          <input ref={input} type="file" accept="image/*" className="adm-sr" id="adm-photo-file" onChange={pick} disabled={busy} />
          <button type="button" className="adm-btn" onClick={() => input.current?.click()} disabled={busy}>{busy ? 'Uploading…' : 'Change photo'}</button>
          {uploaded && <button type="button" className="adm-btn adm-btn--ghost" onClick={useOriginal} disabled={busy}>Use the original photo</button>}
        </div>
      </div>
      <p className="adm-hint">Shown in the header and on the home page. It’s cropped to a square from the middle, so keep your face centred.</p>
      <p className="adm-msg" role="status" aria-live="polite">{msg}</p>
    </fieldset>
  );
}
