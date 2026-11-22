export interface AppearanceTheme {
  buttonBackground: string;
  buttonHover: string;
  buttonBorder: string;
  secondaryHover: string;
  secondaryBorder: string;
  sidebarBackground: string;
  sidebarText: string;
  sidebarHeading: string;
  sidebarActiveBackground: string;
  sidebarActiveText: string;
  sidebarHover: string;
  headingColor: string;
  linkColor: string;

  fontFamily: string;
  baseFontSize: number;
  primary: string;
  primaryForeground: string;
  primaryHover: string;
  primarySoft: string;
  secondary: string;
  secondaryForeground: string;
  background: string;
  surface: string;
  surfaceMuted: string;
  text: string;
  textMuted: string;
  border: string;
  tableHeader: string;
  tableHeaderText: string;
  tableRowHover: string;
  toastSuccessBackground: string;
  toastSuccessText: string;
  toastSuccessBorder: string;
  toastInfoBackground: string;
  toastInfoText: string;
  toastInfoBorder: string;
  toastWarningBackground: string;
  toastWarningText: string;
  toastWarningBorder: string;
  toastErrorBackground: string;
  toastErrorText: string;
  toastErrorBorder: string;
}

export type ColorSectionId =
  'brand' | 'button' | 'sidebar' | 'content' | 'surface' | 'table' | 'toast';

export type ColorKey = Exclude<keyof AppearanceTheme, 'fontFamily' | 'baseFontSize'>;

export interface ColorField {
  description: string;
  key: ColorKey;
  label: string;
}

export interface ColorSectionConfig {
  description: string;
  fields: ColorField[];
  id: ColorSectionId;
  title: string;
}

export type ToastMode = 'error' | 'info' | 'success' | 'warning';
