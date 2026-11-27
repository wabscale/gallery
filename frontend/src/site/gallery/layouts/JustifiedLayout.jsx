import { Box, useMediaQuery } from '@mui/material';
import { useMeasure } from '../../../components/admin/charts/useMeasure';
import { imageAspect } from '../urls';
import PhotoTile from '../PhotoTile';

const GAP = 6;

// Greedy row packing: add photos at the target height until the row would
// overflow the container, then scale that row to fit exactly. The last row
// keeps the target height instead of being stretched.
export const packRows = (images, width, targetHeight, gap = GAP) => {
  const rows = [];
  let row = [];
  let aspectSum = 0;
  images.forEach((image, index) => {
    const aspect = imageAspect(image);
    row.push({ image, index, aspect });
    aspectSum += aspect;
    const naturalWidth = aspectSum * targetHeight + gap * (row.length - 1);
    if (naturalWidth >= width) {
      rows.push({ items: row, height: (width - gap * (row.length - 1)) / aspectSum });
      row = [];
      aspectSum = 0;
    }
  });
  if (row.length) rows.push({ items: row, height: targetHeight, last: true });
  return rows;
};

const JustifiedLayout = ({ images, galleryId, tileProps }) => {
  const [ref, width] = useMeasure();
  const small = useMediaQuery((t) => t.breakpoints.down('sm'), { noSsr: true });
  const rows = width ? packRows(images, width, small ? 150 : 300) : [];

  return (
    <Box ref={ref} sx={{ display: 'flex', flexDirection: 'column', gap: `${GAP}px`, minHeight: 200 }}>
      {rows.map((row) => (
        <Box key={row.items[0].image.id} sx={{ display: 'flex', gap: `${GAP}px` }}>
          {row.items.map(({ image, index, aspect }) => (
            <PhotoTile
              key={image.id}
              image={image}
              galleryId={galleryId}
              size={row.height > 360 ? 'large' : 'medium'}
              sx={{ width: Math.floor(aspect * row.height), height: Math.floor(row.height), flexShrink: 0 }}
              {...tileProps(image, index)}
            />
          ))}
        </Box>
      ))}
    </Box>
  );
};

export default JustifiedLayout;
