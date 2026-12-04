export function setupCamera({ launch, nativeInput, dialog, video, shutter, close, fallback, onPhoto, report }) {
  let stream, requestId=0;
  function stop() {
    requestId++;
    stream?.getTracks().forEach(track => track.stop());
    stream = undefined; video.srcObject = null;
  }
  dialog.addEventListener('close', stop);
  window.addEventListener('pagehide', stop);
  close.onclick = () => dialog.close();
  fallback.onclick = () => { dialog.close(); nativeInput.click(); };
  launch.onclick = async () => {
    if (matchMedia('(pointer: coarse)').matches || !navigator.mediaDevices?.getUserMedia) {
      nativeInput.click();
      return;
    }
    const id = ++requestId;
    shutter.disabled = true;
    dialog.showModal();
    try {
      const available = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}, width:{ideal:1600}},audio:false});
      if (!dialog.open || id !== requestId) { available.getTracks().forEach(t=>t.stop()); return; }
      stream = available; video.srcObject=stream; await video.play(); shutter.disabled=false;
    } catch {
      if(id !== requestId) return;
      dialog.close();
      report('No se pudo abrir la cámara. Puedes permitir su uso en el navegador o elegir una foto del dispositivo.');
    }
  };
  shutter.onclick = async () => {
    if (!video.videoWidth) return;
    shutter.disabled = true;
    try {
      const c = document.createElement('canvas');
      c.width=video.videoWidth;c.height=video.videoHeight;
      c.getContext('2d').drawImage(video,0,0);
      const blob = await new Promise(resolve => c.toBlob(resolve,'image/jpeg',.94));
      if (!dialog.open) return;
      dialog.close();
      if (!blob) throw new Error();
      await onPhoto(new File([blob],'captura.jpg',{type:'image/jpeg'}));
    } catch { report('No se pudo capturar la foto. Vuelve a intentarlo o elige una imagen.'); }
    finally { shutter.disabled = false; }
  };
}

export function setupDictation({button,field,report,onUpdate,onRecording}) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let active;
  const stop = () => { if(active) {try {active.stop();} catch { /* Already stopped. */ }} };
  window.addEventListener('pagehide',stop);
  button.onclick=()=>{
    if(active) {stop();return;}
    if(!Recognition) {
      report('En este navegador puedes dictar con el micrófono del teclado o con el dictado del sistema.');
      field.focus();return;
    }
    const recognition=new Recognition();
    let failed=false;
    const previous=field.value.trimEnd();
    recognition.lang='es-MX';recognition.interimResults=true;recognition.continuous=false;
    recognition.onresult=event=>{
      const spoken=Array.from(event.results, item=>item[0].transcript).join(' ').trim();
      field.value=[previous,spoken].filter(Boolean).join(' ').slice(0,16000);
      onUpdate();
    };
    recognition.onerror=event=>{
      failed=true;
      const message=event.error==='not-allowed' ? 'Para dictar, permite el micrófono en el navegador.' :
        event.error==='no-speech' ? 'No se detectó voz. Puedes volver a dictar.' : 'El servicio de dictado del navegador no está disponible. Puedes usar el micrófono del teclado.';
      report(message);
    };
    recognition.onend=()=>{
      active=null;button.setAttribute('aria-pressed','false');button.querySelector('span').textContent='Dictar';
      field.readOnly=false;onRecording(false);onUpdate();
      if (!failed) report(field.value.trim()!==previous ? 'Dictado listo. Revisa el texto antes de enviarlo.' : 'Dictado terminado.');
      field.focus({preventScroll:true});
    };
    try {
      recognition.start();active=recognition;button.setAttribute('aria-pressed','true');
      button.querySelector('span').textContent='Terminar dictado';field.readOnly=true;onRecording(true);
      report('Dictando con el servicio de voz de tu navegador. Podrás editar el texto antes de enviarlo.');
    } catch { report('No se pudo iniciar el dictado. Revisa el permiso del micrófono.'); }
  };
  return stop;
}
