import { useMemo, useState } from 'react';
import { Box, TextField, InputAdornment } from '@mui/material';
import { PhotoLibraryRounded, SearchRounded, SearchOff } from '@mui/icons-material';
import { ListHeader, HeaderCell, EmptyState } from '../../common/DataList';
import { SectionCard } from './shared';
import FolderRow, { ROW_TEMPLATE } from './FolderRow';
import { plural } from './syncFormat';

const SEARCH_FROM = 8;

// Every folder being synced, with the gallery it fills.
const SyncedFolders = ({ folders, canManage, busy, onIgnore }) => {
  const [query, setQuery] = useState('');
  const linked = useMemo(() => folders.filter((f) => f.status === 'linked'), [folders]);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? linked.filter((f) => `${f.name} ${f.gallery?.name || ''}`.toLowerCase().includes(q)) : linked;
  }, [linked, query]);
  const photos = linked.reduce((sum, f) => sum + (f.gallery?.image_count ?? f.photo_count), 0);

  const search = linked.length >= SEARCH_FROM && (
    <TextField size="small" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)}
      sx={{ width: { xs: 140, sm: 220 } }}
      slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchRounded fontSize="small" /></InputAdornment> } }} />
  );

  return (
    <SectionCard icon={<PhotoLibraryRounded />} title="Synced galleries" contentSx={{ px: 0, pb: 0 }}
      subtitle={linked.length ? `${plural(linked.length, 'gallery', 'galleries')} \u00b7 ${plural(photos, 'photo')}` : 'Nothing imported yet'}
      action={search}>
      {linked.length === 0 ? (
        <EmptyState icon={<PhotoLibraryRounded />} title="No galleries yet"
          subtitle="Add a folder of photos inside your Drive folder and it will appear here after the next check." />
      ) : (
        <>
          <ListHeader template={ROW_TEMPLATE}>
            <span /><HeaderCell>Gallery</HeaderCell><HeaderCell>Photos</HeaderCell>
            <HeaderCell>Last synced</HeaderCell><HeaderCell>Visibility</HeaderCell><span />
          </ListHeader>
          {visible.map((f) => (
            <FolderRow key={f.id} folder={f} canManage={canManage} busy={busy === `ignore-${f.id}`} onIgnore={onIgnore} />
          ))}
          {visible.length === 0 && <EmptyState icon={<SearchOff />} title="No matching galleries" />}
        </>
      )}
      <Box sx={{ height: 4 }} />
    </SectionCard>
  );
};

export default SyncedFolders;
