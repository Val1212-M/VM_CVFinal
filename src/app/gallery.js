// Gallery grid (owner: Milo). Object URLs are revoked on every re-render.
import { formatDate } from './ui.js';

let urls = [];

export function renderGallery(list, emptyEl, sprites, { onOpen, onDownload, onDelete }) {
  urls.forEach((u) => URL.revokeObjectURL(u));
  urls = [];
  list.replaceChildren();
  emptyEl.hidden = sprites.length > 0;
  for (const s of sprites) {
    const li = document.createElement('li');
    li.className = 'gallery-item';
    li.dataset.id = s.id;

    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'gallery-open';
    open.setAttribute('aria-label', `Open ${s.name}`);
    const img = document.createElement('img');
    const url = URL.createObjectURL(s.sprite); urls.push(url);
    img.src = url; img.alt = ''; img.className = 'pixelated';
    img.width = s.width; img.height = s.height;
    open.append(img);
    open.addEventListener('click', () => onOpen(s));

    const name = document.createElement('p');
    name.className = 'gallery-name';
    name.textContent = s.name;                         // user-derived: textContent only
    const meta = document.createElement('p');
    meta.className = 'caption';
    meta.textContent = `${s.width} × ${s.height} px · ${s.settings.paletteSize} colors · ${formatDate(s.createdAt)}`;

    const row = document.createElement('div');
    row.className = 'row row-tight';
    const dl = document.createElement('button');
    dl.type = 'button'; dl.className = 'btn btn-small'; dl.textContent = 'Download';
    dl.setAttribute('aria-label', `Download ${s.name}`);
    dl.addEventListener('click', () => onDownload(s));
    const del = document.createElement('button');
    del.type = 'button'; del.className = 'btn btn-small btn-danger-quiet'; del.textContent = 'Delete';
    del.setAttribute('aria-label', `Delete ${s.name}`);
    del.addEventListener('click', () => onDelete(s));
    row.append(dl, del);

    li.append(open, name, meta, row);
    list.append(li);
  }
}
