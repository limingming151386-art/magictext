import type { AppSettings, BBox, InpaintAlgorithm, InpaintPatch } from '../../types/editor';

export interface InpaintRequest {
  sourceCanvas: HTMLCanvasElement;
  bbox: BBox;
  padding: number;
  mode: InpaintAlgorithm;
  settings: AppSettings;
}

export interface InpaintResponse {
  patch: InpaintPatch;
  fallbackNotice?: string;
}
