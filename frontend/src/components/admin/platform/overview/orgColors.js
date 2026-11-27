import { seriesColor } from '../../charts';
import { OTHER_COLOR } from '../../charts/palette';

// Organizations own a categorical slot by their position in the alphabetical
// list (the order the API returns), so a color never moves when the range or
// ranking changes. Only the first seven get their own hue; the rest share
// the "Other" gray, which keeps the palette at the validated size.
export const OWN_SLOTS = 7;

export const orgSlot = (orgs, id) => {
  const index = orgs.findIndex((o) => o.id === id);
  return index >= 0 && index < OWN_SLOTS ? index : null;
};

export const orgColor = (theme, orgs, id) => {
  const slot = orgSlot(orgs, id);
  return slot === null ? OTHER_COLOR[theme.palette.mode] : seriesColor(theme, slot);
};

export const otherColor = (theme) => OTHER_COLOR[theme.palette.mode];
