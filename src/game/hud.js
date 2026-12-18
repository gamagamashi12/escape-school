import { REWARDS } from './rewards.js';

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function drawRunnerTeacher(ctx, phase, facing) {
  ctx.clearRect(0, 0, 64, 64);
  const swing = Math.sin(phase);
  ctx.save();
  if (facing < 0) {
    ctx.translate(64, 0);
    ctx.scale(-1, 1);
  }

  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(32, 58, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#3a3f4b';
  ctx.fillRect(24, 42 + swing * 2, 7, 13);
  ctx.fillRect(34, 42 - swing * 2, 7, 13);
  ctx.fillStyle = '#2b2b2b';
  ctx.fillRect(21, 54 + swing * 2, 11, 6);
  ctx.fillRect(33, 54 - swing * 2, 11, 6);

  ctx.fillStyle = '#b04a6a';
  ctx.fillRect(22, 24, 21, 20);
  ctx.fillRect(17, 26 - swing * 4, 6, 13);
  ctx.fillRect(43, 26 + swing * 4, 6, 13);
  ctx.fillStyle = '#e7b688';
  ctx.fillRect(17, 37 - swing * 4, 6, 6);
  ctx.fillRect(43, 37 + swing * 4, 6, 6);

  ctx.fillStyle = '#e7b688';
  ctx.fillRect(24, 6, 20, 18);
  ctx.fillStyle = '#6b4a35';
  ctx.fillRect(22, 3, 24, 8);
  ctx.fillRect(22, 8, 4, 13);
  ctx.fillStyle = '#1d1d24';
  ctx.fillRect(38, 15, 3, 3);
  // angry brow
  ctx.fillStyle = '#6b4a35';
  ctx.fillRect(37, 11, 7, 2);
  ctx.restore();
}

function drawRunnerHero(ctx, phase, facing) {
  ctx.clearRect(0, 0, 64, 64);
  const swing = Math.sin(phase);
  ctx.save();
  if (facing < 0) {
    ctx.translate(64, 0);
    ctx.scale(-1, 1);
  }

  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(32, 58, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // legs
  ctx.fillStyle = '#2b3550';
  ctx.fillRect(24, 42 + swing * 2, 7, 13);
  ctx.fillRect(34, 42 - swing * 2, 7, 13);
  ctx.fillStyle = '#f0f0f0';
  ctx.fillRect(21, 54 + swing * 2, 11, 6);
  ctx.fillRect(33, 54 - swing * 2, 11, 6);

  // backpack (behind torso)
  ctx.fillStyle = '#ff7a3d';
  ctx.fillRect(13, 27, 10, 16);

  // torso
  ctx.fillStyle = '#2f7de1';
  ctx.fillRect(22, 24, 21, 20);

  // arms
  ctx.fillStyle = '#2f7de1';
  ctx.fillRect(17, 26 - swing * 4, 6, 13);
  ctx.fillRect(43, 26 + swing * 4, 6, 13);
  ctx.fillStyle = '#f0c08a';
  ctx.fillRect(17, 37 - swing * 4, 6, 6);
  ctx.fillRect(43, 37 + swing * 4, 6, 6);

  // head
  ctx.fillStyle = '#f0c08a';
  ctx.fillRect(24, 6, 20, 18);
  ctx.fillStyle = '#3a2a20';
  ctx.fillRect(22, 3, 24, 8);
  ctx.fillRect(22, 8, 4, 13);
  ctx.fillStyle = '#1d1d24';
  ctx.fillRect(38, 15, 3, 3);
  ctx.restore();
}

export class HUD {
  constructor({ onAction }) {
    this.onAction = onAction;
    this.hudEl = document.getElementById('hud');
    this.screenEl = document.getElementById('screen');
    const handleClick = (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn || btn.disabled) return;
      this.onAction(btn.dataset.action, btn.dataset);
    };
    const handleSetting = (e) => {
      const input = e.target.closest('[data-setting]');
      if (!input) return;
      const key = input.dataset.setting;
      const value =
        input.type === 'checkbox'
          ? input.checked
          : input.type === 'range'
            ? Number(input.value)
            : input.value;
      this.onAction('setting-change', { key, value });
      if (input.type === 'range') {
        const valEl = this.screenEl.querySelector(`[data-setting-val="${key}"]`);
        if (valEl) {
          const fmt = input.dataset.format;
          valEl.textContent =
            fmt === 'percent'
              ? `${Math.round(value)}%`
              : fmt === 'sens'
                ? `${(value / 100).toFixed(1)}×`
                : String(value);
        }
      }
    };
    this.screenEl.addEventListener('click', handleClick);
    this.screenEl.addEventListener('input', handleSetting);
    this.screenEl.addEventListener('change', handleSetting);
    this.hudEl.addEventListener('click', handleClick);
    this.els = {};
    this.indicatorPool = new Map();
    this.runnerRaf = null;
    this.toastTimeout = null;
    this.buildHud();
  }

  buildHud() {
    this.hudEl.innerHTML = `
      <div class="hud-top-left">
        <div class="hud-level" data-el="level"></div>
        <div class="hud-objective" data-el="objective"></div>
        <div class="hud-hint" data-el="hint"></div>
        <div class="hud-rewards" data-el="rewards" style="display:none"></div>
      </div>
      <div class="hud-detection" data-el="detection">
        <div class="hud-detection-label"><span>DETECTION</span><span data-el="detPct">0%</span></div>
        <div class="hud-detection-bar"><div class="hud-detection-fill" data-el="detFill"></div></div>
      </div>
      <div class="hud-top-right">
        <button class="hud-view-btn" data-action="toggle-view" data-el="viewBtn">Top View (V)</button>
        <div class="hud-chip paper" data-el="paper" style="display:none"><span class="swatch paperball"></span><span data-el="paperText">PAPER ×2 (Q)</span></div>
        <div class="hud-chip phone" data-el="phone" style="display:none"><span class="swatch phone"></span><span data-el="phoneText">PHONE (G)</span></div>
        <div class="hud-chip fire" data-el="fire" style="display:none"><span data-el="fireText">FIRE DRILL (F)</span></div>
        <div class="hud-chip note" data-el="note" style="display:none"><span data-el="noteText">NOTE (T)</span></div>
        <div class="hud-chip keys" data-el="keys" style="display:none"><span class="swatch gold"></span><span data-el="keysText">KEYS 0/3</span></div>
        <div class="hud-chip key" data-el="key" style="display:none"><span class="swatch"></span>KEYCARD</div>
        <div class="hud-chip state" data-el="state" style="display:none">CRAWLING</div>
        <div class="hud-chip state hidden" data-el="hiddenChip" style="display:none">HIDDEN</div>
      </div>
      <div class="hud-indicators" data-el="indicators"></div>
      <div class="hud-toast" data-el="toast"></div>
      <div class="hud-lock-hint" data-el="lockHint">Click the game to look around</div>
      <div class="hud-prompt" data-el="prompt"></div>
      <div class="hud-controls">
        <kbd>WASD</kbd> move · <kbd>SHIFT</kbd> sneak · <kbd>C</kbd> crawl · <kbd>SPACE</kbd> climb · <kbd>V</kbd> view · <kbd>E</kbd> interact<span data-el="paperControl" style="display:none"> · <kbd>Q</kbd> paper</span><span data-el="phoneControl" style="display:none"> · <kbd>G</kbd> phone</span><span data-el="fireControl" style="display:none"> · <kbd>F</kbd> drill</span><span data-el="noteControl" style="display:none"> · <kbd>T</kbd> note</span> · <kbd>R</kbd> restart · <kbd>ESC</kbd> pause
      </div>
    `;
    this.hudEl.querySelectorAll('[data-el]').forEach((el) => {
      this.els[el.dataset.el] = el;
    });
  }

  showHud(def) {
    this.els.level.textContent = def.label;
    this.els.objective.textContent = def.objective;
    this.els.hint.textContent = def.hint;
    this.els.detection.classList.remove('show');
    this.els.prompt.classList.remove('show');
    this.els.key.style.display = 'none';
    this.els.keys.style.display = 'none';
    this.els.state.style.display = 'none';
    this.els.lockHint.classList.remove('show');
    this.hudEl.classList.add('visible');
  }

  hideHud() {
    this.hudEl.classList.remove('visible', 'hud-intro');
  }

  setIntro(active) {
    this.hudEl.classList.toggle('hud-intro', !!active);
  }

  updateIndicators(items = []) {
    const el = this.els.indicators;
    if (!el) return;
    const seen = new Set();
    for (const item of items) {
      seen.add(item.id);
      let div = this.indicatorPool.get(item.id);
      if (!div) {
        div = document.createElement('div');
        div.className = 'hud-indicator';
        div.innerHTML = '<span class="ind-arrow">▲</span><span class="ind-symbol"></span>';
        el.appendChild(div);
        this.indicatorPool.set(item.id, div);
      }
      div.style.display = 'flex';
      div.style.left = `${item.sx * 100}%`;
      div.style.top = `${item.sy * 100}%`;
      div.style.color = item.color;
      div.style.setProperty(
        '--ang',
        `${(Math.atan2(item.sx - 0.5, -(item.sy - 0.5)) * 180) / Math.PI}deg`
      );
      div.querySelector('.ind-symbol').textContent = item.symbol;
    }
    for (const [id, div] of this.indicatorPool) {
      if (!seen.has(id)) div.style.display = 'none';
    }
  }

  setViewMode(viewMode) {
    if (!this.els.viewBtn) return;
    this.els.viewBtn.textContent = viewMode === 'top' ? '3D View (V)' : 'Top View (V)';
  }

  setRewards(list) {
    if (!this.els.rewards) return;
    if (!list || !list.length) {
      this.els.rewards.style.display = 'none';
      this.els.rewards.innerHTML = '';
      return;
    }
    this.els.rewards.style.display = 'flex';
    this.els.rewards.innerHTML = list
      .map(
        (r) =>
          `<span class="reward-chip" title="${esc(r.desc)}">${esc(r.short)}${r.count > 1 ? ` ×${r.count}` : ''}</span>`
      )
      .join('');
  }

  setPaperUnlocked(unlocked) {
    if (this.els.paperControl) this.els.paperControl.style.display = unlocked ? 'inline' : 'none';
  }

  setVerbHud(paper, phone, fire, note = false) {
    this.setPaperUnlocked(paper);
    if (this.els.phoneControl) this.els.phoneControl.style.display = phone ? 'inline' : 'none';
    if (this.els.fireControl) this.els.fireControl.style.display = fire ? 'inline' : 'none';
    if (this.els.noteControl) this.els.noteControl.style.display = note ? 'inline' : 'none';
  }

  showToast(text, duration = 1700) {
    if (!this.els.toast) return;
    clearTimeout(this.toastTimeout);
    this.els.toast.textContent = text;
    this.els.toast.classList.add('show');
    this.toastTimeout = setTimeout(() => this.els.toast.classList.remove('show'), duration);
  }

  update({
    suspicion = 0,
    hasKey = false,
    showKeys = false,
    keys = 0,
    keysTotal = 0,
    stateChip = '',
    prompt = '',
    promptLocked = false,
    showLockHint = false,
    paperUnlocked = false,
    paperCharges = 0,
    phoneCharges = 0,
    fireDrillLeft = 0,
    noteCharges = 0,
    hidden = false,
  }) {
    const det = this.els.detection;
    det.classList.toggle('danger', suspicion > 0.7);
    if (suspicion > 0.01) {
      det.classList.add('show');
      const pct = Math.min(100, Math.round(suspicion * 100));
      this.els.detFill.style.width = `${pct}%`;
      this.els.detFill.style.backgroundColor = `hsl(${Math.round(48 * (1 - suspicion))} 100% 62%)`;
      this.els.detPct.textContent = `${pct}%`;
    } else {
      det.classList.remove('show');
    }

    this.els.key.style.display = hasKey ? 'flex' : 'none';
    this.els.keys.style.display = showKeys ? 'flex' : 'none';
    if (showKeys) this.els.keysText.textContent = `KEYS ${keys}/${keysTotal}`;
    this.els.state.style.display = stateChip ? 'flex' : 'none';
    if (stateChip) this.els.state.textContent = stateChip;
    if (this.els.hiddenChip) {
      this.els.hiddenChip.style.display = hidden ? 'flex' : 'none';
    }

    this.els.paper.style.display = paperUnlocked ? 'flex' : 'none';
    if (paperUnlocked) {
      this.els.paper.classList.toggle('ready', paperCharges > 0);
      this.els.paperText.textContent = `PAPER ×${paperCharges} (Q)`;
    }
    this.els.phone.style.display = phoneCharges > 0 ? 'flex' : 'none';
    if (phoneCharges > 0) this.els.phoneText.textContent = `PHONE ×${phoneCharges} (G)`;
    this.els.fire.style.display = fireDrillLeft > 0 ? 'flex' : 'none';
    this.els.note.style.display = noteCharges > 0 ? 'flex' : 'none';

    if (prompt) {
      this.els.prompt.textContent = prompt;
      this.els.prompt.classList.add('show');
      this.els.prompt.classList.toggle('locked', promptLocked);
    } else {
      this.els.prompt.classList.remove('show');
    }

    this.els.lockHint.classList.toggle('show', showLockHint);
  }

  openScreen(html) {
    this.stopRunner();
    this.screenEl.innerHTML = html;
    this.screenEl.classList.add('open');
  }

  hideScreen() {
    this.stopRunner();
    this.screenEl.classList.remove('open', 'blackout');
    this.screenEl.innerHTML = '';
  }

  showMenu(levels, progress) {
    const cards = levels
      .map((lv, i) => {
        const unlocked = i < progress.unlocked;
        return `
          <button class="level-card" data-action="start" data-level="${i}" ${unlocked ? '' : 'disabled'}>
            <span class="lv-num">Level ${String(i + 1).padStart(2, '0')}</span>
            <span class="lv-name">${esc(lv.name)}</span>
            ${unlocked ? '' : '<span class="lv-lock">Locked</span>'}
          </button>`;
      })
      .join('');

    this.openScreen(`
      <div class="menu-panel panel">
        <button class="menu-settings-btn" data-action="settings">Settings</button>
        <button class="menu-daily-btn" data-action="start-daily">Daily Run</button>
        <h1 class="menu-title">School<span>Escape</span></h1>
        <div class="menu-levels">${cards}</div>
      </div>
      <div class="menu-runner student"><canvas width="64" height="64"></canvas></div>
      <div class="menu-runner teacher"><canvas width="64" height="64"></canvas></div>
    `);
    this.startRunner();
  }

  startRunner() {
    this.stopRunner();
    const panel = this.screenEl.querySelector('.menu-panel');
    const studentEl = this.screenEl.querySelector('.menu-runner.student');
    const teacherEl = this.screenEl.querySelector('.menu-runner.teacher');
    if (!panel || !studentEl || !teacherEl) return;
    const sctx = studentEl.querySelector('canvas').getContext('2d');
    const tctx = teacherEl.querySelector('canvas').getContext('2d');
    let last = performance.now();
    let dist = 0;
    let phase = 0;
    let jump = 0;
    let jumpElapsed = 0;
    let jumpDur = 0;
    let jumpHeight = 0;
    let nextJump = 1 + Math.random() * 2.5;

    const pointOn = (d, left, top, width, height) => {
      if (d < width) return { x: left + d, y: top, facing: 1 };
      if (d < width + height) return { x: left + width, y: top + (d - width), facing: 1 };
      if (d < 2 * width + height) {
        return { x: left + width - (d - width - height), y: top + height, facing: -1 };
      }
      return { x: left, y: top + height - (d - 2 * width - height), facing: -1 };
    };

    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const rect = panel.getBoundingClientRect();
      if (!rect.width) {
        this.runnerRaf = requestAnimationFrame(tick);
        return;
      }
      const left = rect.left;
      const top = rect.top;
      const width = rect.width;
      const height = rect.height;
      const per = 2 * (width + height);
      dist = (dist + 150 * dt) % per;
      phase += dt * 13;

      if (jumpDur > 0) {
        jumpElapsed += dt;
        const t = Math.min(1, jumpElapsed / jumpDur);
        jump = Math.sin(Math.PI * t) * jumpHeight;
        if (t >= 1) {
          jumpDur = 0;
          jump = 0;
          nextJump = 2 + Math.random() * 3.5;
        }
      } else {
        nextJump -= dt;
        if (nextJump <= 0) {
          jumpDur = 0.55;
          jumpElapsed = 0;
          jumpHeight = 14 + Math.random() * 6;
        }
      }

      const s = pointOn(dist, left, top, width, height);
      const teacherDist = (dist - 62 + per) % per;
      const t = pointOn(teacherDist, left, top, width, height);
      // feet sit on the panel border; the student randomly jumps up
      studentEl.style.transform = `translate(${s.x - 32}px, ${s.y - 60 - jump}px)`;
      teacherEl.style.transform = `translate(${t.x - 32}px, ${t.y - 60}px)`;
      drawRunnerHero(sctx, phase, s.facing);
      drawRunnerTeacher(tctx, phase + 1.2, t.facing);
      this.runnerRaf = requestAnimationFrame(tick);
    };

    this.runnerRaf = requestAnimationFrame(tick);
  }

  stopRunner() {
    if (this.runnerRaf) cancelAnimationFrame(this.runnerRaf);
    this.runnerRaf = null;
  }

  showPause(def) {
    this.openScreen(`
      <div class="panel">
        <div class="eyebrow">${esc(def.label)}</div>
        <h2 class="title">Paused</h2>
        <p class="subtitle">${esc(def.objective)}</p>
        <div class="btn-row">
          <button class="btn primary" data-action="resume">Resume</button>
          <button class="btn" data-action="retry">Restart Level</button>
          <button class="btn" data-action="settings">Settings</button>
          <button class="btn danger" data-action="quit-run">Quit Run</button>
        </div>
      </div>
    `);
  }

  showSettings(settings) {
    const pct = (k) => Math.round((settings[k] ?? 0) * 100);
    this.openScreen(`
      <div class="panel wide settings-panel">
        <div class="eyebrow">Options</div>
        <h2 class="title">Settings</h2>
        <div class="settings-grid">
          <label class="setting-row">
            <span>Master volume</span>
            <input type="range" min="0" max="100" value="${pct('master')}" data-setting="master" data-format="percent" />
            <span class="setting-val" data-setting-val="master">${pct('master')}%</span>
          </label>
          <label class="setting-row">
            <span>Music volume</span>
            <input type="range" min="0" max="100" value="${pct('music')}" data-setting="music" data-format="percent" />
            <span class="setting-val" data-setting-val="music">${pct('music')}%</span>
          </label>
          <label class="setting-row">
            <span>SFX volume</span>
            <input type="range" min="0" max="100" value="${pct('sfx')}" data-setting="sfx" data-format="percent" />
            <span class="setting-val" data-setting-val="sfx">${pct('sfx')}%</span>
          </label>
          <label class="setting-row">
            <span>Mouse sensitivity</span>
            <input type="range" min="30" max="250" value="${Math.round((settings.sensitivity ?? 1) * 100)}" data-setting="sensitivity" data-format="sens" />
            <span class="setting-val" data-setting-val="sensitivity">${(settings.sensitivity ?? 1).toFixed(1)}×</span>
          </label>
          <label class="setting-row check">
            <span>Invert Y</span>
            <input type="checkbox" ${settings.invertY ? 'checked' : ''} data-setting="invertY" />
          </label>
          <label class="setting-row check">
            <span>Colorblind-safe cones</span>
            <input type="checkbox" ${settings.colorblindCones ? 'checked' : ''} data-setting="colorblindCones" />
          </label>
          <label class="setting-row check">
            <span>Reduce motion</span>
            <input type="checkbox" ${settings.reduceMotion ? 'checked' : ''} data-setting="reduceMotion" />
          </label>
          <label class="setting-row">
            <span>Shadow quality</span>
            <select data-setting="shadows">
              ${['off', 'low', 'high']
                .map((v) => `<option value="${v}" ${settings.shadows === v ? 'selected' : ''}>${v.toUpperCase()}</option>`)
                .join('')}
            </select>
          </label>
        </div>
        <p class="settings-note">Press M during play to mute / unmute. Changes save automatically.</p>
        <div class="btn-row">
          <button class="btn primary" data-action="settings-back">Back</button>
        </div>
      </div>
    `);
  }

  showBusted() {
    this.openScreen(`
      <div class="busted-overlay">
        <div class="busted-stamp">BUSTED!</div>
      </div>
    `);
  }

  showQuitConfirm(def) {
    this.openScreen(`
      <div class="panel">
        <div class="eyebrow">${esc(def.label)}</div>
        <h2 class="title voxel-red">Quit Run?</h2>
        <p class="subtitle">Your rewards, run time and this attempt will be lost. Unlocked levels stay saved.</p>
        <div class="btn-row">
          <button class="btn primary" data-action="resume">Keep Playing</button>
          <button class="btn danger" data-action="menu">Quit Run</button>
        </div>
      </div>
    `);
  }

  showCaught(def) {
    this.openScreen(`
      <div class="panel">
        <div class="eyebrow">${esc(def.label)}</div>
        <h2 class="title voxel-red">Caught!</h2>
        <p class="subtitle">${esc(def.caughtText || 'A teacher spotted you. Back to your seat!')}</p>
        <div class="btn-row">
          <button class="btn primary" data-action="retry">Try Again</button>
          <button class="btn" data-action="menu">Main Menu</button>
        </div>
      </div>
    `);
  }

  showRewards(def, nextDef, choices, activeList = [], clearTime = 0, practice = false) {
    const cards = choices
      .map((id) => {
        const reward = REWARDS[id];
        if (!reward) return '';
        return `
          <button class="reward-card" data-action="reward" data-reward="${id}">
            <span class="reward-short">${esc(reward.short)}</span>
            <span class="reward-name">${esc(reward.name)}</span>
            <span class="reward-desc">${esc(reward.desc)}</span>
          </button>`;
      })
      .join('');
    const active = activeList.length
      ? activeList
          .map((r) => `<span class="reward-chip">${esc(r.short)}${r.count > 1 ? ` ×${r.count}` : ''}</span>`)
          .join('')
      : '<span class="reward-none">No rewards yet</span>';

    this.openScreen(`
      <div class="panel wide reward-panel">
        <div class="eyebrow">${practice ? 'PRACTICE · ' : ''}${esc(def.label)} · CLEARED IN ${clearTime.toFixed(1)}S</div>
        <h2 class="title voxel-green">Door Open</h2>
        <p class="subtitle">${esc(def.completeText || 'You slipped out.')} The next door connects to <strong>${esc(nextDef.name)}</strong>. ${practice ? 'Practice run — no rank will be recorded.' : 'Choose one reward to carry through the rest of the run.'}</p>
        <div class="reward-grid">${cards}</div>
        <div class="reward-active"><span class="reward-active-label">ACTIVE</span>${active}</div>
        <div class="btn-row">
          <button class="btn" data-action="menu">Leave Run</button>
        </div>
      </div>
    `);
  }

  showTransition(def) {
    this.openScreen(`
      <div class="transition-screen">
        <div class="transition-door"><span></span><span></span></div>
        <div class="transition-eyebrow">THE DOOR OPENS</div>
        <h2 class="transition-title">${esc(def.name)}</h2>
        <p class="transition-sub">${esc(def.label)}</p>
        <p class="transition-note">Top view opens inside.</p>
      </div>
    `);
    this.screenEl.classList.add('blackout');
  }

  showPracticeClear(def, clearTime = 0) {
    this.openScreen(`
      <div class="panel">
        <div class="eyebrow">Practice · ${esc(def.label)}</div>
        <h2 class="title voxel-green">Level Clear</h2>
        <p class="subtitle">${esc(def.completeText || 'You slipped out.')} Clear time ${clearTime.toFixed(1)}s. Practice runs do not award a rank or record a run time.</p>
        <div class="btn-row">
          <button class="btn primary" data-action="again">Play Full Run</button>
          <button class="btn" data-action="menu">Main Menu</button>
        </div>
      </div>
    `);
  }

  showWin(stats = {}) {
    const time = stats.time ?? 0;
    const rank = stats.rank ?? 'A';
    const caught = stats.caught ?? 0;
    const restarts = stats.restarts ?? 0;
    const medals = stats.medals || [];
    const medalsHtml = medals.length
      ? `<div class="medals">${medals.map((m) => `<span class="medal">${esc(m)}</span>`).join('')}</div>`
      : '';
    const seedText = stats.seed
      ? `<div class="run-seed">${stats.daily ? 'Daily Run · ' : ''}Seed ${stats.seed}</div>`
      : '';
    const active = stats.activeList || [];
    const rewards = active.length
      ? active
          .map((r) => `<span class="reward-chip">${esc(r.short)}${r.count > 1 ? ` ×${r.count}` : ''}</span>`)
          .join('')
      : '<span class="reward-none">No rewards</span>';
    this.openScreen(`
      <div class="panel wide">
        <div class="eyebrow">The Principal Is Beaten</div>
        <h2 class="title voxel-gold">You Escaped School!</h2>
        <p class="subtitle">You crawled under desks, climbed the cabinets, slipped out of the flag ceremony, and got past the Principal. The bell hasn't even rung yet.</p>
        <div class="stats">
          <div class="stat"><div class="stat-val">${esc(rank)}</div><div class="stat-label">Rank</div></div>
          <div class="stat"><div class="stat-val">${Math.round(time)}s</div><div class="stat-label">Run Time</div></div>
          <div class="stat"><div class="stat-val">${caught}</div><div class="stat-label">Caught</div></div>
          <div class="stat"><div class="stat-val">${restarts}</div><div class="stat-label">Restarts</div></div>
          <div class="stat"><div class="stat-val">${active.reduce((n, r) => n + r.count, 0)}</div><div class="stat-label">Rewards</div></div>
        </div>
        ${medalsHtml}
        ${seedText}
        <div class="reward-active"><span class="reward-active-label">BUILD</span>${rewards}</div>
        <div class="btn-row">
          <button class="btn primary" data-action="again">Play Again</button>
          <button class="btn" data-action="menu">Main Menu</button>
        </div>
      </div>
    `);
  }
}
