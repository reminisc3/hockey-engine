import { Injectable, signal } from '@angular/core';

export interface AppTheme {
  id: string;
  name: string;
  primaryHex: string;
  accentHex: string;
}

export type ColorMode = 'system' | 'light' | 'dark';

const THEME_STORAGE_KEY = 'hockey-engine-theme';
const MODE_STORAGE_KEY = 'hockey-engine-color-mode';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  readonly themes: AppTheme[] = [
    { id: 'azure-blue', name: 'Azure & Blue', primaryHex: '#005cbb', accentHex: '#006e1c' },
    { id: 'magenta-violet', name: 'Magenta & Violet', primaryHex: '#ba005c', accentHex: '#6c3fd1' },
    { id: 'rose-red', name: 'Rose & Red', primaryHex: '#c0002d', accentHex: '#8d4f00' },
    { id: 'cyan-orange', name: 'Cyan & Orange', primaryHex: '#006a6a', accentHex: '#a55c00' },
    { id: 'chartreuse-green', name: 'Green & Gold', primaryHex: '#2f6a00', accentHex: '#7d5800' }
  ];

  readonly activeTheme = signal<string>(this.readStorage(THEME_STORAGE_KEY) || 'azure-blue');
  readonly colorMode = signal<ColorMode>((this.readStorage(MODE_STORAGE_KEY) as ColorMode) || 'system');

  constructor() {
    this.applyToDocument();
  }

  setTheme(themeId: string): void {
    this.activeTheme.set(themeId);
    this.writeStorage(THEME_STORAGE_KEY, themeId);
    this.applyToDocument();
  }

  setColorMode(mode: ColorMode): void {
    this.colorMode.set(mode);
    this.writeStorage(MODE_STORAGE_KEY, mode);
    this.applyToDocument();
  }

  private applyToDocument(): void {
    if (typeof document === 'undefined') return;
    const html = document.documentElement;
    for (const t of this.themes) {
      html.classList.remove(`theme-${t.id}`);
    }
    html.classList.add(`theme-${this.activeTheme()}`);

    const mode = this.colorMode();
    if (mode === 'system') {
      html.style.colorScheme = 'light dark';
    } else {
      html.style.colorScheme = mode;
    }
  }

  private readStorage(key: string): string | null {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }

  private writeStorage(key: string, value: string): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, value);
      }
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }
}
