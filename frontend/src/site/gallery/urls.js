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

// Camera and phone file names (IMG_1234, DSC01234, PXL_2026...) say nothing
// about the photo, so those become "<gallery>, photo 1234" instead.
const CAMERA_NAME = /^(img|dsc[fn]?|dcim|pxl|mvimg|gopr|_?mg|p|photo|image|screenshot)?[\s\d]+$/i;

// Alt text for a gallery photo, from its file name.
export const photoAlt = (image, galleryName) => {
  const name = (image.original_filename || '').replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!name || CAMERA_NAME.test(name)) {
    const number = name.match(/\d+/g)?.pop();
    return galleryName ? `${galleryName}, photo${number ? ` ${number}` : ''}` : `Photo${number ? ` ${number}` : ''}`;
  }
  return galleryName ? `${name}, ${galleryName}` : name;
};
