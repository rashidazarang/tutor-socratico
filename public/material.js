const MAX_PHOTO_BYTES = 205 * 1024;
const MAX_INPUT_BYTES = 32 * 1024 * 1024;
const LONG_EDGE = 1440;

const materials = {
  es: {
    unreadable: 'No pudimos leer la imagen. Prueba con una foto JPG, PNG o WebP.',
    encode: 'El dispositivo no pudo preparar la foto. Prueba con una imagen más pequeña.',
    read: 'No se pudo abrir la foto preparada.',
    canvas: 'El navegador no pudo preparar la imagen.',
    empty: 'La imagen está vacía.',
    tooLarge: 'La foto supera el tamaño admitido. Intenta fotografiar una parte de la página.',
    pickPhoto: 'Selecciona una foto que puedas abrir en este dispositivo.',
    inputSize: 'La foto supera 32 MB. Prueba con una versión más pequeña.',
    format: 'Elige una foto JPG, PNG o WebP.',
    sample: {
      text: '¿Por qué flota un bloque de madera aunque pese más que una moneda?',
      excerpt: 'El bloque tiene mayor masa, pero flota. La moneda, que tiene solo 5 g, se hunde.',
      pages: [
        {
          file: 'masa-y-volumen.svg',
          transcript: 'Masa y volumen. Dos bloques tienen el mismo volumen, 100 cm³. La madera tiene 70 g de masa y el aluminio, 270 g. Densidad = masa ÷ volumen.',
        },
        {
          file: 'flotar-en-agua.svg',
          transcript: 'Flotar en agua. Un bloque de madera de 70 g flota, parcialmente sumergido, mientras que una moneda de 5 g se hunde. El agua tiene una densidad aproximada de 1 g/cm³.',
        },
      ],
    },
  },
  en: {
    unreadable: 'We couldn’t read that image. Try a JPG, PNG, or WebP photo.',
    encode: 'Your device couldn’t prepare that photo. Try a smaller image.',
    read: 'We couldn’t open the prepared photo.',
    canvas: 'Your browser couldn’t prepare that image.',
    empty: 'The image is empty.',
    tooLarge: 'The photo is too large. Try photographing part of the page.',
    pickPhoto: 'Choose a photo you can open on this device.',
    inputSize: 'The photo is larger than 32 MB. Try a smaller version.',
    format: 'Choose a JPG, PNG, or WebP photo.',
    sample: {
      text: 'Why does a wooden block float even though it weighs more than a coin?',
      excerpt: 'The block has more mass, yet it floats. The coin has a mass of only 5 g, yet it sinks.',
      pages: [
        {
          file: 'mass-and-volume.svg',
          transcript: 'Mass and volume. Two blocks have the same volume of 100 cm³. The wooden block has a mass of 70 g and the aluminum block has a mass of 270 g. Density = mass ÷ volume.',
        },
        {
          file: 'floating-in-water.svg',
          transcript: 'Floating in water. A 70 g wooden block floats partly underwater, while a 5 g coin sinks. Water has a density of approximately 1 g/cm³.',
        },
      ],
    },
  },
};

function materialFor(locale) {
  return /^en(?:-|$)/i.test(locale) ? materials.en : materials.es;
}

function loadImage(url, copy) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(copy.unreadable));
    image.src = url;
  });
}

function encodeJpeg(canvas, quality, copy) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob?.type === 'image/jpeg') resolve(blob);
      else reject(new Error(copy.encode));
    }, 'image/jpeg', quality);
  });
}

function readDataUrl(blob, copy) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(copy.read));
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });
}

async function normalizeImage(image, copy, transcript = '') {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', {alpha: false});
  if (!context) throw new Error(copy.canvas);
  const sourceEdge = Math.max(image.naturalWidth, image.naturalHeight);
  if (!sourceEdge) throw new Error(copy.empty);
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
        blob = await encodeJpeg(canvas, quality, copy);
        if (blob.size <= MAX_PHOTO_BYTES) {
          return {data: await readDataUrl(blob, copy), transcript, width: canvas.width, height: canvas.height};
        }
      }
      // Reduce both dimensions proportionally when adjusting JPEG quality alone is insufficient.
      targetEdge = Math.floor(targetEdge * Math.sqrt(MAX_PHOTO_BYTES / blob.size) * 0.94);
    }
    throw new Error(copy.tooLarge);
  } finally {
    // Release the backing bitmap promptly on memory-constrained phones.
    canvas.width = canvas.height = 1;
  }
}

export async function preparePhoto(file, locale = 'es') {
  const copy = materialFor(locale);
  if (!(file instanceof Blob) || !file.size) throw new Error(copy.pickPhoto);
  if (file.size > MAX_INPUT_BYTES) throw new Error(copy.inputSize);
  if ((file.type && !file.type.startsWith('image/')) || file.type === 'image/svg+xml' || /\.svgz?$/i.test(file.name || '')) {
    throw new Error(copy.format);
  }
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url, copy);
    return await normalizeImage(image, copy);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function sampleMaterial(locale = 'es') {
  const copy = materialFor(locale);
  const photos = [];
  for (const page of copy.sample.pages) {
    const image = await loadImage(new URL('./sample/' + page.file, import.meta.url).href, copy);
    photos.push(await normalizeImage(image, copy, page.transcript));
  }
  return {
    text: copy.sample.text,
    excerpt: copy.sample.excerpt,
    photos,
  };
}
