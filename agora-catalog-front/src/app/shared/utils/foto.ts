/** Lo que acepta el backend por foto (ImagenService); por lado, 8000 px la de un producto y 4000 px la que se recorta. */
export const MAX_FOTO = 5 * 1024 * 1024;

/** La foto en un tamaño más liviano (lado mayor en px): el backend la crea la primera vez que alguien la pide. */
export const version = (url: string, lado: 200 | 400 | 1200 | 2000): string => url.replace(/\.jpg$/, `-${lado}.jpg`);

/** srcset de una foto a todo el ancho. PaginaPublicaService adelanta la portada con este mismo texto: van iguales. */
export const tamanos = (url: string): string => `${version(url, 1200)} 1200w, ${version(url, 2000)} 2000w, ${url} 3200w`;

/**
 * Una foto de celular pesa de 2 a 8 MB y el backend la guarda mucho más pequeña: se achica en el navegador (lado mayor
 * a `lado` px, JPG) para que suba rápido con datos móviles. La que ya cabe en `lado` y es más liviana sale tal cual.
 * Lanza un Error con el mensaje para el dueño si no se puede leer o no baja de 5 MB.
 */
export async function prepararFoto(archivo: File, lado: number): Promise<File> {
  // Con <img> y no con createImageBitmap: en varios iPhone (Safari) ese deja acostada la foto que se toma de pie.
  const img = new Image(), src = URL.createObjectURL(archivo);
  try {
    img.src = src;
    await img.decode();
  } catch {
    if (archivo.size <= MAX_FOTO) return archivo; // la revisa el backend
    throw new Error('No pudimos abrir la foto. Usa una JPG, PNG o WebP.');
  } finally {
    URL.revokeObjectURL(src);
  }
  const escala = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * escala);
  canvas.height = Math.round(img.naturalHeight * escala);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF'; // un PNG transparente queda sobre blanco, como en el backend
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  for (const calidad of [0.9, 0.82, 0.72]) {
    const blob = await new Promise<Blob | null>(listo => canvas.toBlob(listo, 'image/jpeg', calidad));
    if (escala === 1 && blob && blob.size >= archivo.size && archivo.size <= MAX_FOTO) return archivo;
    if (blob && blob.size <= MAX_FOTO) {
      return new File([blob], archivo.name.replace(/\.[^.]+$/, '') + '.jpg', {type: 'image/jpeg'});
    }
  }
  throw new Error('La foto pesa demasiado. Elige una más liviana.');
}
