import type { CharacterId } from '@chicken-heist/shared';
import { ALL_PLAYABLE_CHARACTER_IDS, CHARACTER_CONFIGS } from '@chicken-heist/game-config';
import { createRivalSpriteTexture } from '../render/CharacterSprites.js';
import { ILLUSTRATED_CHARACTER_IDS } from '../render/CharacterRig.js';

export interface CharacterPickerOptions {
  currentCharacterId: CharacterId;
  unavailableIds?: ReadonlySet<CharacterId>;
  title?: string;
  onConfirm: (characterId: CharacterId) => void;
}

const portraitUrlCache = new Map<CharacterId, string>();
const portraitListeners = new Map<CharacterId, (() => void)[]>();

function loadMagentaCutoutDataUrl(cid: CharacterId, url: string): void {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0, 256, 256);
    const data = ctx.getImageData(0, 0, 256, 256);
    const px = data.data;
    for (let i = 0; i < px.length; i += 4) {
      const r = px[i]!;
      const g = px[i + 1]!;
      const b = px[i + 2]!;
      if (r > 150 && b > 150 && g < Math.min(r, b) * 0.78) {
        px[i + 3] = 0;
      }
    }
    ctx.putImageData(data, 0, 0);
    portraitUrlCache.set(cid, c.toDataURL('image/png'));
    const cbs = portraitListeners.get(cid);
    if (cbs) {
      cbs.forEach((fn) => fn());
      portraitListeners.delete(cid);
    }
  };
  img.src = url;
}

function getPortraitDataUrl(cid: CharacterId, onReady?: () => void): string {
  const cached = portraitUrlCache.get(cid);
  if (cached) return cached;
  if (cid === 'pancho') {
    portraitUrlCache.set(cid, '/ui/portrait_pancho.jpg');
    return '/ui/portrait_pancho.jpg';
  }
  const fallbackTex = createRivalSpriteTexture(cid, 0);
  const fallbackUrl = (fallbackTex.image as HTMLCanvasElement).toDataURL('image/png');
  if (ILLUSTRATED_CHARACTER_IDS.has(cid)) {
    if (onReady) {
      const list = portraitListeners.get(cid) ?? [];
      list.push(onReady);
      portraitListeners.set(cid, list);
    }
    if (!portraitListeners.has(cid) || portraitListeners.get(cid)!.length <= 1) {
      loadMagentaCutoutDataUrl(cid, `/sprites/${cid}.jpg`);
    }
    return fallbackUrl;
  }
  portraitUrlCache.set(cid, fallbackUrl);
  return fallbackUrl;
}

export class CharacterPickerModal {
  private readonly modal = document.getElementById('char-picker-modal')!;
  private readonly titleEl = document.getElementById('char-picker-title')!;
  private readonly gridEl = document.getElementById('char-picker-grid')!;
  private readonly previewImg = document.getElementById('char-preview-img') as HTMLImageElement;
  private readonly previewName = document.getElementById('char-preview-name')!;
  private readonly previewRole = document.getElementById('char-preview-role')!;
  private readonly previewAbility = document.getElementById('char-preview-ability')!;
  private readonly previewStats = document.getElementById('char-preview-stats')!;
  private readonly btnCancel = document.getElementById('char-picker-cancel')!;
  private readonly btnConfirm = document.getElementById('char-picker-confirm') as HTMLButtonElement;

  private selectedId: CharacterId = 'pancho';
  private unavailable = new Set<CharacterId>();
  private onConfirmCb: ((cid: CharacterId) => void) | null = null;

  constructor() {
    this.btnCancel.addEventListener('click', () => this.close());
    this.btnConfirm.addEventListener('click', () => {
      if (this.unavailable.has(this.selectedId)) return;
      const chosen = this.selectedId;
      const cb = this.onConfirmCb;
      this.close();
      cb?.(chosen);
    });
    this.gridEl.addEventListener('click', (e) => {
      const card = (e.target as HTMLElement).closest('[data-pick-char]') as HTMLElement | null;
      if (!card) return;
      const cid = card.getAttribute('data-pick-char') as CharacterId;
      if (this.unavailable.has(cid)) return;
      this.selectedId = cid;
      this.renderSelection();
    });
  }

  public open(opts: CharacterPickerOptions): void {
    this.selectedId = opts.currentCharacterId;
    this.unavailable = new Set(opts.unavailableIds ?? []);
    this.onConfirmCb = opts.onConfirm;
    this.titleEl.textContent = opts.title ?? 'Elegir personaje';
    this.buildGrid();
    this.renderSelection();
    this.modal.classList.remove('hidden');
  }

  public close(): void {
    this.modal.classList.add('hidden');
  }

  private buildGrid(): void {
    this.gridEl.innerHTML = ALL_PLAYABLE_CHARACTER_IDS.map((cid) => {
      const cfg = CHARACTER_CONFIGS[cid];
      const taken = this.unavailable.has(cid);
      const url = getPortraitDataUrl(cid, () => {
        const imgEl = this.gridEl.querySelector(`[data-pick-char="${cid}"] img`) as HTMLImageElement | null;
        const fresh = portraitUrlCache.get(cid);
        if (imgEl && fresh) imgEl.src = fresh;
        if (this.selectedId === cid && fresh) this.previewImg.src = fresh;
      });
      return `
        <button
          type="button"
          class="char-tile ${taken ? 'is-taken' : ''}"
          data-pick-char="${cid}"
          ${taken ? 'disabled' : ''}
        >
          <img src="${url}" alt="${cfg.displayName}" class="char-tile-img" loading="lazy" />
          <strong>${cfg.displayName}</strong>
          <small>${taken ? 'Ocupado' : cfg.roleTitle}</small>
        </button>`;
    }).join('');
  }

  private renderSelection(): void {
    this.gridEl.querySelectorAll('.char-tile').forEach((el) => {
      el.classList.toggle('is-selected', el.getAttribute('data-pick-char') === this.selectedId);
    });

    const cfg = CHARACTER_CONFIGS[this.selectedId];
    this.previewImg.src = getPortraitDataUrl(this.selectedId);
    this.previewImg.alt = cfg.displayName;
    this.previewName.textContent = cfg.displayName;
    this.previewRole.textContent = cfg.roleTitle;
    this.previewAbility.textContent = `Habilidad: ${cfg.abilityName} (${cfg.abilityCooldown}s) · Carga máx: ${cfg.maxCarry}`;

    const speedPct = Math.round(((cfg.runSpeed - 12) / 3.5) * 100);
    const jumpPct = Math.round(((cfg.jumpSpeed - 11.5) / 2.5) * 100);
    const agiPct = Math.round(cfg.airControl * 100);
    this.previewStats.innerHTML = `
      <div class="stat-bar-row"><span>Velocidad</span><div class="stat-track"><div style="width:${Math.max(30, Math.min(100, speedPct))}%"></div></div></div>
      <div class="stat-bar-row"><span>Salto</span><div class="stat-track"><div style="width:${Math.max(30, Math.min(100, jumpPct))}%"></div></div></div>
      <div class="stat-bar-row"><span>Agilidad</span><div class="stat-track"><div style="width:${Math.max(30, Math.min(100, agiPct))}%"></div></div></div>
    `;

    this.btnConfirm.disabled = this.unavailable.has(this.selectedId);
  }
}
