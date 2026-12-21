import { Button, MenuItem, ListItemIcon, ListItemText } from '@mui/material';
import { DragIndicator } from '@mui/icons-material';

// Toolbar entry into the arranger on wider screens; phones get ArrangeMenuItem.
export const ArrangeButton = ({ onClick }) => (
  <Button variant="outlined" startIcon={<DragIndicator />} onClick={onClick}
    sx={{ order: 4, height: 40, whiteSpace: 'nowrap', display: { xs: 'none', sm: 'inline-flex' } }}>
    Arrange
  </Button>
);

// Forwards the focus props MenuList hands its children.
export const ArrangeMenuItem = (props) => (
  <MenuItem {...props}>
    <ListItemIcon><DragIndicator fontSize="small" /></ListItemIcon>
    <ListItemText>Arrange order</ListItemText>
  </MenuItem>
);
