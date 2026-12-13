import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

/** localStorage key; index.html reads the same key before Angular boots, to avoid a flash of the wrong theme. */
export const THEME_STORAGE_KEY = 'tf-theme';

/**
 * Light / dark theme. Follows the system setting until the user picks one with the toggle;
 * the choice is remembered. The theme is applied as `<html data-theme="…">`.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly doc = inject(DOCUMENT);
  private readonly media = this.doc.defaultView?.matchMedia?.('(prefers-color-scheme: dark)');
  private readonly stored = signal<Theme | null>(readStored());
  private readonly system = signal<Theme>(this.media?.matches ? 'dark' : 'light');

  readonly theme = () => this.stored() ?? this.system();

  constructor() {
    this.media?.addEventListener?.('change', (e) => this.system.set(e.matches ? 'dark' : 'light'));
    effect(() => this.doc.documentElement.setAttribute('data-theme', this.theme()));
  }

  toggle(): void {
    const next: Theme = this.theme() === 'dark' ? 'light' : 'dark';
    this.stored.set(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      /* storage unavailable: the choice lasts for this visit */
    }
  }
}

function readStored(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}
