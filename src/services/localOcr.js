let scriptPromise;
function loadEngine() {
  if (window.Tesseract?.createWorker) return Promise.resolve(window.Tesseract);
  if (!scriptPromise) scriptPromise = new Promise((resolve,reject) => {
    const script = document.createElement('script');
    script.src = new URL('/ocr/tesseract.min.js', window.location.origin).href;
    script.onload = () => window.Tesseract?.createWorker ? resolve(window.Tesseract) : fail();
    function fail() { script.remove(); scriptPromise = undefined; reject(new Error('OCR indisponível')); }
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return scriptPromise;
}
export async function prepareImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((resolve,reject) => { img.onload = resolve; img.onerror = reject; img.src = url; });
    if (!img.naturalWidth || !img.naturalHeight) throw new Error('Imagem inválida');
    const scale = Math.min(1, 2200 / Math.max(img.naturalWidth,img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1,Math.round(img.naturalWidth*scale));
    canvas.height = Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas indisponível');
    ctx.fillStyle = '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    return canvas;
  } finally { URL.revokeObjectURL(url); }
}
export async function createLocalWorker(logger) {
  const engine = await loadEngine();
  const base = new URL('/ocr/', window.location.origin).href;
  return engine.createWorker('por', 1, {
    workerPath: base+'worker.min.js', corePath: base+'core', langPath: base+'lang',
    workerBlobURL: false, cacheMethod: 'none', logger,
  });
}

// Second pass on a separate canvas: preserve the original; boost contrast for faded print.
export function enhanceDocument(canvas) {
  const next=document.createElement('canvas');
  next.width=canvas.width; next.height=canvas.height;
  const ctx=next.getContext('2d');
  if(!ctx) return canvas;
  ctx.drawImage(canvas,0,0);
  const image=ctx.getImageData(0,0,next.width,next.height);
  for(let i=0;i<image.data.length;i+=4){
    const gray=.299*image.data[i]+.587*image.data[i+1]+.114*image.data[i+2];
    const v=Math.max(0,Math.min(255,(gray-128)*1.45+128));
    image.data[i]=image.data[i+1]=image.data[i+2]=v;
  }
  ctx.putImageData(image,0,0); return next;
}
