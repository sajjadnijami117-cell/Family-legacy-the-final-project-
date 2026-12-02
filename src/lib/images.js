const MAX_IMAGE_SIDE = 1280;

// Shrinks a picked image and returns it as a JPEG blob ready to upload.
export const compressImage = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onerror = () => reject(new Error('read failed'));
  reader.onload = () => {
    const img = new window.Image(); // "Image" is also the name of an icon imported above
    img.onerror = () => reject(new Error('decode failed'));
    img.onload = () => {
      const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('encode failed'))), 'image/jpeg', 0.8);
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
});


