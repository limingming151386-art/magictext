import type { AppSettings, BBox } from '../../types/editor';

export interface OcrDetection {
  id: string;
  text: string;
  bbox: BBox;
  confidence: number;
  angle: number;
}

export interface OcrProgressCallback {
  (phase: string, progress: number): void;
}

export interface OcrRunRequest {
  sourceCanvas: HTMLCanvasElement;
  settings: AppSettings;
  onProgress?: OcrProgressCallback;
}

export interface OcrRunResult {
  detections: OcrDetection[];
  engineUsed: 'local' | 'cloud';
  fallbackNotice?: string;
}
