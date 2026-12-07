/**
 * Live2D Room v2.0 · 双引擎二次元角色大厅核心脚本
 * 统一调度三种舞台模式：
 * 1) Live2D (Cubism 2 + 3/4)
 * 2) Spine WebGL (4.1 + 4.2 自动识别与热切换)
 * 3) 2.5D 视差动态立绘（任意高清 PNG/JPG/WebP）
 */
(() => {
  'use strict';

  window.PIXI = PIXI;
  const { Live2DModel, SoundManager } = PIXI.live2d;

  // ========== DOM 引用 ==========
  const dom = {
    stage: document.getElementById('stage-container'),
    live2dCanvas: document.getElementById('live2d-canvas'),
    spineCanvas: document.getElementById('spine-canvas'),
    parallaxStage: document.getElementById('parallax-stage'),
    parallaxCard: document.getElementById('parallax-card'),
    parallaxImg: document.getElementById('parallax-img'),
    customBgLayer: document.getElementById('custom-bg-layer'),
    loadingOverlay: document.getElementById('loading-overlay'),
    loadingText: document.getElementById('loading-text'),
    loadingProgressWrap: document.getElementById('loading-progress-wrap'),
    loadingProgressBar: document.getElementById('loading-progress-bar'),
    emptyStage: document.getElementById('empty-stage'),
    emptyFolderBtn: document.getElementById('empty-folder-btn'),
    emptyZipBtn: document.getElementById('empty-zip-btn'),
    emptyImageBtn: document.getElementById('empty-image-btn'),
    speechBubble: document.getElementById('speech-bubble'),
    dropOverlay: document.getElementById('drop-overlay'),
    toast: document.getElementById('toast'),

    activeModelBadge: document.getElementById('active-model-badge'),
    modelCount: document.getElementById('model-count'),
    modelCategoryBar: document.getElementById('model-category-bar'),
    modelSearchInput: document.getElementById('model-search-input'),
    modelList: document.getElementById('model-list'),
    modelCredit: document.getElementById('model-credit'),

    leftPanel: document.getElementById('left-panel'),
    rightPanel: document.getElementById('right-panel'),
    drawerBackdrop: document.getElementById('drawer-backdrop'),
    sheetHandleBar: document.getElementById('sheet-handle-bar'),
    hallDock: document.getElementById('hall-dock'),
    toggleLeftBtn: document.getElementById('toggle-left-btn'),
    toggleRightBtn: document.getElementById('toggle-right-btn'),
    immersiveBtn: document.getElementById('immersive-btn'),
    exitImmersiveBtn: document.getElementById('exit-immersive-btn'),

    prevModelBtn: document.getElementById('prev-model-btn'),
    nextModelBtn: document.getElementById('next-model-btn'),
    randomActionBtn: document.getElementById('random-action-btn'),
    resetViewBtn: document.getElementById('reset-view-btn'),
    shotBgBtn: document.getElementById('shot-bg-btn'),
    shotPngBtn: document.getElementById('shot-png-btn'),

    importFolderBtn: document.getElementById('import-folder-btn'),
    importZipBtn: document.getElementById('import-zip-btn'),
    importImageBtn: document.getElementById('import-image-btn'),
    folderInput: document.getElementById('folder-input'),
    zipInput: document.getElementById('zip-input'),
    imageInput: document.getElementById('image-input'),

    // 三模式右侧控制区块
    live2dControls: document.getElementById('live2d-controls'),
    spineControls: document.getElementById('spine-controls'),
    parallaxControls: document.getElementById('parallax-controls'),

    // Live2D 控件
    expressionGrid: document.getElementById('expression-grid'),
    resetExpBtn: document.getElementById('reset-exp-btn'),
    l2dMotionFilters: document.getElementById('l2d-motion-filters'),
    motionGroups: document.getElementById('motion-groups'),
    motionCount: document.getElementById('motion-count'),

    // Spine 控件
    spineVerBadge: document.getElementById('spine-ver-badge'),
    spinePlayBtn: document.getElementById('spine-play-btn'),
    spineLoopBtn: document.getElementById('spine-loop-btn'),
    spineVerSwitchBtn: document.getElementById('spine-ver-switch-btn'),
    spineSpeedSlider: document.getElementById('spine-speed-slider'),
    spineSpeedVal: document.getElementById('spine-speed-val'),
    spinePmaToggle: document.getElementById('spine-pma-toggle'),
    spineSkinGrid: document.getElementById('spine-skin-grid'),
    spineAnimSearch: document.getElementById('spine-anim-search'),
    spineAnimFilters: document.getElementById('spine-anim-filters'),
    spineAnimGrid: document.getElementById('spine-anim-grid'),
    spineAnimCount: document.getElementById('spine-anim-count'),

    // 2.5D 视差控件
    parallaxDepthSlider: document.getElementById('parallax-depth-slider'),
    parallaxDepthVal: document.getElementById('parallax-depth-val'),
    parallaxBreatheToggle: document.getElementById('parallax-breathe-toggle'),
    parallaxGlowToggle: document.getElementById('parallax-glow-toggle'),

    // 舞台与全局控件
    bgPresets: document.getElementById('bg-presets'),
    particlePresets: document.getElementById('particle-presets'),
    uploadBgBtn: document.getElementById('upload-bg-btn'),
    clearBgBtn: document.getElementById('clear-bg-btn'),
    bgFileInput: document.getElementById('bg-file-input'),
    bgBlurWrap: document.getElementById('bg-blur-wrap'),
    bgBlurSlider: document.getElementById('bg-blur-slider'),
    bgBlurVal: document.getElementById('bg-blur-val'),

    scaleSlider: document.getElementById('scale-slider'),
    scaleVal: document.getElementById('scale-val'),
    volumeSlider: document.getElementById('volume-slider'),
    volumeVal: document.getElementById('volume-val'),
    trackMouseToggle: document.getElementById('track-mouse-toggle'),
    tapInteractToggle: document.getElementById('tap-interact-toggle'),
    flipXToggle: document.getElementById('flip-x-toggle'),
    hitareaToggle: document.getElementById('hitarea-toggle'),
    dockToggle: document.getElementById('dock-toggle'),
  };

  // ========== 全局状态 ==========
  const state = {
    mode: 'live2d', // live2d | spine | parallax
    pixiApp: null,
    spineEngine: null,
    hallDock: null,

    models: [],
    currentEntry: null,
    currentModel: null,
    hitAreaOverlay: null,
    spineMeta: null,

    baseScale: 1,
    zoomFactor: 1,
    offsetX: 0,
    offsetY: 0,
    flipX: false,
    trackMouse: true,
    tapInteract: true,
    showHitArea: false,

    parallaxDepth: 12,
    parallaxTiltX: 0,
    parallaxTiltY: 0,

    currentBgClass: 'bg-aurora',
    customBgUrl: null,
    modelCategoryFilter: 'all',
    modelSearchQuery: '',
    favorites: new Set(),
    l2dMotionFilter: 'all',
    spineAnimFilter: 'all',
    spineAnimQuery: '',
    pointers: new Map(),
    pinching: false,
    pinchStartDist: 0,
    pinchStartZoom: 1,
    pinchStartMidX: 0,
    pinchStartMidY: 0,
    dragging: false,
    dragMoved: false,
    dragStartX: 0,
    dragStartY: 0,
    startOffsetX: 0,
    startOffsetY: 0,
    speechTimer: null,
    toastTimer: null,
    loadToken: 0,
  };

  function isMobileViewport() {
    return window.innerWidth <= 768;
  }

  function syncDrawerBackdrop() {
    if (!dom.drawerBackdrop) return;
    if (!isMobileViewport()) {
      dom.drawerBackdrop.classList.remove('active');
      return;
    }
    const anyOpen =
      !dom.leftPanel.classList.contains('collapsed') ||
      !dom.rightPanel.classList.contains('collapsed');
    dom.drawerBackdrop.classList.toggle('active', anyOpen);
  }

  function closeAllMobileDrawers() {
    dom.leftPanel.classList.add('collapsed');
    dom.rightPanel.classList.add('collapsed');
    syncDrawerBackdrop();
  }

  // ========== 基础工具 ==========
  function showToast(message, duration = 2600) {
    clearTimeout(state.toastTimer);
    dom.toast.textContent = message;
    dom.toast.classList.add('show');
    state.toastTimer = setTimeout(() => {
      dom.toast.classList.remove('show');
    }, duration);
  }

  function showSpeech(text, duration = 3600) {
    if (!text) return;
    clearTimeout(state.speechTimer);
    dom.speechBubble.textContent = text;
    dom.speechBubble.classList.add('show');
    state.speechTimer = setTimeout(() => {
      dom.speechBubble.classList.remove('show');
    }, duration);
  }

  const FAV_STORAGE_KEY = 'live2d_room_favorites_v1';
  const PREFS_STORAGE_KEY = 'live2d_room_prefs_v1';

  function loadUserStorage() {
    try {
      const favRaw = localStorage.getItem(FAV_STORAGE_KEY);
      if (favRaw) {
        const arr = JSON.parse(favRaw);
        if (Array.isArray(arr)) state.favorites = new Set(arr);
      }
      const prefRaw = localStorage.getItem(PREFS_STORAGE_KEY);
      if (prefRaw) {
        return JSON.parse(prefRaw) || {};
      }
    } catch (_) {}
    return {};
  }

  function saveFavorites() {
    try {
      localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(Array.from(state.favorites)));
    } catch (_) {}
  }

  function savePrefs(patch) {
    try {
      const cur = loadUserStorage();
      const next = { ...cur, ...patch };
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(next));
    } catch (_) {}
  }

  function setLoading(visible, text = '正在唤醒角色...', progressPct = null) {
    dom.loadingText.textContent = text;
    dom.loadingOverlay.classList.toggle('hidden', !visible);
    if (dom.loadingProgressWrap && dom.loadingProgressBar) {
      if (visible && typeof progressPct === 'number') {
        dom.loadingProgressWrap.hidden = false;
        dom.loadingProgressBar.style.width = `${clamp(progressPct, 0, 100)}%`;
      } else {
        dom.loadingProgressWrap.hidden = true;
        dom.loadingProgressBar.style.width = '0%';
      }
    }
  }

  function setAccentColor(hex) {
    document.documentElement.style.setProperty('--accent', hex || '#c084fc');
  }

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ========== 切换活动渲染层与右侧控制面板 ==========
  function switchStageMode(mode) {
    state.mode = mode;
    dom.live2dCanvas.classList.toggle('active', mode === 'live2d');
    dom.spineCanvas.classList.toggle('active', mode === 'spine');
    dom.parallaxStage.classList.toggle('active', mode === 'parallax');

    dom.live2dControls.hidden = mode !== 'live2d';
    dom.spineControls.hidden = mode !== 'spine';
    dom.parallaxControls.hidden = mode !== 'parallax';

    if (mode !== 'spine' && state.spineEngine) {
      state.spineEngine.stop(true); // 切离 Spine 模式时主动释放 GPU 纹理显存
    }
    if (mode !== 'live2d' && state.currentModel && state.pixiApp) {
      state.pixiApp.stage.removeChild(state.currentModel);
      state.currentModel.destroy({ children: true, texture: true, baseTexture: true });
      state.currentModel = null;
      state.hitAreaOverlay = null;
    }
  }

  // ========== 初始化 PIXI 与 Spine 引擎 ==========
  function initEngines() {
    state.pixiApp = new PIXI.Application({
      view: dom.live2dCanvas,
      autoStart: true,
      resizeTo: window,
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      preserveDrawingBuffer: true,
    });

    if (SoundManager) SoundManager.volume = 0.8;
    state.spineEngine = new window.SpineStageEngine(dom.spineCanvas);

    window.addEventListener('resize', () => {
      if (state.mode === 'live2d') fitLive2DModel(false);
      else if (state.mode === 'spine' && state.spineEngine) state.spineEngine.resize();
    });
  }

  // ========== 三模式统一视角变换 ==========
  function fitLive2DModel(resetUserTransform = false) {
    const model = state.currentModel;
    if (!model || !state.pixiApp) return;

    const viewW = state.pixiApp.renderer.screen.width;
    const viewH = state.pixiApp.renderer.screen.height;
    const rawW = model.internalModel.originalWidth || model.width / (Math.abs(model.scale.x) || 1) || 1000;
    const rawH = model.internalModel.originalHeight || model.height / (Math.abs(model.scale.y) || 1) || 1000;

    const entryScale = (state.currentEntry && state.currentEntry.scale) || 1;
    state.baseScale = Math.min((viewH * 0.84) / rawH, (viewW * 0.72) / rawW) * entryScale;

    if (resetUserTransform) {
      state.zoomFactor = 1;
      state.offsetX = 0;
      const entryOffsetY = (state.currentEntry && state.currentEntry.offsetY) || 0;
      state.offsetY = viewH * entryOffsetY;
      syncScaleSlider();
    }
    applyCurrentTransform();
  }

  function applyCurrentTransform() {
    if (state.mode === 'live2d') {
      const model = state.currentModel;
      if (!model || !state.pixiApp) return;
      const viewW = state.pixiApp.renderer.screen.width;
      const viewH = state.pixiApp.renderer.screen.height;
      const finalScale = state.baseScale * state.zoomFactor;
      model.anchor.set(0.5, 0.5);
      model.scale.set(state.flipX ? -finalScale : finalScale, finalScale);
      model.position.set(viewW / 2 + state.offsetX, viewH / 2 + state.offsetY);
    } else if (state.mode === 'spine' && state.spineEngine) {
      state.spineEngine.zoomFactor = state.zoomFactor;
      state.spineEngine.offsetX = state.offsetX;
      state.spineEngine.offsetY = state.offsetY;
      state.spineEngine.flipX = state.flipX;
    } else if (state.mode === 'parallax') {
      const scaleX = state.flipX ? -state.zoomFactor : state.zoomFactor;
      dom.parallaxCard.style.transform =
        `translate3d(${state.offsetX}px, ${state.offsetY}px, 0) ` +
        `rotateX(${state.parallaxTiltX.toFixed(2)}deg) rotateY(${state.parallaxTiltY.toFixed(2)}deg) ` +
        `scale(${scaleX}, ${state.zoomFactor})`;
    }
  }

  function resetCurrentView() {
    if (state.mode === 'live2d') {
      fitLive2DModel(true);
    } else {
      state.zoomFactor = 1;
      state.offsetX = 0;
      state.offsetY = 0;
      state.parallaxTiltX = 0;
      state.parallaxTiltY = 0;
      syncScaleSlider();
      applyCurrentTransform();
    }
  }

  function syncScaleSlider() {
    const pct = Math.round(state.zoomFactor * 100);
    dom.scaleSlider.value = String(clamp(pct, 25, 300));
    dom.scaleVal.textContent = `${pct}%`;
  }

  // ========== HitArea 可视化调试框（Live2D） ==========
  function updateHitAreaOverlay() {
    const model = state.currentModel;
    if (!model) return;
    if (state.hitAreaOverlay) {
      model.removeChild(state.hitAreaOverlay);
      state.hitAreaOverlay.destroy({ children: true });
      state.hitAreaOverlay = null;
    }
    if (!state.showHitArea) return;

    const overlay = new PIXI.Container();
    const hitAreas = model.internalModel.settings.hitAreas || [];
    hitAreas.map((h) => h.Name || h.name).filter(Boolean).forEach((name) => {
      try {
        const bounds = model.internalModel.getDrawableBounds(model.internalModel.hitAreas[name].index);
        if (!bounds || bounds.width <= 0 || bounds.height <= 0) return;
        const g = new PIXI.Graphics();
        g.lineStyle(4, 0xf43f5e, 0.9);
        g.beginFill(0xf43f5e, 0.16);
        g.drawRect(bounds.x, bounds.y, bounds.width, bounds.height);
        g.endFill();
        const label = new PIXI.Text(name, {
          fontSize: 34,
          fill: '#ffffff',
          stroke: '#0f172a',
          strokeThickness: 6,
          fontWeight: 'bold',
        });
        label.position.set(bounds.x + 10, bounds.y + 8);
        overlay.addChild(g, label);
      } catch (_) {}
    });
    model.addChild(overlay);
    state.hitAreaOverlay = overlay;
  }

  // ========== 统一加载任意类型角色条目 ==========
  async function loadModelEntry(entry, options = {}) {
    if (!entry) return;
    const token = ++state.loadToken;
    const kind = entry.kind || 'live2d';
    if (dom.emptyStage) dom.emptyStage.hidden = true;
    setLoading(true, `正在唤醒 ${entry.name}...`);

    try {
      if (kind === 'spine') {
        switchStageMode('spine');
        const meta = entry.isLocal
          ? await state.spineEngine.loadFromFiles(entry, options.forceVersion || null)
          : await state.spineEngine.loadFromUrl(entry, options.forceVersion || null, (pct, msg) => {
              if (token === state.loadToken) setLoading(true, msg, pct);
            });
        if (token !== state.loadToken) return;

        state.currentEntry = entry;
        state.spineMeta = meta;
        state.spineAnimFilter = 'all';
        state.spineAnimQuery = '';
        if (dom.spineAnimSearch) dom.spineAnimSearch.value = '';
        state.zoomFactor = 1;
        state.offsetX = 0;
        state.offsetY = 0;
        syncScaleSlider();
        setAccentColor(entry.accent || '#fb923c');
        applyCurrentTransform();

        dom.activeModelBadge.textContent = entry.name;
        dom.modelCredit.textContent = entry.credit || `Spine ${meta.version} 本地离线渲染`;
        renderModelList();
        renderSpineControls(meta);
        setLoading(false);
        showSpeech(`已用 Spine ${meta.version} 引擎唤醒 ${entry.name}！可在右侧切换动作、皮肤与倍速~`);
        return;
      }

      if (kind === 'parallax') {
        switchStageMode('parallax');
        dom.parallaxImg.src = entry.imageUrl;
        await new Promise((resolve, reject) => {
          dom.parallaxImg.onload = resolve;
          dom.parallaxImg.onerror = () => reject(new Error('立绘图片加载失败'));
        });
        if (token !== state.loadToken) return;

        state.currentEntry = entry;
        state.zoomFactor = 1;
        state.offsetX = 0;
        state.offsetY = 0;
        state.parallaxTiltX = 0;
        state.parallaxTiltY = 0;
        syncScaleSlider();
        setAccentColor(entry.accent || '#38bdf8');
        dom.parallaxCard.classList.toggle('breathing', dom.parallaxBreatheToggle.checked);
        dom.parallaxCard.classList.toggle('glow', dom.parallaxGlowToggle.checked);
        applyCurrentTransform();

        dom.activeModelBadge.textContent = entry.name;
        dom.modelCredit.textContent = entry.credit || '2.5D 视差动态立绘模式';
        renderModelList();
        setLoading(false);
        showSpeech(`已开启 2.5D 视差立绘：${entry.name}，晃动鼠标感受景深效果吧~`);
        return;
      }

      // 默认：Live2D 模式
      switchStageMode('live2d');
      const source = entry.isLocal ? entry.files : entry.path;
      const model = await Live2DModel.from(source, { autoInteract: false });
      if (token !== state.loadToken) {
        model.destroy();
        return;
      }

      if (state.currentModel) {
        state.pixiApp.stage.removeChild(state.currentModel);
        state.currentModel.destroy({ children: true, texture: true, baseTexture: true });
        state.currentModel = null;
        state.hitAreaOverlay = null;
      }

      state.currentEntry = entry;
      state.currentModel = model;
      state.l2dMotionFilter = 'all';
      state.pixiApp.stage.addChild(model);

      setAccentColor(entry.accent || '#c084fc');
      fitLive2DModel(true);
      updateHitAreaOverlay();

      dom.activeModelBadge.textContent = entry.name;
      dom.modelCredit.textContent = entry.credit || (entry.isLocal ? '本地离线加载模型' : 'Live2D Room');
      renderModelList();
      renderExpressions(model);
      renderMotions(model);

      model.on('hit', (hitAreas) => {
        if (state.tapInteract) handleModelHit(hitAreas);
      });

      setLoading(false);
      const greetings = entry.greetings || [];
      showSpeech(
        greetings.length > 0
          ? greetings[Math.floor(Math.random() * greetings.length)]
          : `已加载 ${entry.name}，点击角色互动或试试右侧动作吧~`
      );
    } catch (err) {
      if (token !== state.loadToken) return;
      console.error('加载角色失败:', err);
      setLoading(false);
      showToast(`加载 ${entry.name} 失败：${err.message || '请检查模型文件是否完整'}`, 4500);
    }
  }

  // ========== 渲染 Spine 专属控制台 ==========
  function renderSpineControls(meta) {
    dom.spineVerBadge.textContent = `Spine ${meta.version}`;
    dom.spineVerSwitchBtn.textContent = meta.version === '4.1' ? '切 4.2' : '切 4.1';
    dom.spinePmaToggle.checked = Boolean(meta.pma);
    dom.spinePlayBtn.textContent = state.spineEngine.playing ? '⏸ 暂停' : '▶ 播放';
    dom.spinePlayBtn.classList.toggle('active', state.spineEngine.playing);
    dom.spineLoopBtn.classList.toggle('active', state.spineEngine.loop);
    dom.spineSpeedSlider.value = String(state.spineEngine.timeScale);
    dom.spineSpeedVal.textContent = `${state.spineEngine.timeScale.toFixed(2).replace(/\.00$/, '.0')}×`;

    // 皮肤列表
    dom.spineSkinGrid.innerHTML = '';
    if (!meta.skins.length) {
      dom.spineSkinGrid.innerHTML = '<div class="empty-note">无额外皮肤分组</div>';
    } else {
      meta.skins.forEach((skinName) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chip-btn' + (skinName === meta.activeSkin ? ' active' : '');
        btn.textContent = skinName;
        btn.addEventListener('click', () => {
          state.spineEngine.setSkin(skinName);
          dom.spineSkinGrid.querySelectorAll('.chip-btn').forEach((b) => b.classList.toggle('active', b === btn));
        });
        dom.spineSkinGrid.appendChild(btn);
      });
    }

    // 动画分组筛选与动画列表（当动画数超过 12 个时自动生成快捷分组胶囊）
    const classifyAnim = (name) => {
      const lower = name.toLowerCase();
      if (/^idle/.test(lower)) return 'idle';
      if (/^mix1/.test(lower)) return 'mix1';
      if (/^mix2/.test(lower)) return 'mix2';
      if (/^mix3/.test(lower)) return 'mix3';
      if (/^mix/.test(lower)) return 'mix';
      if (/^motion/.test(lower)) return 'motion';
      return 'other';
    };

    const renderAnimChips = () => {
      dom.spineAnimGrid.innerHTML = '';
      if (!meta.animations.length) {
        dom.spineAnimCount.textContent = '0 个';
        dom.spineAnimGrid.innerHTML = '<div class="empty-note">该骨架未包含动画轨道</div>';
        return;
      }

      const q = (state.spineAnimQuery || '').trim().toLowerCase();
      const filtered = meta.animations.filter((a) => {
        if (state.spineAnimFilter !== 'all' && classifyAnim(a.name) !== state.spineAnimFilter) return false;
        if (q && !a.name.toLowerCase().includes(q)) return false;
        return true;
      });

      dom.spineAnimCount.textContent =
        state.spineAnimFilter === 'all' && !q
          ? `${meta.animations.length} 个`
          : `${filtered.length} / ${meta.animations.length} 个`;

      if (!filtered.length) {
        dom.spineAnimGrid.innerHTML = '<div class="empty-note">当前筛选条件下没有匹配的动画</div>';
        return;
      }

      filtered.forEach((anim) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chip-btn' + (anim.name === meta.activeAnimation ? ' active' : '');
        const dur = anim.duration > 0 ? ` (${anim.duration.toFixed(1)}s)` : '';
        btn.textContent = `${anim.name}${dur}`;
        btn.title = anim.name;
        btn.addEventListener('click', () => {
          state.spineEngine.setAnimation(anim.name, state.spineEngine.loop);
          state.spineMeta.activeAnimation = anim.name;
          dom.spineAnimGrid.querySelectorAll('.chip-btn').forEach((b) => b.classList.toggle('active', b === btn));
        });
        dom.spineAnimGrid.appendChild(btn);
      });
    };

    if (dom.spineAnimFilters) {
      dom.spineAnimFilters.innerHTML = '';
      if (meta.animations.length > 12) {
        const groupCounts = {};
        meta.animations.forEach((a) => {
          const g = classifyAnim(a.name);
          groupCounts[g] = (groupCounts[g] || 0) + 1;
        });
        const labelMap = {
          all: '全部',
          idle: '待机 Idle',
          mix1: '互动 Mix1',
          mix2: '互动 Mix2',
          mix3: '互动 Mix3',
          mix: '互动 Mix',
          motion: '演出 Motion',
          other: '其他',
        };
        const order = ['all', 'idle', 'mix1', 'mix2', 'mix3', 'mix', 'motion', 'other'];
        const activeGroups = order.filter((k) => k === 'all' || groupCounts[k] > 0);

        if (activeGroups.length > 2) {
          dom.spineAnimFilters.hidden = false;
          activeGroups.forEach((key) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'chip-btn' + (state.spineAnimFilter === key ? ' active' : '');
            const countText = key === 'all' ? meta.animations.length : groupCounts[key];
            btn.textContent = `${labelMap[key]} (${countText})`;
            btn.addEventListener('click', () => {
              state.spineAnimFilter = key;
              dom.spineAnimFilters.querySelectorAll('.chip-btn').forEach((b) => b.classList.toggle('active', b === btn));
              renderAnimChips();
            });
            dom.spineAnimFilters.appendChild(btn);
          });
        } else {
          dom.spineAnimFilters.hidden = true;
        }
      } else {
        dom.spineAnimFilters.hidden = true;
      }
    }

    renderAnimChips();
  }

  // ========== Live2D 点击互动、表情与动作 ==========
  function handleModelHit(hitAreas) {
    const model = state.currentModel;
    if (!model) return;
    const defs = model.internalModel.motionManager.definitions || {};
    const groupNames = Object.keys(defs);
    const lowerAreas = (hitAreas || []).map((h) => h.toLowerCase());

    let chosenGroup = null;
    if (lowerAreas.some((a) => a.includes('head'))) {
      const headGroup = groupNames.find((g) => /head|flick|taphead/i.test(g));
      if (headGroup) chosenGroup = headGroup;
      else if (triggerRandomExpression()) {
        showToast('触发头部互动：切换表情');
        return;
      }
    }
    if (!chosenGroup) {
      chosenGroup =
        groupNames.find((g) => /tap|body|flick|special/i.test(g)) ||
        groupNames.find((g) => g.toLowerCase() !== 'idle') ||
        groupNames[0];
    }
    if (chosenGroup) model.motion(chosenGroup);

    const greetings = (state.currentEntry && state.currentEntry.greetings) || [];
    if (greetings.length > 0) {
      showSpeech(greetings[Math.floor(Math.random() * greetings.length)], 3000);
    }
  }

  function getExpressionList(model) {
    if (!model) return [];
    const manager = model.internalModel.motionManager.expressionManager;
    return ((manager && manager.definitions) || []).map((d, i) => ({
      name: d.Name || d.name || `表情 ${i + 1}`,
      index: i,
    }));
  }

  function applyExpression(name) {
    if (!state.currentModel) return;
    state.currentModel.expression(name);
    dom.expressionGrid.querySelectorAll('.chip-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.exp === name);
    });
  }

  function triggerRandomExpression() {
    const expDefs = getExpressionList(state.currentModel);
    if (!expDefs.length) return false;
    applyExpression(expDefs[Math.floor(Math.random() * expDefs.length)].name);
    return true;
  }

  function triggerRandomAction() {
    if (state.mode === 'spine' && state.spineMeta && state.spineMeta.animations.length > 0) {
      const pick = state.spineMeta.animations[Math.floor(Math.random() * state.spineMeta.animations.length)];
      state.spineEngine.setAnimation(pick.name, state.spineEngine.loop);
      state.spineMeta.activeAnimation = pick.name;
      renderSpineControls(state.spineMeta);
      showToast(`切换 Spine 动画：${pick.name}`);
      return;
    }

    if (state.mode === 'parallax') {
      const modes = ['stars', 'sakura', 'snow'];
      const pick = modes[Math.floor(Math.random() * modes.length)];
      if (state.hallDock) state.hallDock.particles.setMode(pick);
      dom.particlePresets.querySelectorAll('.chip-btn').forEach((b) => b.classList.toggle('active', b.dataset.particle === pick));
      showToast('已随机切换氛围粒子特效');
      return;
    }

    const model = state.currentModel;
    if (!model) return;
    const defs = model.internalModel.motionManager.definitions || {};
    const allMotions = [];
    Object.entries(defs).forEach(([group, list]) => {
      (list || []).forEach((_, idx) => allMotions.push({ group, idx }));
    });
    if (allMotions.length > 0) {
      const pick = allMotions[Math.floor(Math.random() * allMotions.length)];
      model.motion(pick.group, pick.idx, 3);
    }
    triggerRandomExpression();
    showToast('已随机触发动作与表情');
  }

  function renderExpressions(model) {
    dom.expressionGrid.innerHTML = '';
    const list = getExpressionList(model);
    if (!list.length) {
      dom.expressionGrid.innerHTML = '<div class="empty-note">该模型未附带独立表情文件</div>';
      return;
    }
    list.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip-btn';
      btn.dataset.exp = item.name;
      btn.textContent = item.name;
      btn.addEventListener('click', () => applyExpression(item.name));
      dom.expressionGrid.appendChild(btn);
    });
  }

  function renderMotions(model) {
    dom.motionGroups.innerHTML = '';
    const defs = (model && model.internalModel.motionManager.definitions) || {};
    const groups = Object.entries(defs).filter(([, list]) => Array.isArray(list) && list.length > 0);

    // 展平所有动作以便针对大动作量模型（如碧蓝航线 110+ 动作）做智能分组筛选
    const allItems = [];
    groups.forEach(([groupName, list]) => {
      list.forEach((item, idx) => {
        const rawFile = item.File || item.file || `${groupName}_${idx + 1}`;
        const cleanName = rawFile.split('/').pop().replace(/\.motion3?\.json$/i, '').replace(/\.mtn$/i, '');
        const hasSound = Boolean(item.Sound || item.sound);
        allItems.push({ groupName, idx, rawFile, cleanName, hasSound });
      });
    });

    if (!allItems.length) {
      dom.motionCount.textContent = '0 个';
      if (dom.l2dMotionFilters) dom.l2dMotionFilters.hidden = true;
      dom.motionGroups.innerHTML = '<div class="empty-note">该模型未配置动作列表</div>';
      return;
    }

    const classifyL2dMotion = (name) => {
      const low = name.toLowerCase();
      if (/^idle/.test(low)) return 'idle';
      if (/drag/.test(low)) return 'drag';
      if (/touch/.test(low)) return 'touch';
      if (/^(main|home|login|mail|mission|complete)/.test(low)) return 'main';
      if (/wedding|effect|special|change/.test(low)) return 'special';
      return 'other';
    };

    const drawMotionList = () => {
      dom.motionGroups.innerHTML = '';
      const visible =
        state.l2dMotionFilter === 'all'
          ? allItems
          : allItems.filter((it) => classifyL2dMotion(it.cleanName) === state.l2dMotionFilter);

      dom.motionCount.textContent =
        state.l2dMotionFilter === 'all'
          ? `${allItems.length} 个`
          : `${visible.length} / ${allItems.length} 个`;

      const byGroup = new Map();
      visible.forEach((it) => {
        if (!byGroup.has(it.groupName)) byGroup.set(it.groupName, []);
        byGroup.get(it.groupName).push(it);
      });

      byGroup.forEach((items, groupName) => {
        const wrap = document.createElement('div');
        const label = document.createElement('div');
        label.className = 'motion-group-label';
        label.textContent = `${groupName || '默认分组'} (${items.length})`;
        const grid = document.createElement('div');
        grid.className = 'chip-grid';

        items.forEach((it) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'chip-btn';
          btn.title = it.rawFile;
          btn.textContent = it.hasSound ? `🔊 ${it.cleanName}` : it.cleanName;
          btn.addEventListener('click', () => {
            model.motion(it.groupName, it.idx, 3);
            dom.motionGroups.querySelectorAll('.chip-btn').forEach((b) => b.classList.toggle('active', b === btn));
          });
          grid.appendChild(btn);
        });

        wrap.appendChild(label);
        wrap.appendChild(grid);
        dom.motionGroups.appendChild(wrap);
      });
    };

    if (dom.l2dMotionFilters) {
      dom.l2dMotionFilters.innerHTML = '';
      if (allItems.length > 15) {
        const counts = {};
        allItems.forEach((it) => {
          const k = classifyL2dMotion(it.cleanName);
          counts[k] = (counts[k] || 0) + 1;
        });
        const labels = {
          all: '全部',
          idle: '待机 Idle',
          touch: '点触 Touch',
          drag: '拖拽 Drag',
          main: '主页/语音',
          special: '特效/誓约',
          other: '其他',
        };
        const keys = ['all', 'idle', 'touch', 'drag', 'main', 'special', 'other'].filter(
          (k) => k === 'all' || counts[k] > 0
        );
        if (keys.length > 2) {
          dom.l2dMotionFilters.hidden = false;
          keys.forEach((key) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'chip-btn' + (state.l2dMotionFilter === key ? ' active' : '');
            b.textContent = `${labels[key]} (${key === 'all' ? allItems.length : counts[key]})`;
            b.addEventListener('click', () => {
              state.l2dMotionFilter = key;
              dom.l2dMotionFilters.querySelectorAll('.chip-btn').forEach((x) => x.classList.toggle('active', x === b));
              drawMotionList();
            });
            dom.l2dMotionFilters.appendChild(b);
          });
        } else {
          dom.l2dMotionFilters.hidden = true;
        }
      } else {
        dom.l2dMotionFilters.hidden = true;
      }
    }

    drawMotionList();
  }

  // ========== 渲染左侧角色列表（支持游戏分类 + 收藏夹 + 关键词搜索） ==========
  function getFilteredModels() {
    const q = (state.modelSearchQuery || '').trim().toLowerCase();
    return state.models.filter((m) => {
      if (state.modelCategoryFilter === '__fav__') {
        if (!state.favorites.has(m.id)) return false;
      } else if (state.modelCategoryFilter !== 'all') {
        const cat = m.category || (m.isLocal ? '本地导入' : '默认');
        if (cat !== state.modelCategoryFilter) return false;
      }
      if (q) {
        const hay = `${m.name || ''} ${m.subtitle || ''} ${m.id || ''} ${m.category || ''} ${(m.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function stepModel(delta) {
    const list = getFilteredModels();
    if (!list.length) return;
    const idx = state.currentEntry ? list.findIndex((m) => m.id === state.currentEntry.id) : -1;
    const nextIdx = idx < 0 ? 0 : (idx + delta + list.length) % list.length;
    loadModelEntry(list[nextIdx]);
  }

  function renderModelList() {
    dom.modelCount.textContent = String(state.models.length);

    // 构建精致分类导航胶囊（全部 / ⭐ 收藏 / 各游戏分类）
    if (dom.modelCategoryBar) {
      const catCounts = new Map();
      state.models.forEach((m) => {
        const cat = m.category || (m.isLocal ? '本地导入' : '默认');
        catCounts.set(cat, (catCounts.get(cat) || 0) + 1);
      });

      const favCount = state.models.filter((m) => state.favorites.has(m.id)).length;
      if (catCounts.size > 1 || favCount > 0) {
        dom.modelCategoryBar.hidden = false;
        dom.modelCategoryBar.innerHTML = '';

        const catIcon = (cat) => {
          if (cat.includes('BD2')) return '🗡️ ';
          if (cat.includes('碧蓝')) return '⚓ ';
          if (cat.includes('本地')) return '📁 ';
          return '';
        };

        const items = [
          ['all', `全部 (${state.models.length})`],
          ['__fav__', `⭐ 收藏 (${favCount})`],
        ];
        catCounts.forEach((cnt, cat) => items.push([cat, `${catIcon(cat)}${cat.replace(' 有缘之客', '')} (${cnt})`]));

        if (
          state.modelCategoryFilter !== 'all' &&
          state.modelCategoryFilter !== '__fav__' &&
          !catCounts.has(state.modelCategoryFilter)
        ) {
          state.modelCategoryFilter = 'all';
        }

        items.forEach(([key, label]) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'chip-btn' + (state.modelCategoryFilter === key ? ' active' : '');
          b.textContent = label;
          b.addEventListener('click', () => {
            state.modelCategoryFilter = key;
            savePrefs({ category: key });
            renderModelList();
          });
          dom.modelCategoryBar.appendChild(b);
        });
      } else {
        dom.modelCategoryBar.hidden = true;
        state.modelCategoryFilter = 'all';
      }
    }

    dom.modelList.innerHTML = '';

    if (!state.models.length) {
      dom.modelList.innerHTML = '<div class="empty-note">展柜已清空，等待你的专属角色~ 可直接拖入本地 Spine / Live2D 文件夹、ZIP 或高清立绘</div>';
      return;
    }

    const visibleModels = getFilteredModels();
    if (!visibleModels.length) {
      dom.modelList.innerHTML =
        state.modelCategoryFilter === '__fav__'
          ? '<div class="empty-note">还没有收藏角色，点任意角色卡片右上角的 ☆ 即可加入最爱~</div>'
          : '<div class="empty-note">没有找到匹配的角色，换个关键词试试~</div>';
      return;
    }

    visibleModels.forEach((entry) => {
      const card = document.createElement('div');
      card.setAttribute('role', 'option');
      card.tabIndex = 0;
      card.className = 'model-card' + (state.currentEntry && state.currentEntry.id === entry.id ? ' active' : '');
      card.style.setProperty('--card-accent', entry.accent || '#c084fc');

      const verCls =
        entry.kind === 'spine' ? 'spine' : entry.kind === 'parallax' ? 'parallax' : entry.isLocal ? 'local' : '';
      const isFav = state.favorites.has(entry.id);
      const tagsHtml = (entry.tags || []).slice(0, 2).map((t) => `<span class="model-tag">${escapeHtml(t)}</span>`).join('');

      card.innerHTML = `
        <div class="model-card-top">
          <span class="model-card-name">${escapeHtml(entry.name)}</span>
          <span class="model-card-right">
            <span class="model-ver ${verCls}">${escapeHtml(entry.version || 'Live2D')}</span>
            <button type="button" class="fav-star-btn ${isFav ? 'is-fav' : ''}" title="${isFav ? '取消收藏' : '加入收藏'}" aria-label="收藏">${isFav ? '★' : '☆'}</button>
          </span>
        </div>
        <div class="model-card-sub">${escapeHtml(entry.subtitle || '')}</div>
        ${tagsHtml ? `<div class="model-tags">${tagsHtml}</div>` : ''}
      `;

      const favBtn = card.querySelector('.fav-star-btn');
      favBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state.favorites.has(entry.id)) {
          state.favorites.delete(entry.id);
          showToast(`已取消收藏：${entry.name}`);
        } else {
          state.favorites.add(entry.id);
          showToast(`已加入 ⭐ 收藏：${entry.name}`);
        }
        saveFavorites();
        renderModelList();
      });

      const activate = () => {
        if (isMobileViewport()) closeAllMobileDrawers();
        if (state.currentEntry && state.currentEntry.id === entry.id) return;
        loadModelEntry(entry);
      };
      card.addEventListener('click', activate);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activate();
        }
      });
      dom.modelList.appendChild(card);
    });
  }

  // ========== 三合一本地导入（Live2D + Spine 4.1/4.2 + 高清视差立绘） ==========
  function attachRelativePath(file, relPath) {
    const clean = relPath.replace(/^\/+/, '').replace(/\\/g, '/');
    try {
      Object.defineProperty(file, 'webkitRelativePath', { value: clean, configurable: true });
    } catch (_) {}
    return file;
  }

  async function readEntryRecursively(entry, prefix = '') {
    if (entry.isFile) {
      return new Promise((resolve) => {
        entry.file(
          (file) => resolve([attachRelativePath(file, prefix ? `${prefix}/${file.name}` : file.name)]),
          () => resolve([])
        );
      });
    }
    if (entry.isDirectory) {
      const reader = entry.createReader();
      const children = [];
      await new Promise((resolve) => {
        const readBatch = () => {
          reader.readEntries((entries) => {
            if (!entries.length) { resolve(); return; }
            children.push(...entries);
            readBatch();
          }, () => resolve());
        };
        readBatch();
      });
      const nextPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
      const nested = await Promise.all(children.map((c) => readEntryRecursively(c, nextPrefix)));
      return nested.flat();
    }
    return [];
  }

  async function extractZipToFiles(zipFile) {
    const zip = await JSZip.loadAsync(zipFile);
    const files = [];
    const tasks = [];
    zip.forEach((relativePath, zipEntry) => {
      if (zipEntry.dir) return;
      if (relativePath.startsWith('__MACOSX/') || relativePath.split('/').pop().startsWith('._')) return;
      tasks.push(
        zipEntry.async('blob').then((blob) => {
          const filename = relativePath.split('/').pop();
          const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
          files.push(attachRelativePath(file, relativePath));
        })
      );
    });
    await Promise.all(tasks);
    return files;
  }

  function importParallaxImages(imageFiles) {
    const imported = [];
    imageFiles.forEach((file, idx) => {
      const url = URL.createObjectURL(file);
      const name = file.name.replace(/\.[^.]+$/, '');
      const entry = {
        id: `parallax-${Date.now()}-${idx}`,
        kind: 'parallax',
        name,
        subtitle: '2.5D 视差动态立绘 · 本地离线',
        version: '2.5D 立绘',
        isLocal: true,
        imageUrl: url,
        accent: '#38bdf8',
        tags: ['2.5D 视差', '呼吸动效'],
        credit: `本地立绘：${file.name}`,
      };
      state.models.unshift(entry);
      imported.push(entry);
    });
    renderModelList();
    if (imported.length) loadModelEntry(imported[0]);
  }

  /**
   * 从文件集合中识别所有 Spine 资产（兼容 .skel / .skel.bytes / .json + .atlas / .atlas.txt）
   */
  function detectSpinePairs(fileList) {
    const atlasFiles = fileList.filter((f) => /\.atlas(?:\.txt)?$/i.test(f.name));
    if (!atlasFiles.length) return [];

    const skelCandidates = fileList.filter(
      (f) =>
        /\.skel(?:\.bytes)?$/i.test(f.name) ||
        (/\.json$/i.test(f.name) && !/(?:model3?|physics3?|pose3?|cdi3?|exp3?|motion3?)\.json$/i.test(f.name))
    );

    const pairs = [];
    const usedSkels = new Set();

    skelCandidates.forEach((skel) => {
      const skelDir = (skel.webkitRelativePath || '').split('/').slice(0, -1).join('/').toLowerCase();
      const skelBase = skel.name.replace(/\.(?:skel(?:\.bytes)?|json)$/i, '').toLowerCase();

      // 同目录同名优先 -> 同目录任意 atlas -> 全局同名 -> 全局首个 atlas
      const matchedAtlas =
        atlasFiles.find((a) => {
          const aDir = (a.webkitRelativePath || '').split('/').slice(0, -1).join('/').toLowerCase();
          const aBase = a.name.replace(/\.atlas(?:\.txt)?$/i, '').toLowerCase();
          return aDir === skelDir && aBase === skelBase;
        }) ||
        atlasFiles.find((a) => (a.webkitRelativePath || '').split('/').slice(0, -1).join('/').toLowerCase() === skelDir) ||
        atlasFiles.find((a) => a.name.replace(/\.atlas(?:\.txt)?$/i, '').toLowerCase() === skelBase) ||
        atlasFiles[0];

      if (matchedAtlas && !usedSkels.has(skel)) {
        usedSkels.add(skel);
        pairs.push({ skelFile: skel, atlasFile: matchedAtlas, name: skel.name.replace(/\.(?:skel(?:\.bytes)?|json)$/i, '') });
      }
    });

    return pairs;
  }

  async function importLocalFiles(rawFiles, sourceLabel = '本地导入') {
    if (!rawFiles || !rawFiles.length) return;
    setLoading(true, '正在智能识别导入文件...');

    try {
      let fileList = Array.from(rawFiles);

      // 1) 若全部都是图片文件（无模型/ZIP），直接作为 2.5D 视差立绘导入
      if (fileList.every((f) => /\.(?:png|jpe?g|webp|gif|avif)$/i.test(f.name))) {
        setLoading(false);
        importParallaxImages(fileList);
        showToast(`已导入 ${fileList.length} 张 2.5D 视差立绘！`);
        return;
      }

      // 2) 若全部都是音频文件，直接送入底部 BGM 播放器
      if (fileList.every((f) => /\.(?:mp3|wav|flac|ogg|m4a)$/i.test(f.name)) && state.hallDock) {
        setLoading(false);
        state.hallDock.bgm.addLocalTracks(fileList);
        return;
      }

      // 3) 若为单个 ZIP 压缩包，浏览器端内存解压
      if (fileList.length === 1 && /\.zip$/i.test(fileList[0].name)) {
        sourceLabel = fileList[0].name.replace(/\.zip$/i, '');
        fileList = await extractZipToFiles(fileList[0]);
      } else {
        fileList = fileList.map((f) => (f.webkitRelativePath ? f : attachRelativePath(f, f.name)));
      }

      const importedEntries = [];
      const l2dPalette = ['#34d399', '#38bdf8', '#f472b6', '#a78bfa'];

      // 4) 识别 Live2D 入口（Cubism 2 / 3 / 4）
      const modelConfigs = fileList.filter((f) => /(?:^|\/|\.)model3?\.json$/i.test(f.name));
      modelConfigs.forEach((cfgFile, idx) => {
        const isCubism4 = /\.model3\.json$/i.test(cfgFile.name);
        const relPath = cfgFile.webkitRelativePath || cfgFile.name;
        const dirParts = relPath.split('/');
        const cleanName = cfgFile.name
          .replace(/\.model3?\.json$/i, '')
          .replace(/^model$/i, dirParts[dirParts.length - 2] || sourceLabel);

        const scopedFiles = [
          cfgFile,
          ...fileList.filter((f) => f !== cfgFile && !/(?:^|\/|\.)model3?\.json$/i.test(f.name)),
        ];

        const entry = {
          id: `local-l2d-${Date.now()}-${idx}`,
          kind: 'live2d',
          name: cleanName || `Live2D 角色 ${idx + 1}`,
          subtitle: `本地 Live2D · ${sourceLabel}`,
          version: isCubism4 ? '本地 C4' : '本地 C2',
          isLocal: true,
          files: scopedFiles,
          accent: l2dPalette[idx % l2dPalette.length],
          scale: 1,
          offsetY: 0.03,
          tags: ['本地离线', isCubism4 ? 'Cubism 3/4' : 'Cubism 2'],
          credit: `本地导入：${relPath}`,
        };
        state.models.unshift(entry);
        importedEntries.push(entry);
      });

      // 5) 识别 Spine 4.1 / 4.2 入口
      const spinePairs = detectSpinePairs(fileList);
      spinePairs.forEach((pair, idx) => {
        const entry = {
          id: `local-spine-${Date.now()}-${idx}`,
          kind: 'spine',
          name: pair.name || `${sourceLabel} #${idx + 1}`,
          subtitle: `本地 Spine · ${sourceLabel}`,
          version: 'Spine',
          isLocal: true,
          skelFile: pair.skelFile,
          atlasFile: pair.atlasFile,
          files: fileList,
          accent: '#fb923c',
          tags: ['Spine 4.1/4.2', '本地离线'],
          credit: `本地 Spine：${pair.skelFile.webkitRelativePath || pair.skelFile.name}`,
        };
        state.models.unshift(entry);
        importedEntries.push(entry);
      });

      if (!importedEntries.length) {
        setLoading(false);
        showToast('未识别到 Live2D（.model3.json）、Spine（.skel + .atlas）或立绘图片，请检查文件内容', 4500);
        return;
      }

      renderModelList();
      await loadModelEntry(importedEntries[0]);
      showToast(`成功导入 ${importedEntries.length} 个本地资产！`);
    } catch (err) {
      console.error('本地导入失败:', err);
      setLoading(false);
      showToast(`导入失败：${err.message || '文件解析出错'}`, 4200);
    }
  }

  // ========== 通用三模式截图导出 ==========
  function downloadDataUrl(dataUrl, filename) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function getActiveStageSource() {
    if (state.mode === 'live2d') {
      const hadHitArea = state.showHitArea;
      if (hadHitArea && state.hitAreaOverlay) state.hitAreaOverlay.visible = false;
      state.pixiApp.renderer.render(state.pixiApp.stage);
      if (hadHitArea && state.hitAreaOverlay) state.hitAreaOverlay.visible = true;
      return dom.live2dCanvas;
    }
    if (state.mode === 'spine') {
      state.spineEngine.renderFrame(0);
      return dom.spineCanvas;
    }
    return dom.parallaxImg;
  }

  function exportTransparentPng() {
    if (!state.currentEntry) return;
    const safeName = (state.currentEntry.id || 'character').replace(/[^\w-]+/g, '_');

    if (state.mode === 'parallax') {
      const img = dom.parallaxImg;
      const c = document.createElement('canvas');
      c.width = img.naturalWidth || 1000;
      c.height = img.naturalHeight || 1000;
      c.getContext('2d').drawImage(img, 0, 0);
      downloadDataUrl(c.toDataURL('image/png'), `${safeName}_transparent_${Date.now()}.png`);
      showToast('已导出原图 PNG！');
      return;
    }

    const srcCanvas = getActiveStageSource();
    downloadDataUrl(srcCanvas.toDataURL('image/png'), `${safeName}_transparent_${Date.now()}.png`);
    showToast('已导出透明底高清 PNG 抠图！');
  }

  function exportStageSnapshot() {
    if (!state.currentEntry) return;
    const src = getActiveStageSource();
    const out = document.createElement('canvas');
    out.width = Math.max(window.innerWidth * Math.min(window.devicePixelRatio || 1, 2), 1280);
    out.height = Math.max(window.innerHeight * Math.min(window.devicePixelRatio || 1, 2), 720);
    if (src instanceof HTMLCanvasElement && src.width > 0) {
      out.width = src.width;
      out.height = src.height;
    }
    const ctx = out.getContext('2d');

    const finishDraw = () => {
      if (state.mode === 'parallax') {
        const img = dom.parallaxImg;
        const ratio = Math.min((out.width * 0.78) / img.naturalWidth, (out.height * 0.8) / img.naturalHeight);
        const w = img.naturalWidth * ratio;
        const h = img.naturalHeight * ratio;
        ctx.drawImage(img, (out.width - w) / 2, (out.height - h) / 2, w, h);
      } else {
        ctx.drawImage(src, 0, 0, out.width, out.height);
      }
      const safeName = (state.currentEntry.id || 'stage').replace(/[^\w-]+/g, '_');
      downloadDataUrl(out.toDataURL('image/png'), `${safeName}_stage_${Date.now()}.png`);
      showToast('已保存当前舞台截图！');
    };

    if (state.customBgUrl) {
      const bgImg = new Image();
      bgImg.onload = () => {
        const ratio = Math.max(out.width / bgImg.width, out.height / bgImg.height);
        const w = bgImg.width * ratio;
        const h = bgImg.height * ratio;
        ctx.drawImage(bgImg, (out.width - w) / 2, (out.height - h) / 2, w, h);
        finishDraw();
      };
      bgImg.onerror = finishDraw;
      bgImg.src = state.customBgUrl;
    } else {
      const bgGradMap = {
        'bg-aurora': ['#13182b', '#0b0e18'],
        'bg-sakura': ['#372038', '#1e1628'],
        'bg-cyber': ['#120d26', '#080a14'],
        'bg-studio': ['#2d3240', '#13151d'],
        'bg-grid': ['#141827', '#10131e'],
        'bg-chroma': ['#00b140', '#00b140'],
        'bg-checker': ['#232736', '#232736'],
      };
      const [c1, c2] = bgGradMap[state.currentBgClass] || ['#13182b', '#0b0e18'];
      const grad = ctx.createLinearGradient(0, 0, out.width, out.height);
      grad.addColorStop(0, c1);
      grad.addColorStop(1, c2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, out.width, out.height);
      finishDraw();
    }
  }

  // ========== 绑定所有交互事件（含手机单指拖拽与双指捏合缩放） ==========
  function bindEvents() {
    window.addEventListener('pointermove', (e) => {
      if (state.pointers.has(e.pointerId)) {
        state.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      // 双指捏合缩放 + 双指平移
      if (state.pinching && state.pointers.size >= 2) {
        const pts = Array.from(state.pointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const midX = (pts[0].x + pts[1].x) / 2;
        const midY = (pts[0].y + pts[1].y) / 2;
        if (state.pinchStartDist > 10) {
          state.zoomFactor = clamp(state.pinchStartZoom * (dist / state.pinchStartDist), 0.25, 3.5);
          state.offsetX = state.startOffsetX + (midX - state.pinchStartMidX);
          state.offsetY = state.startOffsetY + (midY - state.pinchStartMidY);
          applyCurrentTransform();
          syncScaleSlider();
        }
        return;
      }

      // 单指 / 鼠标左键拖拽位移
      if (state.dragging && state.pointers.size <= 1) {
        const dx = e.clientX - state.dragStartX;
        const dy = e.clientY - state.dragStartY;
        if (Math.hypot(dx, dy) > 4) state.dragMoved = true;
        state.offsetX = state.startOffsetX + dx;
        state.offsetY = state.startOffsetY + dy;
        applyCurrentTransform();
        return;
      }

      // 非触屏悬停追踪
      if (!state.trackMouse || e.pointerType === 'touch') return;
      if (state.mode === 'live2d' && state.currentModel) {
        state.currentModel.focus(e.clientX, e.clientY);
      } else if (state.mode === 'parallax') {
        const nx = (e.clientX / window.innerWidth - 0.5) * 2;
        const ny = (e.clientY / window.innerHeight - 0.5) * 2;
        state.parallaxTiltY = nx * state.parallaxDepth;
        state.parallaxTiltX = -ny * state.parallaxDepth;
        applyCurrentTransform();
      }
    });

    dom.stage.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      state.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (state.pointers.size === 1) {
        state.dragging = true;
        state.pinching = false;
        state.dragMoved = false;
        state.dragStartX = e.clientX;
        state.dragStartY = e.clientY;
        state.startOffsetX = state.offsetX;
        state.startOffsetY = state.offsetY;
        dom.stage.classList.add('dragging');
      } else if (state.pointers.size === 2) {
        const pts = Array.from(state.pointers.values());
        state.pinching = true;
        state.dragMoved = true;
        state.pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        state.pinchStartZoom = state.zoomFactor;
        state.pinchStartMidX = (pts[0].x + pts[1].x) / 2;
        state.pinchStartMidY = (pts[0].y + pts[1].y) / 2;
        state.startOffsetX = state.offsetX;
        state.startOffsetY = state.offsetY;
      }
    });

    const handlePointerEnd = (e) => {
      const wasTracked = state.pointers.delete(e.pointerId);
      if (!wasTracked && !state.dragging) return;

      // 从双指松开一只手回到单指时，重新锚定剩余手指，防止画面跳动
      if (state.pointers.size === 1) {
        const remaining = Array.from(state.pointers.values())[0];
        state.pinching = false;
        state.dragging = true;
        state.dragStartX = remaining.x;
        state.dragStartY = remaining.y;
        state.startOffsetX = state.offsetX;
        state.startOffsetY = state.offsetY;
        return;
      }

      if (state.pointers.size === 0) {
        const wasClick = !state.dragMoved && !state.pinching;
        state.dragging = false;
        state.pinching = false;
        dom.stage.classList.remove('dragging');
        if (wasClick && state.tapInteract && state.mode === 'live2d' && state.currentModel && e.target === dom.live2dCanvas) {
          state.currentModel.tap(e.clientX, e.clientY);
        }
      }
    };

    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);

    dom.stage.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.08 : 0.92;
        state.zoomFactor = clamp(state.zoomFactor * factor, 0.25, 3.5);
        applyCurrentTransform();
        syncScaleSlider();
      },
      { passive: false }
    );

    dom.stage.addEventListener('dblclick', () => {
      resetCurrentView();
      showToast('已复位视角');
    });

    // 顶部栏与沉浸模式（移动端互斥抽屉）
    dom.toggleLeftBtn.addEventListener('click', () => {
      const willOpen = dom.leftPanel.classList.contains('collapsed');
      dom.leftPanel.classList.toggle('collapsed');
      if (isMobileViewport() && willOpen) {
        dom.rightPanel.classList.add('collapsed');
      }
      syncDrawerBackdrop();
    });

    dom.toggleRightBtn.addEventListener('click', () => {
      const willOpen = dom.rightPanel.classList.contains('collapsed');
      dom.rightPanel.classList.toggle('collapsed');
      if (isMobileViewport() && willOpen) {
        dom.leftPanel.classList.add('collapsed');
      }
      syncDrawerBackdrop();
    });

    dom.drawerBackdrop?.addEventListener('click', closeAllMobileDrawers);
    dom.sheetHandleBar?.addEventListener('click', () => {
      dom.rightPanel.classList.add('collapsed');
      syncDrawerBackdrop();
    });
    window.addEventListener('resize', syncDrawerBackdrop);

    dom.immersiveBtn.addEventListener('click', () => {
      if (isMobileViewport()) closeAllMobileDrawers();
      document.body.classList.add('immersive');
      showToast('已进入沉浸模式，点右上角或按 H 恢复');
    });
    dom.exitImmersiveBtn.addEventListener('click', () => document.body.classList.remove('immersive'));
    dom.prevModelBtn?.addEventListener('click', () => stepModel(-1));
    dom.nextModelBtn?.addEventListener('click', () => stepModel(1));
    dom.randomActionBtn.addEventListener('click', triggerRandomAction);

    // 展柜搜索与 Spine 动画搜索
    dom.modelSearchInput?.addEventListener('input', () => {
      state.modelSearchQuery = dom.modelSearchInput.value;
      renderModelList();
    });
    dom.spineAnimSearch?.addEventListener('input', () => {
      state.spineAnimQuery = dom.spineAnimSearch.value;
      if (state.spineMeta) renderSpineControls(state.spineMeta);
    });
    dom.resetViewBtn.addEventListener('click', () => {
      resetCurrentView();
      showToast('已复位缩放与位置');
    });
    dom.shotBgBtn.addEventListener('click', exportStageSnapshot);
    dom.shotPngBtn.addEventListener('click', exportTransparentPng);

    // Live2D 表情重置
    dom.resetExpBtn.addEventListener('click', () => {
      const expMgr = state.currentModel && state.currentModel.internalModel.motionManager.expressionManager;
      if (expMgr && typeof expMgr.resetExpression === 'function') expMgr.resetExpression();
      dom.expressionGrid.querySelectorAll('.chip-btn').forEach((b) => b.classList.remove('active'));
      showToast('已恢复默认表情');
    });

    // Spine 播放控制
    dom.spinePlayBtn.addEventListener('click', () => {
      state.spineEngine.playing = !state.spineEngine.playing;
      dom.spinePlayBtn.textContent = state.spineEngine.playing ? '⏸ 暂停' : '▶ 播放';
      dom.spinePlayBtn.classList.toggle('active', state.spineEngine.playing);
    });

    dom.spineLoopBtn.addEventListener('click', () => {
      state.spineEngine.loop = !state.spineEngine.loop;
      dom.spineLoopBtn.classList.toggle('active', state.spineEngine.loop);
      if (state.spineMeta && state.spineMeta.activeAnimation) {
        state.spineEngine.setAnimation(state.spineMeta.activeAnimation, state.spineEngine.loop);
      }
    });

    dom.spineVerSwitchBtn.addEventListener('click', () => {
      if (!state.currentEntry || state.currentEntry.kind !== 'spine') return;
      const nextVer = state.spineEngine.version === '4.1' ? '4.2' : '4.1';
      loadModelEntry(state.currentEntry, { forceVersion: nextVer });
    });

    dom.spineSpeedSlider.addEventListener('input', () => {
      const v = Number(dom.spineSpeedSlider.value);
      state.spineEngine.timeScale = v;
      dom.spineSpeedVal.textContent = `${v.toFixed(2).replace(/\.00$/, '.0')}×`;
    });

    dom.spinePmaToggle.addEventListener('change', () => {
      state.spineEngine.pma = dom.spinePmaToggle.checked;
    });

    // 2.5D 视差控制
    dom.parallaxDepthSlider.addEventListener('input', () => {
      state.parallaxDepth = Number(dom.parallaxDepthSlider.value);
      dom.parallaxDepthVal.textContent = `${state.parallaxDepth}°`;
    });
    dom.parallaxBreatheToggle.addEventListener('change', () => {
      dom.parallaxCard.classList.toggle('breathing', dom.parallaxBreatheToggle.checked);
    });
    dom.parallaxGlowToggle.addEventListener('change', () => {
      dom.parallaxCard.classList.toggle('glow', dom.parallaxGlowToggle.checked);
    });

    // 右侧页签切换
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        document.querySelectorAll('.tab-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
          b.setAttribute('aria-selected', String(b === btn));
        });
        document.querySelectorAll('.tab-content').forEach((p) => p.classList.toggle('active', p.id === `tab-${target}`));
      });
    });

    // 预设背景与粒子特效切换
    dom.bgPresets.querySelectorAll('.bg-swatch').forEach((btn) => {
      btn.addEventListener('click', () => {
        const bgClass = btn.dataset.bg;
        document.body.classList.remove('bg-aurora', 'bg-sakura', 'bg-cyber', 'bg-studio', 'bg-grid', 'bg-chroma', 'bg-checker');
        document.body.classList.add(bgClass);
        state.currentBgClass = bgClass;
        savePrefs({ bg: bgClass });
        dom.customBgLayer.classList.remove('active');
        dom.bgPresets.querySelectorAll('.bg-swatch').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    dom.particlePresets.querySelectorAll('.chip-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.particle;
        if (state.hallDock) state.hallDock.particles.setMode(mode);
        savePrefs({ particle: mode });
        dom.particlePresets.querySelectorAll('.chip-btn').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    // 自定义背景图
    dom.uploadBgBtn.addEventListener('click', () => dom.bgFileInput.click());
    dom.bgFileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (state.customBgUrl) URL.revokeObjectURL(state.customBgUrl);
      state.customBgUrl = URL.createObjectURL(file);
      dom.customBgLayer.style.backgroundImage = `url("${state.customBgUrl}")`;
      dom.customBgLayer.classList.add('active');
      dom.clearBgBtn.hidden = false;
      dom.bgBlurWrap.hidden = false;
      dom.bgPresets.querySelectorAll('.bg-swatch').forEach((b) => b.classList.remove('active'));
      showToast('已切换自定义舞台背景');
      dom.bgFileInput.value = '';
    });

    dom.clearBgBtn.addEventListener('click', () => {
      if (state.customBgUrl) { URL.revokeObjectURL(state.customBgUrl); state.customBgUrl = null; }
      dom.customBgLayer.classList.remove('active');
      dom.customBgLayer.style.backgroundImage = '';
      dom.clearBgBtn.hidden = true;
      dom.bgBlurWrap.hidden = true;
      dom.bgPresets.querySelector(`[data-bg="${state.currentBgClass}"]`)?.classList.add('active');
      showToast('已清除自定义背景');
    });

    dom.bgBlurSlider.addEventListener('input', () => {
      dom.bgBlurVal.textContent = `${dom.bgBlurSlider.value}px`;
      dom.customBgLayer.style.filter = `blur(${dom.bgBlurSlider.value}px)`;
    });

    // 缩放、音量与开关
    dom.scaleSlider.addEventListener('input', () => {
      state.zoomFactor = Number(dom.scaleSlider.value) / 100;
      dom.scaleVal.textContent = `${dom.scaleSlider.value}%`;
      applyCurrentTransform();
    });

    dom.volumeSlider.addEventListener('input', () => {
      const vol = Number(dom.volumeSlider.value) / 100;
      dom.volumeVal.textContent = `${dom.volumeSlider.value}%`;
      if (SoundManager) SoundManager.volume = vol;
      if (state.hallDock) state.hallDock.bgm.setVolume(vol);
    });

    dom.trackMouseToggle.addEventListener('change', () => {
      state.trackMouse = dom.trackMouseToggle.checked;
      if (!state.trackMouse) {
        if (state.mode === 'live2d' && state.currentModel && state.pixiApp) {
          state.currentModel.focus(state.pixiApp.renderer.screen.width / 2, state.pixiApp.renderer.screen.height / 2);
        } else if (state.mode === 'parallax') {
          state.parallaxTiltX = 0;
          state.parallaxTiltY = 0;
          applyCurrentTransform();
        }
      }
    });

    dom.tapInteractToggle.addEventListener('change', () => { state.tapInteract = dom.tapInteractToggle.checked; });
    dom.flipXToggle.addEventListener('change', () => { state.flipX = dom.flipXToggle.checked; applyCurrentTransform(); });
    dom.hitareaToggle.addEventListener('change', () => { state.showHitArea = dom.hitareaToggle.checked; updateHitAreaOverlay(); });
    dom.dockToggle.addEventListener('change', () => { dom.hallDock.classList.toggle('hidden-dock', !dom.dockToggle.checked); });

    // 本地导入按钮
    dom.importFolderBtn.addEventListener('click', () => dom.folderInput.click());
    dom.importZipBtn.addEventListener('click', () => dom.zipInput.click());
    dom.importImageBtn.addEventListener('click', () => dom.imageInput.click());
    dom.emptyFolderBtn?.addEventListener('click', () => dom.folderInput.click());
    dom.emptyZipBtn?.addEventListener('click', () => dom.zipInput.click());
    dom.emptyImageBtn?.addEventListener('click', () => dom.imageInput.click());

    dom.folderInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length) {
        const folderName = (e.target.files[0].webkitRelativePath || '').split('/')[0] || '本地文件夹';
        importLocalFiles(e.target.files, folderName);
      }
      dom.folderInput.value = '';
    });

    dom.zipInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length) importLocalFiles(e.target.files, e.target.files[0].name);
      dom.zipInput.value = '';
    });

    dom.imageInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length) importLocalFiles(e.target.files, '高清立绘');
      dom.imageInput.value = '';
    });

    // 全屏拖拽导入（兼容文件夹、ZIP、单张立绘、音频歌单）
    let dragCounter = 0;
    window.addEventListener('dragenter', (e) => { e.preventDefault(); dragCounter++; dom.dropOverlay.classList.add('active'); });
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('dragleave', (e) => {
      e.preventDefault();
      dragCounter = Math.max(0, dragCounter - 1);
      if (dragCounter === 0) dom.dropOverlay.classList.remove('active');
    });

    window.addEventListener('drop', async (e) => {
      e.preventDefault();
      dragCounter = 0;
      dom.dropOverlay.classList.remove('active');

      const items = e.dataTransfer && e.dataTransfer.items;
      if (items && items.length) {
        const entries = [];
        for (const item of items) {
          if (item.kind === 'file' && typeof item.webkitGetAsEntry === 'function') {
            const entry = item.webkitGetAsEntry();
            if (entry) entries.push(entry);
          }
        }
        if (entries.length) {
          const allFiles = (await Promise.all(entries.map((en) => readEntryRecursively(en)))).flat();
          if (allFiles.length) {
            importLocalFiles(allFiles, entries[0].name || '拖拽导入');
            return;
          }
        }
      }

      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        importLocalFiles(e.dataTransfer.files, '拖拽导入');
      }
    });

    // 键盘快捷键
    window.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
      const key = e.key.toLowerCase();
      if (key === 'h') document.body.classList.toggle('immersive');
      else if (key === 'escape') document.body.classList.remove('immersive');
      else if (key === 'r') { resetCurrentView(); showToast('已复位视角'); }
      else if (key === 'l') dom.leftPanel.classList.toggle('collapsed');
      else if (key === 'k') dom.rightPanel.classList.toggle('collapsed');
      else if (e.key === 'ArrowLeft') stepModel(-1);
      else if (e.key === 'ArrowRight') stepModel(1);
      else if (key === ' ') { e.preventDefault(); triggerRandomAction(); }
    });
  }

  // ========== 启动入口 ==========
  async function bootstrap() {
    initEngines();
    state.hallDock = window.initHallDock(showToast);
    const prefs = loadUserStorage();
    bindEvents();

    // 恢复用户上次偏好的背景与粒子特效
    if (prefs.bg) {
      const bgBtn = dom.bgPresets.querySelector(`[data-bg="${prefs.bg}"]`);
      if (bgBtn) bgBtn.click();
    }
    if (prefs.particle) {
      const pBtn = dom.particlePresets.querySelector(`[data-particle="${prefs.particle}"]`);
      if (pBtn) pBtn.click();
    }
    if (prefs.category) {
      state.modelCategoryFilter = prefs.category;
    }

    if (isMobileViewport()) {
      // 手机端默认同时收起左右抽屉，一进站即全屏欣赏角色
      dom.leftPanel.classList.add('collapsed');
      dom.rightPanel.classList.add('collapsed');
    } else if (window.innerWidth < 960) {
      dom.rightPanel.classList.add('collapsed');
    }
    syncDrawerBackdrop();

    try {
      const resp = await fetch('models/models.json', { cache: 'no-cache' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      state.models = Array.isArray(data.models) ? data.models : [];
      renderModelList();

      if (state.models.length > 0) {
        await loadModelEntry(state.models[0]);
      } else {
        setLoading(false);
        dom.activeModelBadge.textContent = '空展柜 · 待命';
        if (dom.emptyStage) dom.emptyStage.hidden = false;
      }
    } catch (err) {
      console.error('读取 models.json 失败:', err);
      setLoading(false);
      showToast('无法读取角色清单，请通过本地服务器或 GitHub Pages 访问', 5000);
    }
  }

  bootstrap();
})();
