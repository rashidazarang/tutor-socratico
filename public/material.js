const MAX_PHOTO_BYTES = 205 * 1024;
const MAX_INPUT_BYTES = 32 * 1024 * 1024;
const LONG_EDGE = 1440;

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('No pudimos leer la imagen. Prueba con una foto JPG, PNG o WebP.'));
    image.src = url;
  });
}

function encodeJpeg(canvas, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob?.type === 'image/jpeg') resolve(blob);
      else reject(new Error('El dispositivo no pudo preparar la foto. Prueba con una imagen más pequeña.'));
    }, 'image/jpeg', quality);
  });
}

function readDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo abrir la foto preparada.'));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });
}

async function normalizeImage(image, transcript = '') {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', {alpha: false});
  if (!context) throw new Error('El navegador no pudo preparar la imagen.');
  const sourceEdge = Math.max(image.naturalWidth, image.naturalHeight);
  if (!sourceEdge) throw new Error('La imagen está vacía.');
  let targetEdge = Math.min(sourceEdge, LONG_EDGE);
  try {
    while (targetEdge > 0) {
      const scale = targetEdge / sourceEdge;
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.imageSmoothingQuality = 'high';
      context.fillStyle = 'white';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      let blob;
      for (const quality of [0.88, 0.75, 0.63]) {
        blob = await encodeJpeg(canvas, quality);
        if (blob.size <= MAX_PHOTO_BYTES) {
          return {data: await readDataUrl(blob), transcript, width: canvas.width, height: canvas.height};
        }
      }
      // Reduce both dimensions proportionally when adjusting JPEG quality alone is insufficient.
      targetEdge = Math.floor(targetEdge * Math.sqrt(MAX_PHOTO_BYTES / blob.size) * 0.94);
    }
    throw new Error('La foto supera el tamaño admitido. Intenta fotografiar una parte de la página.');
  } finally {
    // Release the backing bitmap promptly on memory-constrained phones.
    canvas.width = canvas.height = 1;
  }
}

export async function preparePhoto(file) {
  if (!(file instanceof Blob) || !file.size) throw new Error('Selecciona una foto que puedas abrir en este dispositivo.');
  if (file.size > MAX_INPUT_BYTES) throw new Error('La foto supera 32 MB. Prueba con una versión más pequeña.');
  if ((file.type && !file.type.startsWith('image/')) || file.type === 'image/svg+xml' || /\.svgz?$/i.test(file.name || '')) {
    throw new Error('Elige una foto JPG, PNG o WebP.');
  }
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    return await normalizeImage(image);
  } finally {
    URL.revokeObjectURL(url);
  }
}

const samplePages = [
  {
    file: 'masa-y-volumen.svg',
    transcript: 'Masa y volumen. Dos bloques tienen el mismo volumen, 100 cm³. La madera tiene 70 g de masa y el aluminio, 270 g. Densidad = masa ÷ volumen.',
  },
  {
    file: 'flotar-en-agua.svg',
    transcript: 'Flotar en agua. Un bloque de madera de 70 g flota, parcialmente sumergido, mientras que una moneda de 5 g se hunde. El agua tiene una densidad aproximada de 1 g/cm³.',
  },
];

export async function sampleMaterial() {
  const photos = [];
  for (const page of samplePages) {
    const image = await loadImage(new URL('./sample/' + page.file, import.meta.url).href);
    photos.push(await normalizeImage(image, page.transcript));
  }
  return {
    text: '¿Por qué flota un bloque de madera aunque pese más que una moneda?',
    excerpt: '',
    photos,
  };
}
