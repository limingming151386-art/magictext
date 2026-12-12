export interface BBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type ToolMode = 'select' | 'pan' | 'manual_box' | 'eyedropper';

export type InpaintAlgorithm = 'auto' | 'bilinear' | 'blur' | 'diffusion' | 'api';

export type AppliedInpaintMethod = 'bilinear' | 'blur' | 'diffusion' | 'api';

export type OcrEngineMode = 'local' | 'cloud';

export type OcrLanguage = 'chi_sim+eng' | 'eng' | 'chi_sim';

export type ApiOcrProviderType = 'openai_vision' | 'custom';

export type ApiInpaintProviderType = 'lama' | 'openai' | 'custom';

export interface ImageAsset {
  id: string;
  name: string;
  src: string;
  width: number;
  height: number;
  mimeType: string;
}

export interface InpaintPatch {
  x: number;
  y: number;
  width: number;
  height: number;
  dataUrl: string;
  method: AppliedInpaintMethod;
  padding: number;
}

export interface TextStyle {
  fontFamily: string;
  fontSize: number;
  fill: string;
  fontWeight: 'normal' | 'bold';
  fontStyle: 'normal' | 'italic';
  align: 'left' | 'center' | 'right';
  rotation: number;
  letterSpacing: number;
  lineHeight: number;
  opacity: number;
  strokeColor: string;
  strokeWidth: number;
}

export interface TextRegion {
  id: string;
  source: 'ocr' | 'manual';
  bbox: BBox;
  originalText: string;
  confidence: number;
  status: 'detected' | 'editing';
  inpaintPatch?: InpaintPatch;
  text: string;
  x: number;
  y: number;
  width: number;
  style: TextStyle;
  inpaintModeOverride?: InpaintAlgorithm;
  inpaintPadding: number;
  sampledBgColor?: string;
  sampledFgColor?: string;
}

export interface CustomFontEntry {
  id: string;
  family: string;
  label: string;
  source: 'builtin' | 'manual' | 'file';
  fileName?: string;
}

export interface AppSettings {
  ocrEngine: OcrEngineMode;
  ocrLanguage: OcrLanguage;
  ocrApiProvider: ApiOcrProviderType;
  ocrApiEndpoint: string;
  ocrApiKey: string;
  ocrApiModel: string;

  inpaintMode: InpaintAlgorithm;
  inpaintPadding: number;
  inpaintApiProvider: ApiInpaintProviderType;
  inpaintApiEndpoint: string;
  inpaintApiKey: string;
  inpaintApiModel: string;

  autoInpaintOnSelect: boolean;
  showOcrBoxes: boolean;
}

export interface StageViewport {
  x: number;
  y: number;
  scale: number;
}

export interface OcrProgressState {
  active: boolean;
  phase: string;
  progress: number; // 0..100
  engineLabel: string;
}

export interface ToastMessage {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  text: string;
}

export interface HistorySnapshot {
  regions: TextRegion[];
  selectedRegionId: string | null;
}
