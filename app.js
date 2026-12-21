const video = document.getElementById('camera');
const photo = document.getElementById('photo');
const canvas = document.getElementById('overlay');
const ctx = canvas.getContext('2d');
const placeholder = document.getElementById('placeholder');
const engineStatus = document.getElementById('engineStatus');
const engineMessage = document.getElementById('engineMessage');
const startBtn = document.getElementById('startCamera');
const captureBtn = document.getElementById('capture');
const stopBtn = document.getElementById('stopCamera');
const imageInput = document.getElementById('imageInput');
let model = null, stream = null, mode = 'none', busy = false, liveScanning = false, lastScanAt = 0, scanFrame = 0;
const LIVE_SCAN_INTERVAL = 650; // milliseconds between AI scans on mobile

function setStatus(text, type='wait') {
  engineStatus.textContent = text;
  engineStatus.className = `status status-${type}`;
}
function clearOverlay() { ctx.clearRect(0,0,canvas.width,canvas.height); }
function setCanvasSize(w,h) { canvas.width = w; canvas.height = h; clearOverlay(); }
function activeSource() { return mode === 'camera' ? video : photo; }
function sourceReady() { const s=activeSource(); return mode==='camera' ? s.readyState>=2 : s.complete && s.naturalWidth>0; }

async function loadModel() {
  try {
    engineMessage.textContent = 'กำลังโหลดโมเดลตรวจจับวัตถุ…';
    model = await cocoSsd.load({base:'lite_mobilenet_v2'});
    setStatus('AI พร้อมใช้งาน','ready');
    engineMessage.textContent = 'AI พร้อมแล้ว · เปิดกล้องเพื่อเริ่มสแกนอัตโนมัติ';
    if (mode === 'camera' && stream) startLiveScan();
  } catch (e) {
    setStatus('โหลด AI ไม่สำเร็จ','error');
    engineMessage.textContent = 'ตรวจสอบอินเทอร์เน็ตแล้วรีเฟรชหน้าเว็บเพื่อโหลดโมเดล';
    console.error(e);
  }
}
function stopCamera() {
  stopLiveScan();
  if(stream) stream.getTracks().forEach(t=>t.stop());
  stream=null; video.pause(); video.srcObject=null;
  video.hidden=true; photo.hidden=true; mode='none';
  placeholder.hidden=false; captureBtn.disabled=true; stopBtn.disabled=true;
  startBtn.disabled=false; clearOverlay();
}
async function startCamera() {
  if(!navigator.mediaDevices?.getUserMedia) {
    alert('เบราว์เซอร์นี้ไม่รองรับกล้อง กรุณาเปิดผ่าน HTTPS หรือ localhost'); return;
  }
  try {
    stopCamera();
    stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}});
    video.srcObject=stream; video.hidden=false; photo.hidden=true; mode='camera';
    await video.play();
    placeholder.hidden=true; captureBtn.disabled=!model; stopBtn.disabled=false; startBtn.disabled=true;
    setCanvasSize(video.videoWidth,video.videoHeight);
    if (model) startLiveScan();
    else engineMessage.textContent = 'กำลังรอ AI โหลดเสร็จ… กล้องพร้อมแล้ว';
  } catch(e) { alert('ไม่สามารถเปิดกล้องได้ กรุณาอนุญาตสิทธิ์กล้องในการตั้งค่าเบราว์เซอร์'); console.error(e); }
}
function startLiveScan() {
  if (liveScanning || mode !== 'camera' || !model) return;
  liveScanning = true;
  lastScanAt = 0;
  engineMessage.textContent = 'กำลังสแกนวัตถุแบบสด · AI ทำงานบนอุปกรณ์';
  scanFrame = requestAnimationFrame(liveScanTick);
}
function stopLiveScan() {
  liveScanning = false;
  if (scanFrame) cancelAnimationFrame(scanFrame);
  scanFrame = 0;
}
async function liveScanTick(now) {
  if (!liveScanning) return;
  if (!busy && sourceReady() && now - lastScanAt >= LIVE_SCAN_INTERVAL) {
    lastScanAt = now;
    busy = true;
    try {
      const t = performance.now();
      const predictions = await model.detect(video, 20, 0.45);
      const ms = Math.round(performance.now() - t);
      if (liveScanning && mode === 'camera') {
        drawPredictions(predictions, video.videoWidth, video.videoHeight);
        showResults(predictions, ms);
        engineMessage.textContent = `สแกนสด · พบ ${predictions.length} รายการ · ${ms} ms`;
      }
    } catch (e) {
      engineMessage.textContent = 'สแกนไม่สำเร็จ กำลังลองใหม่…';
      console.error(e);
    } finally { busy = false; }
  }
  if (liveScanning) scanFrame = requestAnimationFrame(liveScanTick);
}
function drawPredictions(predictions, sourceW, sourceH) {
  const box=canvas.getBoundingClientRect();
  const scale=Math.min(box.width/sourceW,box.height/sourceH);
  const drawW=sourceW*scale, drawH=sourceH*scale;
  const ox=(box.width-drawW)/2, oy=(box.height-drawH)/2;
  canvas.width=Math.round(box.width*devicePixelRatio); canvas.height=Math.round(box.height*devicePixelRatio);
  ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);
  ctx.clearRect(0,0,box.width,box.height);
  predictions.forEach(p=>{
    const [x,y,w,h]=p.bbox;
    const dx=ox+x*scale, dy=oy+y*scale, dw=w*scale, dh=h*scale;
    ctx.strokeStyle='#55e2dc';ctx.lineWidth=2.5;ctx.strokeRect(dx,dy,dw,dh);
    const label=`${p.class} ${(p.score*100).toFixed(0)}%`;
    ctx.font='600 12px Arial'; const tw=ctx.measureText(label).width;
    ctx.fillStyle='#55e2dc';ctx.fillRect(dx,Math.max(0,dy-23),tw+14,22);
    ctx.fillStyle='#062027';ctx.fillText(label,dx+7,Math.max(15,dy-8));
  });
}
function showResults(predictions, ms) {
  document.getElementById('objectCount').textContent=predictions.length;
  document.getElementById('processTime').textContent=`${ms} ms`;
  const list=document.getElementById('detectionList');
  if(!predictions.length){list.innerHTML='<div class="empty">ไม่พบวัตถุที่โมเดลรู้จักในภาพนี้</div>';return;}
  list.innerHTML=predictions.map(p=>`<div class="detection-row"><span>${escapeHtml(p.class)}</span><span class="confidence">${(p.score*100).toFixed(1)}%</span></div>`).join('');
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
async function detect() {
  if(!model || busy || !sourceReady()) return;
  busy=true; captureBtn.disabled=true; engineMessage.textContent='AI กำลังวิเคราะห์ภาพ…';
  try {
    const source=activeSource(), w=mode==='camera'?video.videoWidth:photo.naturalWidth, h=mode==='camera'?video.videoHeight:photo.naturalHeight;
    const t=performance.now();
    const predictions=await model.detect(source,20,0.45);
    const ms=Math.round(performance.now()-t);
    setCanvasSize(w,h); drawPredictions(predictions,w,h); showResults(predictions,ms);
    engineMessage.textContent=`วิเคราะห์เสร็จแล้ว · ${predictions.length} รายการ · ทำงานบนอุปกรณ์`;
  } catch(e) { engineMessage.textContent='เกิดข้อผิดพลาดในการวิเคราะห์'; console.error(e); }
  finally {busy=false;captureBtn.disabled=!model || mode==='none';}
}
startBtn.addEventListener('click',startCamera);
stopBtn.addEventListener('click',stopCamera);
captureBtn.addEventListener('click',detect);
imageInput.addEventListener('change',e=>{
  const file=e.target.files?.[0]; if(!file)return;
  if(!file.type.startsWith('image/')){alert('กรุณาเลือกไฟล์ภาพ');return;}
  stopCamera(); const url=URL.createObjectURL(file);
  photo.onload=()=>{photo.hidden=false;placeholder.hidden=true;mode='image';setCanvasSize(photo.naturalWidth,photo.naturalHeight);captureBtn.disabled=!model;stopBtn.disabled=false;startBtn.disabled=false;detect();URL.revokeObjectURL(url);};
  photo.src=url;
});
document.getElementById('clearResults').addEventListener('click',()=>{
  clearOverlay();document.getElementById('objectCount').textContent='0';document.getElementById('processTime').textContent='—';document.getElementById('detectionList').innerHTML='<div class="empty">ยังไม่มีผลการวิเคราะห์</div>';
});
if('serviceWorker' in navigator && location.protocol.startsWith('http')) window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(console.warn));
loadModel();

// PWA install prompt (supported mainly by Chromium browsers)
let installPrompt = null;
const installBtn = document.getElementById('installApp');
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault(); installPrompt = event; installBtn.hidden = false;
});
installBtn?.addEventListener('click', async () => {
  if (!installPrompt) {
    alert('Android: เปิดเมนู ⋮ ใน Chrome แล้วเลือกติดตั้งแอป หรือ Add to Home screen\n iPhone: เปิดใน Safari กด Share แล้วเลือก Add to Home Screen');
    return;
  }
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null; installBtn.hidden = true;
});
window.addEventListener('appinstalled', () => { installBtn.hidden = true; });
