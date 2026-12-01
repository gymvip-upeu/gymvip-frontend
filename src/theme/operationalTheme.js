import { createTheme } from '@mui/material/styles';

// Preserve operational button defaults while inheriting the selected palette,
// typography, contrast, and component overrides from the application provider.
export const operationalTheme = parentTheme => createTheme(parentTheme, {
  components: { MuiButton: { defaultProps: { variant: 'contained' } } },
});
