import { useEffect } from 'react';
import { useEditorStore } from '../store/useEditorStore';

interface UseKeyboardShortcutsOptions {
  onPasteImageFile: (file: File) => void;
  onFitView: () => void;
}

export function useKeyboardShortcuts({
  onPasteImageFile,
  onFitView,
}: UseKeyboardShortcutsOptions) {
  useEffect(() => {
    let previousToolBeforeSpace: 'select' | 'pan' | 'manual_box' | 'eyedropper' | null = null;

    const isEditableTarget = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName.toLowerCase();
      return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const state = useEditorStore.getState();

      // Ctrl/Cmd + Z / Y / Shift+Z
      if ((e.ctrlKey || e.metaKey) && !isEditableTarget(e.target)) {
        if (e.key.toLowerCase() === 'z') {
          e.preventDefault();
          if (e.shiftKey) state.redo();
          else state.undo();
          return;
        }
        if (e.key.toLowerCase() === 'y') {
          e.preventDefault();
          state.redo();
          return;
        }
        if (e.key === '0') {
          e.preventDefault();
          onFitView();
          return;
        }
      }

      if (isEditableTarget(e.target)) return;

      // Spacebar temporary pan mode
      if (e.code === 'Space' && !e.repeat && state.toolMode !== 'pan') {
        e.preventDefault();
        previousToolBeforeSpace = state.toolMode;
        state.setToolMode('pan');
        return;
      }

      // Escape: exit manual/eyedropper mode or clear selection
      if (e.key === 'Escape') {
        if (state.toolMode !== 'select') {
          state.setToolMode('select');
        } else if (state.selectedRegionId) {
          state.selectRegion(null);
        }
        return;
      }

      // Arrow key nudging for selected editing region
      if (state.selectedRegionId) {
        const selected = state.regions.find((r) => r.id === state.selectedRegionId);
        if (selected?.status === 'editing') {
          const step = e.shiftKey ? 10 : 1;
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            state.nudgeRegion(selected.id, 0, -step);
            return;
          }
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            state.nudgeRegion(selected.id, 0, step);
            return;
          }
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            state.nudgeRegion(selected.id, -step, 0);
            return;
          }
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            state.nudgeRegion(selected.id, step, 0);
            return;
          }
          if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault();
            state.revertRegionToDetected(selected.id);
            return;
          }
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && previousToolBeforeSpace) {
        useEditorStore.getState().setToolMode(previousToolBeforeSpace);
        previousToolBeforeSpace = null;
      }
    };

    const handlePaste = (e: ClipboardEvent) => {
      if (isEditableTarget(e.target)) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            onPasteImageFile(file);
            break;
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('paste', handlePaste);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('paste', handlePaste);
    };
  }, [onPasteImageFile, onFitView]);
}
