export const colors = {
  background: '#F6F7F2',
  surface: '#FFFFFF',
  brand: '#164C3D',
  dark: '#102F28',
  ink: '#173E35',
  fieldInk: '#173D36',
  muted: '#586D63',
  placeholder: '#63716A',
  accent: '#D8F36A',
  soft: '#E8F3EC',
  border: '#DFE5DE',
  fieldBorder: '#7E9286',
  error: '#AF332D',
  errorSurface: '#FCEEEB',
  disabledButton: '#E5E9E0',
  disabledButtonText: '#5E6D62',
};

export const fonts = {
  regular: 'ManropeRegular',
  medium: 'ManropeMedium',
  semibold: 'ManropeSemibold',
  bold: 'ManropeBold',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

// Shared outer margin for active mobile screens; component padding stays separate.
export const screenLayout = { horizontalPadding: 20 };

export const compactFieldLayout = { height: 48, radius: 10, paddingHorizontal: 14, fontSize: 15, lineHeight: 22, labelGap: 6, borderColor: colors.fieldBorder } as const;
