import { defaultActions, getLocale, setLocale, t, translatePage } from './i18n.js';
import { preparePhoto, sampleMaterial } from './material.js';
import { setupCamera, setupDictation } from './capture.js';
import { loadSession, writeSession, parseReply, contextFor } from './session.js';
import { action, element, renderDraft, renderTurn } from './view.js';

const byId=id=>document.getElementById(id);
const app=byId('app'), field=byId('message'), excerpt=byId('excerpt'), log=byId('chat-log');
const settings=byId('settings-dialog'), keyInput=byId('api-key'), providerSelect=byId('provider');
const names={openai:'OpenAI',anthropic:'Claude',deepseek:'DeepSeek'};
const state={provider:'openai', key:'', remember:false, turns:[], photos:[], recording:false, busy:false, loading:false};
let pendingAction=null, request=null, saveTimer, writeQueue=Promise.resolve(), revision=0, storageConflict=false, ready=false;
const allPhotos=()=>state.turns.flatMap(t=>t.photos || []);
const waiting=()=>state.turns.at(-1)?.role==='user';
const progressPrompts = ['es','en'].map(locale => t('progressPrompt', {}, locale));
const shownStatus=(text,error=false)=>{
  const s=byId('status');s.textContent=text;s.classList.toggle('error',error);
};
function persist() {
  if(!state.remember || !ready) return;
  clearTimeout(saveTimer);saveTimer=undefined;
  const snapshot={version:1,provider:state.provider,turns:state.turns.slice(),photos:state.photos.slice(),draft:field.value,excerpt:excerpt.value};
  queueStorage(snapshot);
}
function queueStorage(snapshot) {
  writeQueue=writeQueue.then(async()=>{
    if(storageConflict) return;
    revision=await writeSession(snapshot,revision);
  }).catch(error=>{
    if(error?.name==='InvalidStateError') {
      storageConflict=true;state.remember=false;
      shownStatus(t('saveConflict'),true);
    } else shownStatus(t('saveFailed'),true);
  });
}
function discardSaved() {
  clearTimeout(saveTimer);queueStorage({});
}
function edited(){sync();if(state.remember) {clearTimeout(saveTimer);saveTimer=setTimeout(persist,350);}}
window.addEventListener('pagehide',()=>{if(state.remember && saveTimer) persist();});
function sync() {
  const started=state.turns.length>0;
  const incomplete=waiting(), blocked=!ready || state.loading || state.busy || incomplete;
  app.classList.toggle('started',started);
  const hasDraft=Boolean(field.value.trim() || excerpt.value.trim() || state.photos.length);
  byId('example').hidden=started || hasDraft;
  byId('submit-label').textContent=state.busy?t('thinking'):started?t('send'):t('start');
  byId('submit').disabled=blocked || state.recording || !hasDraft;
  byId('submit').setAttribute('aria-busy',String(state.busy));
  for(const id of ['pick-photos','take-photo']) byId(id).disabled=blocked || state.recording || allPhotos().length+state.photos.length>=10;
  for(const id of ['example','add-text','dictate']) byId(id).disabled=blocked;
  field.disabled=excerpt.disabled=blocked;
  byId('language').disabled=state.busy || state.loading || state.recording;
  byId('open-settings').disabled=state.busy || state.recording || state.loading || !ready;
  byId('new-session').disabled=state.busy || state.loading || state.recording;
  byId('retry').hidden=!incomplete || state.busy;
  editLast.hidden=byId('retry').hidden;
  stopButton.hidden=!state.busy;
  byId('dictate').disabled=blocked;
  const quick=byId('quick-actions');quick.replaceChildren();
  if(!blocked && !state.recording) {
    const last = state.turns.at(-1);
    if (last?.role === 'assistant') {
      const suggestions = (last.locale || 'es') === getLocale() ? last.suggestions || defaultActions() : defaultActions();
      suggestions.forEach(s => quick.append(action(s, 'chip', () => submitTurn(s))));
    }
  }
}
function drawDraft() {
  renderDraft(byId('draft-photos'),state.photos,allPhotos().length,i=>{
    if(state.busy || state.loading || waiting()) return;
    state.photos.splice(i,1);drawDraft();edited();
  });sync();
}
function showExcerpt(open){
  byId('excerpt-area').hidden=!open;byId('add-text').setAttribute('aria-expanded',String(open));
}
function append(turn,scroll=true) {
  state.turns.push(turn);const article=renderTurn(turn,allPhotos());log.append(article);
  if(scroll) requestAnimationFrame(()=>{
    const rect=article.getBoundingClientRect();if(rect.top<0 || rect.bottom>innerHeight) article.scrollIntoView({block:'start',behavior:'instant'});
  });
  return article;
}
const editLast=action(t('editSend'),'text-link',()=>{
  if(!waiting() || state.busy) return;
  const last=state.turns.at(-1);
  if((field.value.trim() || excerpt.value.trim() || state.photos.length) && !confirm(t('replaceDraft'))) return;
  state.turns.pop(); log.lastElementChild?.remove();
  field.value=last.text || '';excerpt.value=last.excerpt || '';state.photos=(last.photos || []).map(({id,...p})=>p);
  field.placeholder=state.turns.length?t('replyPlaceholder'):t('initialPlaceholder');
  showExcerpt(Boolean(excerpt.value));shownStatus('');drawDraft();persist();field.focus();
});
const stopButton=action(t('stopReply'),'text-link',()=>request?.abort());
byId('retry').after(editLast,stopButton);
function openSettings(after=null) {
  pendingAction=after;providerSelect.value=state.provider;keyInput.value='';
  byId('remember-session').checked=state.remember;byId('remember-session').disabled=storageConflict;
  byId('settings-error').textContent='';updateSettings();
  settings.showModal();if(!state.key) keyInput.focus();
}
function updateSettings() {
  const hasKey=Boolean(state.key && providerSelect.value===state.provider);
  keyInput.placeholder=hasKey?t('connectedKey'):t('pasteKey');
  byId('forget-key').hidden=!hasKey;
  byId('provider-note').textContent=state.turns.length && providerSelect.value!==state.provider
    ? t('providerSwitch', {name:names[providerSelect.value]})
    : t('providerPhotos', {name:names[providerSelect.value]});
  byId('save-settings').textContent=pendingAction?t('connectSend'):t('saveSettings');
}
byId('open-settings').onclick=()=>openSettings();
byId('close-settings').onclick=()=>settings.close();
providerSelect.onchange=()=>{keyInput.value='';updateSettings();};
byId('forget-key').onclick=()=>{state.key='';keyInput.value='';updateSettings();byId('settings-error').textContent=t('keyRemoved');};
settings.addEventListener('close',()=>{keyInput.value='';pendingAction=null;});
byId('settings-form').onsubmit=e=>{
  e.preventDefault();
  const provider=providerSelect.value;
  const key=keyInput.value.trim() || (state.provider===provider?state.key:'');
  if((pendingAction && !key) || (key && !/^[\x21-\x7e]{1,2048}$/.test(key))) {
    byId('settings-error').textContent=t('invalidKey', {name:names[provider]});keyInput.focus();return;
  }
  const previousRemember=state.remember;
  state.provider=provider;state.key=key;state.remember=byId('remember-session').checked;
  if(state.remember) persist(); else if(previousRemember) discardSaved();
  const next=pendingAction;settings.close();keyInput.value='';sync();
  if(next) next();
};
async function requestReply() {
  if(state.busy || !waiting()) return;
  if(!state.key){openSettings(requestReply);return;}
  state.busy=true;request=new AbortController();sync();shownStatus(t('reading'));
  let deadline;
  try {
    const messages=contextFor(state.turns);
    const body=JSON.stringify({provider:state.provider,locale:getLocale(),messages});
    if(new Blob([body]).size>4200000) throw new Error(t('payloadLimit'));
    deadline=setTimeout(()=>request?.abort(),60000);
    const response=await fetch('/api/tutor',{method:'POST',headers:{'Content-Type':'application/json','Accept-Language':getLocale(),'Authorization':'Bearer '+state.key},body,signal:request.signal,cache:'no-store',credentials:'omit'});
    const json=await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(json.error || t('serviceFailed', {status:response.status}));
    if(typeof json.text!=='string' || !json.text.trim()) throw new Error(t('emptyAnswer'));
    const reply=parseReply(json.text, getLocale());
    if(!reply.text) throw new Error(t('missingExplanation'));
    append({role:'assistant',...reply,locale:getLocale(),model:json.model});shownStatus('');persist();
  } catch(error) {
    const interrupted=request.signal.aborted;
    shownStatus(interrupted ? t('interrupted') :
      error instanceof TypeError ? t('offline') : error.message,true);
  } finally {
    clearTimeout(deadline);request=null;state.busy=false;sync();
  }
}
function submitTurn(quickText) {
  if(!ready || state.busy || state.loading || state.recording || waiting()) return;
  const ownDraft=typeof quickText!=='string';
  const text=ownDraft?field.value.trim():quickText;
  const source=ownDraft?excerpt.value.trim():'', batch=ownDraft?state.photos:[];
  if(!text && !source && !batch.length) return;
  if(!state.key) {openSettings(()=>submitTurn(quickText));return;}
  const prior=field.getBoundingClientRect();
  const offset=allPhotos().length,first=!state.turns.length;
  const turn={role:'user',text,excerpt:source,photos:batch.map((p,i)=>({...p,id:offset+i+1}))};
  const article=append(turn,false);
  if(ownDraft) {field.value='';excerpt.value='';state.photos=[];showExcerpt(false);}
  field.placeholder=t('replyPlaceholder');
  drawDraft();sync();persist();
  if(first && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const bubble=article.querySelector('.turn-body'),to=bubble.getBoundingClientRect();
    bubble.animate([{transform:'translateY('+Math.round(prior.top-to.top)+'px)',opacity:.45},{transform:'translateY(0)',opacity:1}],{duration:240,easing:'ease-out'});
  } else if(article.getBoundingClientRect().bottom>innerHeight) article.scrollIntoView({block:'nearest'});
  requestReply();
}
byId('composer').onsubmit=e=>{e.preventDefault();submitTurn();};
field.maxLength=16000;excerpt.maxLength=40000;
field.oninput=excerpt.oninput=edited;
field.onkeydown=e=>{if((e.ctrlKey || e.metaKey) && e.key==='Enter') {e.preventDefault();submitTurn();}};
byId('retry').onclick=requestReply;
byId('add-text').onclick=()=>{showExcerpt(byId('excerpt-area').hidden);if(!byId('excerpt-area').hidden) excerpt.focus();};
byId('pick-photos').onclick=()=>byId('file-input').click();
async function addFiles(files) {
  if(!files.length || state.loading || state.busy || waiting()) return;
  state.loading=true;sync();shownStatus(t('preparingPhotos'));
  const remaining=10-allPhotos().length-state.photos.length;
  const errors=[];
  for(const file of Array.from(files).slice(0,remaining)){
    try {state.photos.push(await preparePhoto(file, getLocale()));}
    catch(error) {errors.push(error.message || t('unreadable'));}
  }
  if(files.length>remaining) errors.push(t('photoLimit'));
  state.loading=false;drawDraft();persist();
  shownStatus([...new Set(errors)].join(' '),!!errors.length);
}
for(const id of ['file-input','camera-input']) {
  byId(id).onchange=e=>{const files=Array.from(e.target.files);e.target.value='';addFiles(files);};
}
byId('example').onclick=async()=>{
  if(state.loading) return;
  state.loading=true;sync();shownStatus(t('preparingExample'));
  try {
    const example=await sampleMaterial(getLocale());field.value=example.text;excerpt.value=example.excerpt || '';
    state.photos=example.photos;showExcerpt(Boolean(excerpt.value));shownStatus('');
  } catch {shownStatus(t('exampleFailed'),true);}
  finally {state.loading=false;drawDraft();persist();}
};
setupCamera({launch:byId('take-photo'),nativeInput:byId('camera-input'),dialog:byId('camera-dialog'),video:byId('camera-video'),shutter:byId('shutter'),close:byId('close-camera'),fallback:byId('camera-fallback'),onPhoto:file=>addFiles([file]),report:text=>shownStatus(text,true)});
setupDictation({button:byId('dictate'),field,report:shownStatus,onUpdate:edited,onRecording:value=>{state.recording=value;sync();}});
byId('close-photo').onclick=()=>byId('photo-dialog').close();
byId('photo-dialog').addEventListener('close',()=>byId('photo-image').removeAttribute('src'));
byId('new-session').onclick=()=>{
  if(!confirm(t('resetConfirm'))) return;
  state.turns=[];state.photos=[];field.value=excerpt.value='';field.placeholder=t('initialPlaceholder');
  showExcerpt(false);log.replaceChildren();drawDraft();shownStatus('');if(state.remember)persist();field.focus();
};
byId('progress-button').onclick=()=>{
  const area=byId('progress-content');area.replaceChildren();
  const first=state.turns[0];area.append(element('h3','',t('startingPoint')),element('p','',first?.text || t('studyShared')));
  const idx=state.turns.findLastIndex((t,i)=>t.role==='user' && progressPrompts.includes(t.text) && state.turns[i+1]?.role==='assistant');
  if(idx>=0) area.append(element('h3','',t('lastReview')),renderTurn(state.turns[idx+1],allPhotos()));
  else area.append(element('p','fine-print',t('progressHelp')));
  const button=action(t('reviewProgress'),'pill',()=>{byId('progress-dialog').close();submitTurn(t('progressPrompt'));});
  button.disabled=state.busy || waiting() || state.recording;area.append(button);byId('progress-dialog').showModal();
};
byId('close-progress').onclick=()=>byId('progress-dialog').close();
async function init(){
  sync();
  try {
    const saved=await loadSession();revision=saved?.revision || 0;
    if(saved?.version===1 && Object.hasOwn(names,saved.provider) && Array.isArray(saved.turns)) {
      state.remember=true;state.provider=saved.provider;state.turns=saved.turns;state.photos=saved.photos || [];
      field.value=saved.draft || '';excerpt.value=saved.excerpt || '';showExcerpt(Boolean(excerpt.value));
      const photos=allPhotos();for(const turn of state.turns) log.append(renderTurn(turn,photos));
      if(state.turns.length) field.placeholder=t('replyPlaceholder');
      shownStatus(waiting()?t('restoredMessage'):t('restoredSession'));
    }
  } catch { /* Private or restricted browsers can still use an in-memory session. */ }
  ready=true;drawDraft();sync();
}
function refreshLanguage() {
  translatePage();
  field.placeholder=t(state.turns.length ? 'replyPlaceholder' : 'initialPlaceholder');
  editLast.textContent=t('editSend');stopButton.textContent=t('stopReply');
  const photos=allPhotos();
  log.replaceChildren(...state.turns.map(turn => renderTurn(turn,photos)));
  shownStatus(waiting() ? t('restoredMessage') : '');
  drawDraft();
}
byId('language').onchange = event => {
  setLocale(event.target.value);
  refreshLanguage();
};
translatePage();
init();
