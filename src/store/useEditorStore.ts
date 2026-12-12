import { create } from 'zustand';
import type {
  AppSettings,
  CustomFontEntry,
  HistorySnapshot,
  ImageAsset,
  OcrProgressState,
  StageViewport,
  TextRegion,
  TextStyle,
  ToastMessage,
  ToolMode,
} from '../types/editor';
import { BUILTIN_FONTS } from '../services/fontManager';

const SETTINGS_STORAGE_KEY = 'magictext_settings_v1';
const MANUAL_FONTS_STORAGE_KEY = 'magictext_manual_fonts_v1';
const MAX_HISTORY = 40;

const DEFAULT_SETTINGS: AppSettings = {
  ocrEngine: 'local',
  ocrLanguage: 'chi_sim+eng',
  ocrApiProvider: 'openai_vision',
  ocrApiEndpoint: '',
  ocrApiKey: '',
  ocrApiModel: 'gpt-4o-mini',

  inpaintMode: 'auto',
  inpaintPadding: 4,
  inpaintApiProvider: 'lama',
  inpaintApiEndpoint: '',
  inpaintApiKey: '',
  inpaintApiModel: 'lama',

  autoInpaintOnSelect: true,
  showOcrBoxes: true,
};

function loadPersistedSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function savePersistedSettings(settings: AppSettings) {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / private mode
  }
}

function loadManualFonts(): CustomFontEntry[] {
  try {
    const raw = localStorage.getItem(MANUAL_FONTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveManualFonts(fonts: CustomFontEntry[]) {
  try {
    const manualOnly = fonts.filter((f) => f.source === 'manual');
    localStorage.setItem(MANUAL_FONTS_STORAGE_KEY, JSON.stringify(manualOnly));
  } catch {
    // Ignore
  }
}

function cloneRegions(regions: TextRegion[]): TextRegion[] {
  return regions.map((r) => ({
    ...r,
    bbox: { ...r.bbox },
    style: { ...r.style },
    inpaintPatch: r.inpaintPatch ? { ...r.inpaintPatch } : undefined,
  }));
}

interface EditorState {
  image: ImageAsset | null;
  regions: TextRegion[];
  selectedRegionId: string | null;
  toolMode: ToolMode;
  viewport: StageViewport;
  isComparingOriginal: boolean;
  isSettingsOpen: boolean;
  isExportOpen: boolean;

  ocrProgress: OcrProgressState;
  inpaintingRegionId: string | null;

  settings: AppSettings;
  fonts: CustomFontEntry[];
  fontRevision: number; // Incremented on font import to force Konva redraw

  past: HistorySnapshot[];
  future: HistorySnapshot[];
  toasts: ToastMessage[];

  // Actions
  setImage: (asset: ImageAsset) => void;
  clearWorkspace: () => void;
  setToolMode: (mode: ToolMode) => void;
  setViewport: (vp: StageViewport) => void;
  setComparingOriginal: (comparing: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  setExportOpen: (open: boolean) => void;

  setOcrProgress: (state: Partial<OcrProgressState>) => void;
  setInpaintingRegionId: (id: string | null) => void;

  setDetectedRegions: (newRegions: TextRegion[], replaceOcrOnly?: boolean) => void;
  addRegion: (region: TextRegion, selectAfter?: boolean) => void;
  selectRegion: (id: string | null) => void;
  updateRegion: (
    id: string,
    updater: Partial<TextRegion> | ((r: TextRegion) => TextRegion),
    recordHistory?: boolean,
  ) => void;
  updateRegionStyle: (id: string, patch: Partial<TextStyle>, recordHistory?: boolean) => void;
  nudgeRegion: (id: string, dx: number, dy: number) => void;
  deleteRegion: (id: string) => void;
  revertRegionToDetected: (id: string) => void;

  commitHistorySnapshot: () => void;
  undo: () => void;
  redo: () => void;

  updateSettings: (patch: Partial<AppSettings>) => void;

  addCustomFont: (font: CustomFontEntry) => void;
  mergeRestoredFonts: (fonts: CustomFontEntry[]) => void;
  removeCustomFont: (id: string) => void;
  bumpFontRevision: () => void;

  pushToast: (type: ToastMessage['type'], text: string) => void;
  dismissToast: (id: string) => void;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  image: null,
  regions: [],
  selectedRegionId: null,
  toolMode: 'select',
  viewport: { x: 0, y: 0, scale: 1 },
  isComparingOriginal: false,
  isSettingsOpen: false,
  isExportOpen: false,

  ocrProgress: {
    active: false,
    phase: '',
    progress: 0,
    engineLabel: '',
  },
  inpaintingRegionId: null,

  settings: loadPersistedSettings(),
  fonts: [...BUILTIN_FONTS, ...loadManualFonts()],
  fontRevision: 0,

  past: [],
  future: [],
  toasts: [],

  setImage: (asset) =>
    set({
      image: asset,
      regions: [],
      selectedRegionId: null,
      toolMode: 'select',
      isComparingOriginal: false,
      past: [],
      future: [],
    }),

  clearWorkspace: () =>
    set({
      image: null,
      regions: [],
      selectedRegionId: null,
      toolMode: 'select',
      past: [],
      future: [],
    }),

  setToolMode: (mode) => set({ toolMode: mode }),

  setViewport: (viewport) => set({ viewport }),

  setComparingOriginal: (isComparingOriginal) => set({ isComparingOriginal }),

  setSettingsOpen: (isSettingsOpen) => set({ isSettingsOpen }),

  setExportOpen: (isExportOpen) => set({ isExportOpen }),

  setOcrProgress: (patch) =>
    set((state) => ({
      ocrProgress: { ...state.ocrProgress, ...patch },
    })),

  setInpaintingRegionId: (inpaintingRegionId) => set({ inpaintingRegionId }),

  commitHistorySnapshot: () => {
    const { regions, selectedRegionId, past } = get();
    const snap: HistorySnapshot = {
      regions: cloneRegions(regions),
      selectedRegionId,
    };
    const nextPast = [...past.slice(-(MAX_HISTORY - 1)), snap];
    set({ past: nextPast, future: [] });
  },

  setDetectedRegions: (newRegions, replaceOcrOnly = true) => {
    get().commitHistorySnapshot();
    set((state) => {
      const kept = replaceOcrOnly
        ? state.regions.filter((r) => r.status === 'editing' || r.source === 'manual')
        : [];
      return {
        regions: [...kept, ...newRegions],
      };
    });
  },

  addRegion: (region, selectAfter = true) => {
    get().commitHistorySnapshot();
    set((state) => ({
      regions: [...state.regions, region],
      selectedRegionId: selectAfter ? region.id : state.selectedRegionId,
    }));
  },

  selectRegion: (selectedRegionId) => set({ selectedRegionId }),

  updateRegion: (id, updater, recordHistory = false) => {
    if (recordHistory) get().commitHistorySnapshot();
    set((state) => ({
      regions: state.regions.map((r) => {
        if (r.id !== id) return r;
        return typeof updater === 'function' ? updater(r) : { ...r, ...updater };
      }),
    }));
  },

  updateRegionStyle: (id, patch, recordHistory = false) => {
    if (recordHistory) get().commitHistorySnapshot();
    set((state) => ({
      regions: state.regions.map((r) =>
        r.id === id ? { ...r, style: { ...r.style, ...patch } } : r,
      ),
    }));
  },

  nudgeRegion: (id, dx, dy) => {
    get().commitHistorySnapshot();
    set((state) => ({
      regions: state.regions.map((r) =>
        r.id === id ? { ...r, x: Math.round(r.x + dx), y: Math.round(r.y + dy) } : r,
      ),
    }));
  },

  deleteRegion: (id) => {
    get().commitHistorySnapshot();
    set((state) => ({
      regions: state.regions.filter((r) => r.id !== id),
      selectedRegionId: state.selectedRegionId === id ? null : state.selectedRegionId,
    }));
  },

  revertRegionToDetected: (id) => {
    get().commitHistorySnapshot();
    set((state) => ({
      regions: state.regions
        .map((r) => {
          if (r.id !== id) return r;
          if (r.source === 'manual') return null;
          return {
            ...r,
            status: 'detected' as const,
            inpaintPatch: undefined,
            text: r.originalText,
            x: r.bbox.x,
            y: r.bbox.y,
            width: Math.max(r.bbox.width, 40),
          };
        })
        .filter(Boolean) as TextRegion[],
      selectedRegionId: null,
    }));
  },

  undo: () => {
    const { past, future, regions, selectedRegionId } = get();
    if (past.length === 0) return;
    const prev = past[past.length - 1];
    const currentSnap: HistorySnapshot = {
      regions: cloneRegions(regions),
      selectedRegionId,
    };
    set({
      regions: cloneRegions(prev.regions),
      selectedRegionId: prev.selectedRegionId,
      past: past.slice(0, -1),
      future: [currentSnap, ...future.slice(0, MAX_HISTORY - 1)],
    });
  },

  redo: () => {
    const { past, future, regions, selectedRegionId } = get();
    if (future.length === 0) return;
    const next = future[0];
    const currentSnap: HistorySnapshot = {
      regions: cloneRegions(regions),
      selectedRegionId,
    };
    set({
      regions: cloneRegions(next.regions),
      selectedRegionId: next.selectedRegionId,
      past: [...past, currentSnap],
      future: future.slice(1),
    });
  },

  updateSettings: (patch) =>
    set((state) => {
      const next = { ...state.settings, ...patch };
      savePersistedSettings(next);
      return { settings: next };
    }),

  addCustomFont: (font) =>
    set((state) => {
      const exists = state.fonts.some(
        (f) => f.family.toLowerCase() === font.family.toLowerCase(),
      );
      const nextFonts = exists ? state.fonts : [...state.fonts, font];
      saveManualFonts(nextFonts);
      return {
        fonts: nextFonts,
        fontRevision: state.fontRevision + 1,
      };
    }),

  mergeRestoredFonts: (restored) =>
    set((state) => {
      const existingIds = new Set(state.fonts.map((f) => f.id));
      const additions = restored.filter((f) => !existingIds.has(f.id));
      if (additions.length === 0) return state;
      return {
        fonts: [...state.fonts, ...additions],
        fontRevision: state.fontRevision + 1,
      };
    }),

  removeCustomFont: (id) =>
    set((state) => {
      const nextFonts = state.fonts.filter((f) => f.id !== id || f.source === 'builtin');
      saveManualFonts(nextFonts);
      return { fonts: nextFonts };
    }),

  bumpFontRevision: () => set((state) => ({ fontRevision: state.fontRevision + 1 })),

  pushToast: (type, text) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((state) => ({
      toasts: [...state.toasts.slice(-2), { id, type, text }],
    }));
    window.setTimeout(() => {
      get().dismissToast(id);
    }, 3600);
  },

  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
}));
