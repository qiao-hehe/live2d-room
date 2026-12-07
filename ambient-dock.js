/**
 * 氛围粒子引擎 + 秘密大厅底部 Dock（实时时钟 / 星空八音盒与本地音乐 / 自定义快捷传送门）
 */
(() => {
  'use strict';

  const LINKS_STORAGE_KEY = 'live2d_room_quick_links_v3';
  const DEFAULT_LINKS = [
    { name: 'BD2 立绘', url: 'https://bd2l2dviewer.jelosus1.dev/', icon: '🗡️' },
    { name: 'ArtHub', url: 'https://arthub.skin/', icon: '🎭' },
    { name: '绳网站', url: 'https://qiao-hehe.github.io/', icon: '⚡' },
    { name: '衣姿参考', url: 'https://posewear.pages.dev/#pose', icon: '🎨' },
    { name: '捏捏菲比', url: 'https://phoebe-face-lab.vercel.app', icon: '🫧' },
    { name: 'ARKPAGES', url: 'https://arkpages.cc/', icon: '✦' },
  ];

  // ========== 1. 氛围粒子层（星尘 / 樱花 / 细雪） ==========
  class AmbientParticles {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.mode = 'stars'; // none | stars | sakura | snow
      this.items = [];
      this.rafId = null;

      window.addEventListener('resize', () => this.resize());
      this.resize();
      this.setMode('stars');
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = Math.floor(this.width * dpr);
      this.canvas.height = Math.floor(this.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    setMode(mode) {
      this.mode = mode;
      this.items = [];
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.ctx.clearRect(0, 0, this.width, this.height);

      if (mode === 'none') return;

      const count = mode === 'stars' ? 42 : mode === 'sakura' ? 28 : 48;
      for (let i = 0; i < count; i++) {
        this.items.push(this._spawn(true));
      }
      this._loop();
    }

    _spawn(randomY = false) {
      if (this.mode === 'stars') {
        return {
          x: Math.random() * this.width,
          y: randomY ? Math.random() * this.height : this.height + 20,
          r: 1.2 + Math.random() * 2.6,
          vy: -(0.12 + Math.random() * 0.28),
          vx: (Math.random() - 0.5) * 0.16,
          phase: Math.random() * Math.PI * 2,
          speed: 0.015 + Math.random() * 0.02,
          hue: Math.random() > 0.5 ? '192, 132, 252' : '96, 165, 250',
        };
      }
      if (this.mode === 'sakura') {
        return {
          x: Math.random() * this.width,
          y: randomY ? Math.random() * this.height : -20,
          size: 5 + Math.random() * 6,
          vy: 0.55 + Math.random() * 0.75,
          vx: -(0.25 + Math.random() * 0.45),
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.03,
          sway: Math.random() * Math.PI * 2,
          alpha: 0.45 + Math.random() * 0.4,
        };
      }
      // snow
      return {
        x: Math.random() * this.width,
        y: randomY ? Math.random() * this.height : -10,
        r: 1.2 + Math.random() * 2.8,
        vy: 0.45 + Math.random() * 0.9,
        vx: (Math.random() - 0.5) * 0.35,
        sway: Math.random() * Math.PI * 2,
        alpha: 0.35 + Math.random() * 0.5,
      };
    }

    _loop() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      for (let i = 0; i < this.items.length; i++) {
        const p = this.items[i];
        if (this.mode === 'stars') {
          p.x += p.vx;
          p.y += p.vy;
          p.phase += p.speed;
          const alpha = 0.18 + ((Math.sin(p.phase) + 1) / 2) * 0.52;
          ctx.beginPath();
          ctx.fillStyle = `rgba(${p.hue}, ${alpha.toFixed(3)})`;
          ctx.shadowColor = `rgba(${p.hue}, 0.65)`;
          ctx.shadowBlur = 10;
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
          if (p.y < -20 || p.x < -20 || p.x > this.width + 20) {
            this.items[i] = this._spawn(false);
          }
        } else if (this.mode === 'sakura') {
          p.sway += 0.02;
          p.x += p.vx + Math.sin(p.sway) * 0.4;
          p.y += p.vy;
          p.angle += p.spin;

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.fillStyle = `rgba(255, 183, 210, ${p.alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          if (p.y > this.height + 24 || p.x < -30) {
            this.items[i] = this._spawn(false);
          }
        } else if (this.mode === 'snow') {
          p.sway += 0.015;
          p.x += p.vx + Math.sin(p.sway) * 0.35;
          p.y += p.vy;
          ctx.beginPath();
          ctx.fillStyle = `rgba(240, 248, 255, ${p.alpha.toFixed(2)})`;
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();

          if (p.y > this.height + 16) {
            this.items[i] = this._spawn(false);
          }
        }
      }

      this.rafId = requestAnimationFrame(() => this._loop());
    }
  }

  // ========== 2. 迷你 BGM 音乐盒（支持内置柔和星空八音盒 + 用户自选本地歌单） ==========
  class MiniBgmPlayer {
    constructor(ui, onToast) {
      this.ui = ui;
      this.onToast = onToast;
      this.audio = new Audio();
      this.audio.loop = false;
      this.audio.volume = 0.55;

      this.playlist = []; // { name, url }
      this.trackIndex = -1;
      this.playing = false;

      // 内置 Web Audio 柔和星空八音盒合成器
      this.audioCtx = null;
      this.ambientTimer = null;
      this.ambientStep = 0;

      this.audio.addEventListener('ended', () => {
        if (this.playlist.length > 0) {
          this.nextTrack(true);
        }
      });

      this._bindEvents();
      this._renderLabel();
    }

    _bindEvents() {
      this.ui.toggleBtn.addEventListener('click', () => this.toggle());
      this.ui.addBtn.addEventListener('click', () => this.ui.fileInput.click());
      this.ui.nextBtn.addEventListener('click', () => {
        if (this.playlist.length > 1) {
          this.nextTrack(true);
        } else {
          this.onToast('点击 🎵+ 可导入本地 MP3 / FLAC / WAV 歌单');
        }
      });

      this.ui.fileInput.addEventListener('change', (e) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        this.addLocalTracks(files);
        this.ui.fileInput.value = '';
      });
    }

    addLocalTracks(files) {
      const startIndex = this.playlist.length;
      files.forEach((f) => {
        this.playlist.push({
          name: f.name.replace(/\.[^.]+$/, ''),
          url: URL.createObjectURL(f),
        });
      });
      this.stopAmbientSynth();
      this.trackIndex = startIndex;
      this.playLocalTrack();
      this.onToast(`已加入 ${files.length} 首本地 BGM`);
    }

    playLocalTrack() {
      const track = this.playlist[this.trackIndex];
      if (!track) return;
      this.audio.src = track.url;
      this.audio.play().catch(() => {});
      this.playing = true;
      this._renderLabel();
    }

    nextTrack(autoPlay = true) {
      if (!this.playlist.length) return;
      this.trackIndex = (this.trackIndex + 1) % this.playlist.length;
      if (autoPlay) this.playLocalTrack();
      else this._renderLabel();
    }

    toggle() {
      if (this.playlist.length > 0) {
        if (this.playing) {
          this.audio.pause();
          this.playing = false;
        } else {
          if (this.trackIndex < 0) this.trackIndex = 0;
          if (!this.audio.src) {
            this.playLocalTrack();
            return;
          }
          this.audio.play().catch(() => {});
          this.playing = true;
        }
      } else {
        if (this.playing) {
          this.stopAmbientSynth();
          this.playing = false;
        } else {
          this.startAmbientSynth();
          this.playing = true;
        }
      }
      this._renderLabel();
    }

    setVolume(vol01) {
      this.audio.volume = Math.max(0, Math.min(1, vol01 * 0.7));
    }

    startAmbientSynth() {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioCtx) this.audioCtx = new AudioCtx();
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume();

      // 治愈系五声音阶夜空八音盒旋律
      const notes = [523.25, 659.25, 783.99, 987.77, 783.99, 659.25, 587.33, 880.0, 783.99, 659.25, 523.25, 392.0];
      const playNote = () => {
        if (!this.audioCtx || !this.playing) return;
        const now = this.audioCtx.currentTime;
        const freq = notes[this.ambientStep % notes.length];
        this.ambientStep++;

        const osc = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);

        const peak = 0.055 * (this.audio.volume / 0.55 || 1);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.002, peak), now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);

        osc.connect(gain);
        gain.connect(this.audioCtx.destination);
        osc.start(now);
        osc.stop(now + 1.5);
      };

      playNote();
      clearInterval(this.ambientTimer);
      this.ambientTimer = setInterval(playNote, 1150);
    }

    stopAmbientSynth() {
      clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }

    _renderLabel() {
      this.ui.toggleBtn.textContent = this.playing ? '⏸' : '▶';
      this.ui.toggleBtn.classList.toggle('playing', this.playing);
      if (this.playlist.length > 0 && this.playlist[this.trackIndex]) {
        this.ui.titleEl.textContent = this.playlist[this.trackIndex].name;
      } else {
        this.ui.titleEl.textContent = this.playing ? '星空八音盒 · 播放中' : '星空八音盒';
      }
      this.ui.nextBtn.hidden = this.playlist.length <= 1;
    }
  }

  // ========== 3. 实时时钟与自定义快捷传送门 ==========
  function initHallDock(onToast) {
    const clockTime = document.getElementById('dock-clock-time');
    const clockDate = document.getElementById('dock-clock-date');
    const linksWrap = document.getElementById('quick-links');
    const addLinkBtn = document.getElementById('add-link-btn');
    const modal = document.getElementById('link-modal');
    const linkNameInput = document.getElementById('link-name-input');
    const linkUrlInput = document.getElementById('link-url-input');
    const linkIconInput = document.getElementById('link-icon-input');
    const saveLinkBtn = document.getElementById('save-link-btn');
    const closeLinkModalBtn = document.getElementById('close-link-modal');
    const resetLinksBtn = document.getElementById('reset-links-btn');

    // 时钟刷新
    const weekNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const updateClock = () => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      clockTime.textContent = `${hh}:${mm}`;
      clockDate.textContent = `${now.getMonth() + 1}/${now.getDate()} ${weekNames[now.getDay()]}`;
    };
    updateClock();
    setInterval(updateClock, 15000);

    // 快捷传送门读写
    let links = DEFAULT_LINKS.slice();
    try {
      const raw = localStorage.getItem(LINKS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) links = parsed;
      }
    } catch (_) {}

    const persistLinks = () => {
      try {
        localStorage.setItem(LINKS_STORAGE_KEY, JSON.stringify(links));
      } catch (_) {}
    };

    const renderLinks = () => {
      linksWrap.innerHTML = '';
      links.forEach((item, idx) => {
        const a = document.createElement('a');
        a.className = 'dock-link';
        a.href = item.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.title = `${item.name}（右键可删除）`;
        a.innerHTML = `<span class="dock-link-icon">${item.icon || '🔗'}</span><span>${item.name}</span>`;
        a.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          links.splice(idx, 1);
          persistLinks();
          renderLinks();
          onToast(`已移除快捷入口：${item.name}`);
        });
        linksWrap.appendChild(a);
      });
    };
    renderLinks();

    addLinkBtn.addEventListener('click', () => {
      linkNameInput.value = '';
      linkUrlInput.value = '';
      linkIconInput.value = '⭐';
      modal.classList.add('open');
      setTimeout(() => linkNameInput.focus(), 50);
    });

    closeLinkModalBtn.addEventListener('click', () => modal.classList.remove('open'));
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('open');
    });

    saveLinkBtn.addEventListener('click', () => {
      const name = linkNameInput.value.trim();
      let url = linkUrlInput.value.trim();
      const icon = linkIconInput.value.trim() || '🔗';
      if (!name || !url) {
        onToast('请填写名称和网址');
        return;
      }
      if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
      links.push({ name, url, icon });
      persistLinks();
      renderLinks();
      modal.classList.remove('open');
      onToast(`已添加快捷入口：${name}`);
    });

    resetLinksBtn.addEventListener('click', () => {
      links = DEFAULT_LINKS.slice();
      persistLinks();
      renderLinks();
      modal.classList.remove('open');
      onToast('已恢复默认宝藏传送门');
    });

    // 初始化粒子与 BGM 播放器
    const particles = new AmbientParticles(document.getElementById('particle-canvas'));
    const bgm = new MiniBgmPlayer(
      {
        toggleBtn: document.getElementById('bgm-toggle-btn'),
        nextBtn: document.getElementById('bgm-next-btn'),
        addBtn: document.getElementById('bgm-add-btn'),
        titleEl: document.getElementById('bgm-title'),
        fileInput: document.getElementById('bgm-file-input'),
      },
      onToast
    );

    return { particles, bgm };
  }

  window.initHallDock = initHallDock;
})();
