export const thumbUrl = (galleryId, imageId, size = 'medium') => `/images/thumbnails/${galleryId}/${imageId}?size=${size}`;

export const fullUrl = (galleryId, imageId) => `/images/full/${galleryId}/${imageId}`;

export const ASPECT_RATIOS = {
  '1x1': 1,
  '4x5': 4 / 5,
  '5x4': 5 / 4,
  '9x16': 9 / 16,
  '16x9': 16 / 9,
};

// Width / height of an image, guarding against missing dimensions.
export const imageAspect = (image) => (image.width && image.height ? image.width / image.height : 1);
