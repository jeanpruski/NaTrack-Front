// Seul le carré réencodé quitte l'appareil. Le fichier et ses métadonnées restent locaux.
export async function profilePhoto(file) {
  if (file.size > 20 * 1024 * 1024) throw new Error("Choisis une photo de moins de 20 Mo.");
  if (!/^image\/(jpeg|png|webp|avif|heic|heif)$/i.test(file.type))
    throw new Error("Choisis une photo JPEG, PNG ou WebP.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      throw new Error("Ce navigateur ne peut pas lire la photo. Essaie un fichier JPEG ou PNG.");
    }
    const { naturalWidth: width, naturalHeight: height } = image;
    const square = Math.min(width, height);
    if (!square || width * height > 65000000) throw new Error("Choisis une photo de plus petite taille.");
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    for (const [dimension, quality] of [
      [480, 0.86],
      [416, 0.77],
      [320, 0.72],
      [256, 0.62],
    ]) {
      const size = Math.min(square, dimension);
      canvas.width = canvas.height = size;
      context.fillStyle = "#fff";
      context.fillRect(0, 0, size, size);
      context.drawImage(image, (width - square) / 2, (height - square) / 2, square, square, 0, 0, size, size);
      const data = canvas.toDataURL("image/jpeg", quality);
      if (data.startsWith("data:image/jpeg;base64,") && data.length < 85500) return data;
    }
    throw new Error("La photo reste trop lourde. Essaie une autre image.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
