import { t } from './i18n.js';

export function element(tag, cls, text) {
  const el=document.createElement(tag);
  if (cls) el.className=cls;
  if (text !== undefined) el.textContent=text;
  return el;
}
export function action(label, cls, handle) {
  const el=element('button',cls,label);el.type='button';el.onclick=handle;
  return el;
}

export function photoViewer(photo) {
  document.getElementById('photo-title').textContent=t('photoN', {n:photo.id});
  const image=document.getElementById('photo-image');
  image.src=photo.data;image.alt=t('studyImage', {n:photo.id});
  document.getElementById('photo-caption').textContent=photo.transcript || '';
  document.getElementById('photo-dialog').showModal();
}
function photoTile(photo) {
  const el=action('','photo-thumb',()=>photoViewer(photo));
  el.setAttribute('aria-label',t('openPhoto', {n:photo.id}));
  const img=element('img');img.src=photo.data;img.alt='';img.loading='lazy';
  el.append(img,element('span','',t('photoN', {n:photo.id})));return el;
}
export function renderDraft(place,photos,offset,remove) {
  place.replaceChildren();
  if (!photos.length) return;
  const grid=element('div','photo-grid');
  photos.forEach((photo,i)=>{
    const id=offset+i+1, item=element('div','photo-item');
    const drop=action(t('remove'),'text-link',()=>remove(i));
    drop.setAttribute('aria-label',t('removePhoto', {n:id}));
    item.append(photoTile({...photo,id}),drop);grid.append(item);
  });
  place.append(element('p','fine-print',t('photoCount', {n:offset+photos.length})),grid);
}

function richLine(parent,text,photos) {
  // User-supplied material and tutor replies are always rendered as text nodes.
  const parts=text.split(/(\*\*[^*\n]+\*\*|(?:Foto|Photo)\s+\d{1,2}\b)/gi);
  for (const part of parts) {
    if (part.startsWith('**') && part.endsWith('**')) {
      const strong=element('strong');richLine(strong,part.slice(2,-2),photos);parent.append(strong);
    } else {
      const match=/^(?:Foto|Photo)\s+(\d{1,2})$/i.exec(part);
      const photo=match && photos.find(x=>x.id===Number(match[1]));
      if (photo) parent.append(action(part,'text-link inline-source',()=>photoViewer(photo)));
      else parent.append(document.createTextNode(part));
    }
  }
}
export function renderTurn(turn,allPhotos) {
  const article=element('article','turn '+turn.role);
  const label=element('span','turn-label',turn.role==='user'?t('me'):t('tutor'));
  const body=element('div','turn-body');
  if(turn.text) {
    if(turn.role==='user') body.append(element('p','',turn.text));
    else {
      for(const paragraph of turn.text.split(/\n\s*\n/)) {
        const p=element('p');richLine(p,paragraph.replace(/^#{1,4}\s+/gm,''),allPhotos);body.append(p);
      }
    }
  }
  if(turn.excerpt || turn.photos?.length) {
    const details=element('details','sources');
    const pieces=[];
    if(turn.photos?.length) pieces.push(t(turn.photos.length === 1 ? 'onePhoto' : 'manyPhotos', {n:turn.photos.length}));
    if(turn.excerpt) pieces.push(t('textPassage'));
    details.append(element('summary','source-button',pieces.join(' · ')));
    if (turn.photos?.length) {
      const grid=element('div','photo-grid');
      turn.photos.forEach(p=>grid.append(photoTile(p)));details.append(grid);
    }
    if(turn.excerpt) details.append(element('blockquote','transcript',turn.excerpt));
    body.append(details);
  }
  article.append(label,body);return article;
}
