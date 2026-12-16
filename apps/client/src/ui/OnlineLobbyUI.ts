import type { CharacterId, GameModeId, ScenarioId } from '@chicken-heist/shared';
import { getGameModeDefinition, getScenarioDefinition } from '@chicken-heist/game-config';
import type { RoomStatePacket } from '@chicken-heist/network';
import type { OnlineClient } from '../network/OnlineClient.js';

export class OnlineLobbyUI {
  private readonly modal = document.getElementById('online-modal')!;
  private readonly statusMsg = document.getElementById('online-status-msg')!;
  private readonly connectView = document.getElementById('online-connect-view')!;
  private readonly lobbyView = document.getElementById('online-lobby-view')!;
  private readonly createPanel = document.getElementById('online-create-panel')!;
  private readonly splitGrid = document.getElementById('online-split-grid')!;

  private readonly inputName = document.getElementById('online-player-name') as HTMLInputElement;
  private readonly selectChar = document.getElementById('online-player-char') as HTMLSelectElement;
  private readonly selectMode = document.getElementById('online-create-mode') as HTMLSelectElement;
  private readonly selectScenario = document.getElementById('online-create-scenario') as HTMLSelectElement;
  private readonly inputMax = document.getElementById('online-create-max') as HTMLInputElement;
  private readonly inputCreatePin = document.getElementById('online-create-pin') as HTMLInputElement;
  private readonly chkBots = document.getElementById('online-create-bots') as HTMLInputElement;
  private readonly btnCreate = document.getElementById('online-btn-create') as HTMLButtonElement;

  private readonly inputJoinCode = document.getElementById('online-join-code') as HTMLInputElement;
  private readonly inputJoinPin = document.getElementById('online-join-pin') as HTMLInputElement;
  private readonly chkSpectator = document.getElementById('online-join-spectator') as HTMLInputElement;
  private readonly btnJoin = document.getElementById('online-btn-join') as HTMLButtonElement;
  private readonly btnClose = document.getElementById('online-btn-close')!;

  private readonly roomCodeEl = document.getElementById('lobby-room-code')!;
  private readonly roomMetaEl = document.getElementById('lobby-room-meta')!;
  private readonly membersListEl = document.getElementById('lobby-members-list')!;
  private readonly playerControlsEl = document.getElementById('lobby-player-controls')!;
  private readonly lobbyCharSelect = document.getElementById('lobby-char-select') as HTMLSelectElement;
  private readonly btnReady = document.getElementById('lobby-btn-ready') as HTMLButtonElement;
  private readonly btnCopy = document.getElementById('lobby-btn-copy')!;
  private readonly btnLeave = document.getElementById('lobby-btn-leave')!;
  private readonly btnStart = document.getElementById('lobby-btn-start') as HTMLButtonElement;

  private localReady = false;
  private activeCode = '';
  private guestInviteOnly = false;

  constructor(private readonly client: OnlineClient) {
    this.bindEvents();
  }

  public isGuestInviteOnly(): boolean {
    return this.guestInviteOnly;
  }

  public open(
    defaultName: string,
    defaultChar: CharacterId,
    prefillCode?: string,
    guestInviteOnly = false
  ): void {
    this.guestInviteOnly = guestInviteOnly;
    this.inputName.value = defaultName || (guestInviteOnly ? 'Invitado' : 'Pancho');
    this.selectChar.value = defaultChar;
    if (prefillCode) {
      this.inputJoinCode.value = prefillCode.toUpperCase();
    }
    this.inputJoinCode.readOnly = guestInviteOnly;
    this.createPanel.classList.toggle('hidden', guestInviteOnly);
    this.splitGrid.style.gridTemplateColumns = guestInviteOnly ? '1fr' : '';
    this.btnClose.classList.toggle('hidden', guestInviteOnly);
    this.clearStatus();
    if (guestInviteOnly && prefillCode) {
      this.showMessage(`Invitación a la sala ${prefillCode.toUpperCase()}. Elige tu nombre y personaje para entrar.`, true);
    }
    this.showConnectView();
    this.modal.classList.remove('hidden');
  }

  public close(): void {
    this.modal.classList.add('hidden');
  }

  public showMessage(msg: string, ok = false): void {
    this.statusMsg.textContent = msg;
    this.statusMsg.classList.toggle('is-ok', ok);
    this.statusMsg.classList.remove('hidden');
  }

  public clearStatus(): void {
    this.statusMsg.classList.add('hidden');
    this.statusMsg.textContent = '';
  }

  private showConnectView(): void {
    this.connectView.classList.remove('hidden');
    this.lobbyView.classList.add('hidden');
  }

  public renderRoomState(room: RoomStatePacket): void {
    this.activeCode = room.code;
    this.connectView.classList.add('hidden');
    this.lobbyView.classList.remove('hidden');

    this.roomCodeEl.textContent = room.code;

    const modeName = getGameModeDefinition(room.config.mode).name;
    const scenarioName = getScenarioDefinition(room.config.scenarioId).name;
    const activeHumans = room.members.filter((m) => !m.isSpectator).length;
    const botsLabel = room.config.fillWithBots ? ' · Relleno con bots' : '';
    const pinLabel = room.hasPin ? ' · PIN activo' : '';
    this.roomMetaEl.textContent = `${modeName} · ${scenarioName} · ${activeHumans}/${room.config.maxPlayers} jugadores · ${room.spectatorCount} espectadores${botsLabel}${pinLabel}`;

    const mySocketId = this.client.getSocketId();
    const isHost = mySocketId !== null && room.hostSocketId === mySocketId;
    const me = room.members.find((m) => m.socketId === mySocketId);

    this.btnStart.classList.toggle('hidden', !isHost);
    this.playerControlsEl.classList.toggle('hidden', Boolean(me?.isSpectator));
    if (me && !me.isSpectator) {
      this.lobbyCharSelect.value = me.characterId;
      this.localReady = me.ready;
      this.btnReady.textContent = me.ready ? 'Listo ✓' : '¡Listo!';
      this.btnReady.classList.toggle('btn-primary', me.ready);
    }

    this.membersListEl.innerHTML = room.members
      .map((m) => {
        const hostTag = m.isHost ? `<span class="lobby-tag">Anfitrión</span>` : '';
        const roleTag = m.isSpectator
          ? `<span class="lobby-tag is-spec">Espectador</span>`
          : `<span class="lobby-tag">${m.characterId.toUpperCase()}</span>`;
        const readyTag =
          !m.isSpectator && m.ready ? `<span class="lobby-tag is-ready">Listo</span>` : '';
        const kickBtn =
          isHost && m.socketId !== mySocketId
            ? `<button type="button" class="cartoon-btn" data-kick="${m.socketId}">Expulsar</button>`
            : '';
        return `
          <div class="lobby-member-row">
            <span>${m.name}${m.connected ? '' : ' (desconectado)'}</span>
            <div class="lobby-member-tags">
              ${hostTag}
              ${roleTag}
              ${readyTag}
              ${kickBtn}
            </div>
          </div>`;
      })
      .join('');
  }

  public handleKicked(reason: string): void {
    this.modal.classList.remove('hidden');
    this.showConnectView();
    this.showMessage(reason, false);
  }

  private bindEvents(): void {
    this.btnClose.addEventListener('click', () => {
      this.close();
    });

    this.btnCreate.addEventListener('click', async () => {
      this.clearStatus();
      this.btnCreate.disabled = true;
      const maxPlayers = Math.max(2, Math.min(12, Number(this.inputMax.value) || 4));
      const res = await this.client.createRoom({
        name: this.inputName.value.trim() || 'Pancho',
        characterId: this.selectChar.value as CharacterId,
        pin: this.inputCreatePin.value.trim() || undefined,
        config: {
          mode: this.selectMode.value as GameModeId,
          scenarioId: this.selectScenario.value as ScenarioId,
          maxPlayers,
          fillWithBots: this.chkBots.checked,
        },
      });
      this.btnCreate.disabled = false;
      if (!res.ok || !res.room) {
        this.showMessage(res.error ?? 'No se pudo crear la sala.', false);
        return;
      }
      this.renderRoomState(res.room);
      this.showMessage(`Sala ${res.code} creada. Comparte el enlace para invitar amigos.`, true);
    });

    this.btnJoin.addEventListener('click', async () => {
      this.clearStatus();
      const code = this.inputJoinCode.value.trim().toUpperCase();
      if (!code) {
        this.showMessage('Ingresa un código de sala válido.', false);
        return;
      }
      this.btnJoin.disabled = true;
      const res = await this.client.joinRoom({
        code,
        name: this.inputName.value.trim() || 'Invitado',
        characterId: this.selectChar.value as CharacterId,
        pin: this.inputJoinPin.value.trim() || undefined,
        spectator: this.chkSpectator.checked,
      });
      this.btnJoin.disabled = false;
      if (!res.ok || !res.room) {
        this.showMessage(res.error ?? 'No se pudo unir a la sala.', false);
        return;
      }
      this.renderRoomState(res.room);
    });

    this.btnCopy.addEventListener('click', async () => {
      if (!this.activeCode) return;
      const url = `${window.location.origin}${window.location.pathname}?room=${this.activeCode}`;
      try {
        await navigator.clipboard.writeText(url);
        this.showMessage(`Enlace copiado: ${url}`, true);
      } catch {
        this.showMessage(`Comparte este enlace: ${url}`, true);
      }
    });

    this.lobbyCharSelect.addEventListener('change', () => {
      this.client.updateMember({ characterId: this.lobbyCharSelect.value as CharacterId });
    });

    this.btnReady.addEventListener('click', () => {
      this.localReady = !this.localReady;
      this.client.updateMember({ ready: this.localReady });
    });

    this.membersListEl.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('[data-kick]');
      if (!btn) return;
      const targetId = btn.getAttribute('data-kick');
      if (targetId) this.client.kick(targetId);
    });

    this.btnLeave.addEventListener('click', () => {
      this.client.leaveRoom();
      this.showConnectView();
      this.clearStatus();
    });

    this.btnStart.addEventListener('click', async () => {
      this.clearStatus();
      this.btnStart.disabled = true;
      const res = await this.client.startMatch();
      this.btnStart.disabled = false;
      if (!res.ok) {
        this.showMessage(res.error ?? 'No se pudo iniciar la partida.', false);
      }
    });
  }
}
