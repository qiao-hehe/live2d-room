/**
 * Live2D Room · 沉浸式角色展厅核心脚本
 * 支持 Cubism 2 (.model.json) 与 Cubism 3/4 (.model3.json)，
 * 内置目录清单加载与浏览器本地文件夹 / ZIP 拖拽离线预览。
 */
(() => {
  'use strict';

  // 将 PIXI 暴露到 window，供 pixi-live2d-display 内部 Ticker 注册使用
  window.PIXI = PIXI;
  const { Live2DModel, SoundManager } = PIXI.live2d;

  // ========== DOM 元素引用 ==========
  const dom = {
    canvas: document.getElementById('live2d-canvas'),
    stage: document.getElementById('stage-container'),
    customBgLayer: document.getElementById('custom-bg-layer'),
    loadingOverlay: document.getElementById('loading-overlay'),
    loadingText: document.getElementById('loading-text'),
    speechBubble: document.getElementById('speech-bubble'),
    dropOverlay: document.getElementById('drop-overlay'),
    toast: document.getElementById('toast'),

    activeModelBadge: document.getElementById('active-model-badge'),
    modelCount: document.getElementById('model-count'),
    modelList: document.getElementById('model-list'),
    modelCredit: document.getElementById('model-credit'),

    leftPanel: document.getElementById('left-panel'),
    rightPanel: document.getElementById('right-panel'),
    toggleLeftBtn: document.getElementById('toggle-left-btn'),
    toggleRightBtn: document.getElementById('toggle-right-btn'),
    immersiveBtn: document.getElementById('immersive-btn'),
    exitImmersiveBtn: document.getElementById('exit-immersive-btn'),

    randomActionBtn: document.getElementById('random-action-btn'),
    resetViewBtn: document.getElementById('reset-view-btn'),
    shotBgBtn: document.getElementById('shot-bg-btn'),
    shotPngBtn: document.getElementById('shot-png-btn'),

    importFolderBtn: document.getElementById('import-folder-btn'),
    importZipBtn: document.getElementById('import-zip-btn'),
    folderInput: document.getElementById('folder-input'),
    zipInput: document.getElementById('zip-input'),

    expressionGrid: document.getElementById('expression-grid'),
    resetExpBtn: document.getElementById('reset-exp-btn'),
    motionGroups: document.getElementById('motion-groups'),
    motionCount: document.getElementById('motion-count'),

    bgPresets: document.getElementById('bg-presets'),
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
  };

  // ========== 全局应用状态 ==========
  const state = {
    app: null,
    models: [],
    currentEntry: null,
    currentModel: null,
    hitAreaOverlay: null,
    baseScale: 1,
    zoomFactor: 1,
    offsetX: 0,
    offsetY: 0,
    flipX: false,
    trackMouse: true,
    tapInteract: true,
    showHitArea: false,
    currentBgClass: 'bg-aurora',
    customBgUrl: null,
    activeExpression: null,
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

  // ========== 工具函数 ==========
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

  function setLoading(visible, text = '正在唤醒角色...') {
    dom.loadingText.textContent = text;
    dom.loadingOverlay.classList.toggle('hidden', !visible);
  }

  function setAccentColor(hex) {
    document.documentElement.style.setProperty('--accent', hex || '#c084fc');
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  // ========== 初始化 PIXI WebGL 舞台 ==========
  function initPixi() {
    state.app = new PIXI.Application({
      view: dom.canvas,
      autoStart: true,
      resizeTo: window,
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      preserveDrawingBuffer: true, // 确保透明底 PNG 截图始终完整保留帧缓冲
    });

    if (SoundManager) {
      SoundManager.volume = 0.8;
    }

    window.addEventListener('resize', () => {
      fitCurrentModel(false);
    });
  }

  // ========== 视角适配与变换 ==========
  function fitCurrentModel(resetUserTransform = false) {
    const model = state.currentModel;
    if (!model || !state.app) return;

    const viewW = state.app.renderer.screen.width;
    const viewH = state.app.renderer.screen.height;

    const rawW = model.internalModel.originalWidth || model.width / (Math.abs(model.scale.x) || 1) || 1000;
    const rawH = model.internalModel.originalHeight || model.height / (Math.abs(model.scale.y) || 1) || 1000;

    // 结合画布高度与宽度，让角色完整优雅地呈现在舞台中央
    const entryScale = (state.currentEntry && state.currentEntry.scale) || 1;
    const scaleByH = (viewH * 0.88) / rawH;
    const scaleByW = (viewW * 0.72) / rawW;
    state.baseScale = Math.min(scaleByH, scaleByW) * entryScale;

    if (resetUserTransform) {
      state.zoomFactor = 1;
      state.offsetX = 0;
      const entryOffsetY = (state.currentEntry && state.currentEntry.offsetY) || 0;
      state.offsetY = viewH * entryOffsetY;
      syncScaleSlider();
    }

    applyModelTransform();
  }

  function applyModelTransform() {
    const model = state.currentModel;
    if (!model || !state.app) return;

    const viewW = state.app.renderer.screen.width;
    const viewH = state.app.renderer.screen.height;
    const finalScale = state.baseScale * state.zoomFactor;

    model.anchor.set(0.5, 0.5);
    model.scale.set(state.flipX ? -finalScale : finalScale, finalScale);
    model.position.set(viewW / 2 + state.offsetX, viewH / 2 + state.offsetY);
  }

  function syncScaleSlider() {
    const pct = Math.round(state.zoomFactor * 100);
    dom.scaleSlider.value = String(clamp(pct, 25, 300));
    dom.scaleVal.textContent = `${pct}%`;
  }

  // ========== HitArea 可视化调试框 ==========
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
    const hitAreaNames = hitAreas.map((h) => h.Name || h.name).filter(Boolean);

    // 尝试绘制模型声明的每个点击热区边界
    hitAreaNames.forEach((name) => {
      try {
        const bounds = model.internalModel.getDrawableBounds(
          model.internalModel.hitAreas[name].index
        );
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
      } catch (_) {
        // 某些自定义模型可能未绑定可绘制索引，静默跳过
      }
    });

    model.addChild(overlay);
    state.hitAreaOverlay = overlay;
  }

  // ========== 加载并切换 Live2D 模型 ==========
  async function loadModelEntry(entry) {
    if (!entry) return;
    const token = ++state.loadToken;
    setLoading(true, `正在唤醒 ${entry.name}...`);

    try {
      const source = entry.isLocal ? entry.files : entry.path;
      const model = await Live2DModel.from(source, {
        autoInteract: false, // 由舞台自行统一管理追踪、拖拽与点击互动
      });

      // 若在异步加载期间用户又切换了新模型，丢弃旧结果
      if (token !== state.loadToken) {
        model.destroy();
        return;
      }

      // 清理上一个模型
      if (state.currentModel) {
        state.app.stage.removeChild(state.currentModel);
        state.currentModel.destroy({ children: true, texture: true, baseTexture: true });
        state.currentModel = null;
        state.hitAreaOverlay = null;
      }

      state.currentEntry = entry;
      state.currentModel = model;
      state.activeExpression = null;
      state.app.stage.addChild(model);

      setAccentColor(entry.accent || '#c084fc');
      fitCurrentModel(true);
      updateHitAreaOverlay();

      // 刷新界面元信息与动作/表情控制区
      dom.activeModelBadge.textContent = entry.name;
      dom.modelCredit.textContent = entry.credit || (entry.isLocal ? '本地离线加载模型' : 'Live2D Room');
      renderModelList();
      renderExpressions(model);
      renderMotions(model);

      // 触发模型点击命中回调
      model.on('hit', (hitAreas) => {
        if (!state.tapInteract) return;
        handleModelHit(hitAreas);
      });

      setLoading(false);

      // 显示欢迎台词气泡
      const greetings = entry.greetings || [];
      if (greetings.length > 0) {
        showSpeech(greetings[Math.floor(Math.random() * greetings.length)]);
      } else {
        showSpeech(`已加载 ${entry.name}，点点看互动或试试右侧动作吧~`);
      }
    } catch (err) {
      if (token !== state.loadToken) return;
      console.error('加载 Live2D 模型失败:', err);
      setLoading(false);
      showToast(`加载 ${entry.name} 失败：${err.message || '请检查模型文件是否完整'}`, 4200);
    }
  }

  // ========== 模型点击与随机互动 ==========
  function handleModelHit(hitAreas) {
    const model = state.currentModel;
    if (!model) return;

    const defs = model.internalModel.motionManager.definitions || {};
    const groupNames = Object.keys(defs);
    const lowerAreas = (hitAreas || []).map((h) => h.toLowerCase());

    let chosenGroup = null;
    if (lowerAreas.some((a) => a.includes('head'))) {
      // 点击头部优先尝试随机切换表情或头部动作
      const headGroup = groupNames.find((g) => /head|flick|taphead/i.test(g));
      if (headGroup) {
        chosenGroup = headGroup;
      } else if (triggerRandomExpression()) {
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

    if (chosenGroup) {
      model.motion(chosenGroup);
    }

    const greetings = (state.currentEntry && state.currentEntry.greetings) || [];
    if (greetings.length > 0) {
      showSpeech(greetings[Math.floor(Math.random() * greetings.length)], 3000);
    } else if (hitAreas && hitAreas.length > 0) {
      showToast(`命中热区：${hitAreas.join(', ')}`);
    }
  }

  function triggerRandomExpression() {
    const model = state.currentModel;
    const expDefs = getExpressionList(model);
    if (!expDefs.length) return false;
    const pick = expDefs[Math.floor(Math.random() * expDefs.length)];
    applyExpression(pick.name);
    return true;
  }

  function triggerRandomAction() {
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

  // ========== 渲染左侧角色列表 ==========
  function renderModelList() {
    dom.modelCount.textContent = String(state.models.length);
    dom.modelList.innerHTML = '';

    state.models.forEach((entry) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'model-card' + (state.currentEntry && state.currentEntry.id === entry.id ? ' active' : '');
      btn.style.setProperty('--card-accent', entry.accent || '#c084fc');

      const tagsHtml = (entry.tags || [])
        .map((t) => `<span class="model-tag">${escapeHtml(t)}</span>`)
        .join('');

      btn.innerHTML = `
        <div class="model-card-top">
          <span class="model-card-name">${escapeHtml(entry.name)}</span>
          <span class="model-ver ${entry.isLocal ? 'local' : ''}">${escapeHtml(entry.version || 'Live2D')}</span>
        </div>
        <div class="model-card-sub">${escapeHtml(entry.subtitle || '')}</div>
        ${tagsHtml ? `<div class="model-tags">${tagsHtml}</div>` : ''}
      `;

      btn.addEventListener('click', () => {
        if (state.currentEntry && state.currentEntry.id === entry.id) return;
        loadModelEntry(entry);
      });

      dom.modelList.appendChild(btn);
    });
  }

  // ========== 渲染右侧表情与动作面板 ==========
  function getExpressionList(model) {
    if (!model) return [];
    const manager = model.internalModel.motionManager.expressionManager;
    const defs = (manager && manager.definitions) || [];
    return defs.map((d, i) => ({
      name: d.Name || d.name || `表情 ${i + 1}`,
      index: i,
    }));
  }

  function applyExpression(name) {
    const model = state.currentModel;
    if (!model) return;
    model.expression(name);
    state.activeExpression = name;
    dom.expressionGrid.querySelectorAll('.chip-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.exp === name);
    });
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
      btn.addEventListener('click', () => {
        applyExpression(item.name);
      });
      dom.expressionGrid.appendChild(btn);
    });
  }

  function renderMotions(model) {
    dom.motionGroups.innerHTML = '';
    const defs = (model && model.internalModel.motionManager.definitions) || {};
    const groups = Object.entries(defs).filter(([, list]) => Array.isArray(list) && list.length > 0);
    let total = 0;

    if (!groups.length) {
      dom.motionCount.textContent = '0 个';
      dom.motionGroups.innerHTML = '<div class="empty-note">该模型未配置动作列表</div>';
      return;
    }

    groups.forEach(([groupName, list]) => {
      total += list.length;
      const wrap = document.createElement('div');
      const label = document.createElement('div');
      label.className = 'motion-group-label';
      label.textContent = `${groupName || '默认分组'} (${list.length})`;

      const grid = document.createElement('div');
      grid.className = 'chip-grid';

      list.forEach((item, idx) => {
        const rawFile = item.File || item.file || `${groupName}_${idx + 1}`;
        const cleanName = rawFile
          .split('/')
          .pop()
          .replace(/\.motion3?\.json$/i, '')
          .replace(/\.mtn$/i, '');
        const hasSound = Boolean(item.Sound || item.sound);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chip-btn';
        btn.title = rawFile;
        btn.textContent = hasSound ? `🔊 ${cleanName}` : cleanName;
        btn.addEventListener('click', () => {
          // 优先级 3 (FORCE) 确保点击即刻打断当前待机动作并播放
          model.motion(groupName, idx, 3);
        });
        grid.appendChild(btn);
      });

      wrap.appendChild(label);
      wrap.appendChild(grid);
      dom.motionGroups.appendChild(wrap);
    });

    dom.motionCount.textContent = `${total} 个`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ========== 本地文件夹 & ZIP 离线加载器 ==========
  function attachRelativePath(file, relPath) {
    const clean = relPath.replace(/^\/+/, '').replace(/\\/g, '/');
    try {
      Object.defineProperty(file, 'webkitRelativePath', {
        value: clean,
        configurable: true,
      });
    } catch (_) {
      // 某些浏览器 File 实例可能已预设只读值，此时直接使用原值
    }
    return file;
  }

  async function readEntryRecursively(entry, prefix = '') {
    if (entry.isFile) {
      return new Promise((resolve) => {
        entry.file(
          (file) => {
            const rel = prefix ? `${prefix}/${file.name}` : file.name;
            resolve([attachRelativePath(file, rel)]);
          },
          () => resolve([])
        );
      });
    }

    if (entry.isDirectory) {
      const reader = entry.createReader();
      const children = [];
      await new Promise((resolve) => {
        const readBatch = () => {
          reader.readEntries(
            (entries) => {
              if (!entries.length) {
                resolve();
                return;
              }
              children.push(...entries);
              readBatch();
            },
            () => resolve()
          );
        };
        readBatch();
      });

      const nextPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
      const nested = await Promise.all(children.map((child) => readEntryRecursively(child, nextPrefix)));
      return nested.flat();
    }
    return [];
  }

  async function extractZipToFiles(zipFile) {
    if (typeof JSZip === 'undefined') {
      throw new Error('JSZip 组件未加载');
    }
    const zip = await JSZip.loadAsync(zipFile);
    const files = [];
    const tasks = [];

    zip.forEach((relativePath, zipEntry) => {
      if (zipEntry.dir) return;
      // 跳过 macOS 打包产生的隐藏垃圾目录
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

  async function importLocalFiles(rawFiles, sourceLabel = '本地导入') {
    if (!rawFiles || !rawFiles.length) return;
    setLoading(true, '正在解析本地模型文件...');

    try {
      let fileList = Array.from(rawFiles);

      // 若用户拖入的是单个 ZIP 压缩包，先在浏览器内存中解压
      if (fileList.length === 1 && /\.zip$/i.test(fileList[0].name)) {
        sourceLabel = fileList[0].name.replace(/\.zip$/i, '');
        fileList = await extractZipToFiles(fileList[0]);
      } else {
        // 确保每个文件都有规范化的 webkitRelativePath
        fileList = fileList.map((f) =>
          f.webkitRelativePath ? f : attachRelativePath(f, f.name)
        );
      }

      // 搜索全部 Live2D 入口配置（同时兼容 Cubism 3/4 与 Cubism 2）
      const modelConfigs = fileList.filter((f) =>
        /(?:^|\/|\.)model3?\.json$/i.test(f.name)
      );

      if (!modelConfigs.length) {
        setLoading(false);
        showToast('未找到 .model3.json 或 .model.json 入口文件，请拖入完整的模型文件夹或 ZIP', 4200);
        return;
      }

      const palette = ['#34d399', '#38bdf8', '#f472b6', '#fbbf24', '#a78bfa'];
      const importedEntries = [];

      modelConfigs.forEach((cfgFile, idx) => {
        const isCubism4 = /\.model3\.json$/i.test(cfgFile.name);
        const relPath = cfgFile.webkitRelativePath || cfgFile.name;
        const dirParts = relPath.split('/');
        const cleanName = cfgFile.name
          .replace(/\.model3?\.json$/i, '')
          .replace(/^model$/i, dirParts[dirParts.length - 2] || sourceLabel);

        // 为该入口构造专属 File[]（剔除其他同包内不相关的模型入口，防止 FileLoader 误选）
        const scopedFiles = [
          cfgFile,
          ...fileList.filter((f) => f !== cfgFile && !/(?:^|\/|\.)model3?\.json$/i.test(f.name)),
        ];

        const entry = {
          id: `local-${Date.now()}-${idx}`,
          name: cleanName || `本地角色 ${idx + 1}`,
          subtitle: `本地离线预览 · ${sourceLabel}`,
          version: isCubism4 ? '本地 C4' : '本地 C2',
          isLocal: true,
          files: scopedFiles,
          accent: palette[idx % palette.length],
          scale: 1,
          offsetY: 0.03,
          tags: ['本地离线', isCubism4 ? 'Cubism 3/4' : 'Cubism 2'],
          credit: `本地导入：${relPath}`,
        };

        state.models.unshift(entry);
        importedEntries.push(entry);
      });

      renderModelList();
      await loadModelEntry(importedEntries[0]);
      showToast(`成功导入 ${importedEntries.length} 个本地角色模型！`);
    } catch (err) {
      console.error('本地导入失败:', err);
      setLoading(false);
      showToast(`导入失败：${err.message || '压缩包或目录解析出错'}`, 4200);
    }
  }

  // ========== 高清截图导出（支持透明底 PNG 与带背景舞台图） ==========
  function downloadBlobOrDataUrl(dataUrl, filename) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function exportTransparentPng() {
    if (!state.app || !state.currentModel) return;
    // 临时隐藏 HitArea 调试框再渲染一帧，保证导出画面干净无红框
    const hadHitArea = state.showHitArea;
    if (hadHitArea && state.hitAreaOverlay) state.hitAreaOverlay.visible = false;
    state.app.renderer.render(state.app.stage);
    const dataUrl = dom.canvas.toDataURL('image/png');
    if (hadHitArea && state.hitAreaOverlay) state.hitAreaOverlay.visible = true;

    const safeName = (state.currentEntry ? state.currentEntry.id : 'live2d').replace(/[^\w-]+/g, '_');
    downloadBlobOrDataUrl(dataUrl, `${safeName}_transparent_${Date.now()}.png`);
    showToast('已导出透明底高清 PNG 抠图！');
  }

  function exportStageSnapshot() {
    if (!state.app || !state.currentModel) return;
    const hadHitArea = state.showHitArea;
    if (hadHitArea && state.hitAreaOverlay) state.hitAreaOverlay.visible = false;
    state.app.renderer.render(state.app.stage);

    const out = document.createElement('canvas');
    out.width = dom.canvas.width;
    out.height = dom.canvas.height;
    const ctx = out.getContext('2d');

    // 先铺底色（若设置了自定义背景图则直接绘制背景图）
    const finishDraw = () => {
      ctx.drawImage(dom.canvas, 0, 0);
      if (hadHitArea && state.hitAreaOverlay) state.hitAreaOverlay.visible = true;
      const safeName = (state.currentEntry ? state.currentEntry.id : 'live2d').replace(/[^\w-]+/g, '_');
      downloadBlobOrDataUrl(out.toDataURL('image/png'), `${safeName}_stage_${Date.now()}.png`);
      showToast('已保存当前舞台截图！');
    };

    if (state.customBgUrl) {
      const img = new Image();
      img.onload = () => {
        const ratio = Math.max(out.width / img.width, out.height / img.height);
        const w = img.width * ratio;
        const h = img.height * ratio;
        ctx.drawImage(img, (out.width - w) / 2, (out.height - h) / 2, w, h);
        finishDraw();
      };
      img.onerror = finishDraw;
      img.src = state.customBgUrl;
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

  // ========== 绑定所有交互事件 ==========
  function bindEvents() {
    // 舞台鼠标跟随、拖拽位移、滚轮缩放与点击热区判定
    window.addEventListener('pointermove', (e) => {
      if (state.dragging && state.currentModel) {
        const dx = e.clientX - state.dragStartX;
        const dy = e.clientY - state.dragStartY;
        if (Math.hypot(dx, dy) > 4) state.dragMoved = true;
        state.offsetX = state.startOffsetX + dx;
        state.offsetY = state.startOffsetY + dy;
        applyModelTransform();
        return;
      }

      if (state.trackMouse && state.currentModel) {
        state.currentModel.focus(e.clientX, e.clientY);
      }
    });

    dom.stage.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      state.dragging = true;
      state.dragMoved = false;
      state.dragStartX = e.clientX;
      state.dragStartY = e.clientY;
      state.startOffsetX = state.offsetX;
      state.startOffsetY = state.offsetY;
      dom.stage.classList.add('dragging');
    });

    window.addEventListener('pointerup', (e) => {
      if (!state.dragging) return;
      const wasClick = !state.dragMoved;
      state.dragging = false;
      dom.stage.classList.remove('dragging');

      // 如果只是轻点而没有拖移，则触发模型点击热区判定
      if (wasClick && state.tapInteract && state.currentModel && e.target === dom.canvas) {
        state.currentModel.tap(e.clientX, e.clientY);
      }
    });

    dom.stage.addEventListener(
      'wheel',
      (e) => {
        if (!state.currentModel) return;
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.08 : 0.92;
        state.zoomFactor = clamp(state.zoomFactor * factor, 0.25, 3.0);
        applyModelTransform();
        syncScaleSlider();
      },
      { passive: false }
    );

    dom.stage.addEventListener('dblclick', () => {
      fitCurrentModel(true);
      showToast('已复位视角');
    });

    // 顶部栏按钮
    dom.toggleLeftBtn.addEventListener('click', () => {
      dom.leftPanel.classList.toggle('collapsed');
    });

    dom.toggleRightBtn.addEventListener('click', () => {
      dom.rightPanel.classList.toggle('collapsed');
    });

    dom.immersiveBtn.addEventListener('click', () => {
      document.body.classList.add('immersive');
      showToast('已进入沉浸模式，按 H 或 Esc 恢复界面');
    });

    dom.exitImmersiveBtn.addEventListener('click', () => {
      document.body.classList.remove('immersive');
    });

    dom.randomActionBtn.addEventListener('click', triggerRandomAction);
    dom.resetViewBtn.addEventListener('click', () => {
      fitCurrentModel(true);
      showToast('已复位缩放与位置');
    });
    dom.shotBgBtn.addEventListener('click', exportStageSnapshot);
    dom.shotPngBtn.addEventListener('click', exportTransparentPng);

    // 表情重置
    dom.resetExpBtn.addEventListener('click', () => {
      const model = state.currentModel;
      if (!model) return;
      const expMgr = model.internalModel.motionManager.expressionManager;
      if (expMgr && typeof expMgr.resetExpression === 'function') {
        expMgr.resetExpression();
      }
      state.activeExpression = null;
      dom.expressionGrid.querySelectorAll('.chip-btn').forEach((b) => b.classList.remove('active'));
      showToast('已恢复默认表情');
    });

    // 右侧页签切换
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.dataset.tab;
        document.querySelectorAll('.tab-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
          b.setAttribute('aria-selected', String(b === btn));
        });
        document.querySelectorAll('.tab-content').forEach((panel) => {
          panel.classList.toggle('active', panel.id === `tab-${target}`);
        });
      });
    });

    // 预设背景切换
    dom.bgPresets.querySelectorAll('.bg-swatch').forEach((btn) => {
      btn.addEventListener('click', () => {
        const bgClass = btn.dataset.bg;
        document.body.classList.remove(
          'bg-aurora',
          'bg-sakura',
          'bg-cyber',
          'bg-studio',
          'bg-grid',
          'bg-chroma',
          'bg-checker'
        );
        document.body.classList.add(bgClass);
        state.currentBgClass = bgClass;

        // 切换预设时临时隐藏自定义图片背景
        dom.customBgLayer.classList.remove('active');
        dom.bgPresets.querySelectorAll('.bg-swatch').forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    // 自定义背景图上传与清除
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
      if (state.customBgUrl) {
        URL.revokeObjectURL(state.customBgUrl);
        state.customBgUrl = null;
      }
      dom.customBgLayer.classList.remove('active');
      dom.customBgLayer.style.backgroundImage = '';
      dom.clearBgBtn.hidden = true;
      dom.bgBlurWrap.hidden = true;
      dom.bgPresets.querySelector(`[data-bg="${state.currentBgClass}"]`)?.classList.add('active');
      showToast('已清除自定义背景');
    });

    dom.bgBlurSlider.addEventListener('input', () => {
      const px = dom.bgBlurSlider.value;
      dom.bgBlurVal.textContent = `${px}px`;
      dom.customBgLayer.style.filter = `blur(${px}px)`;
    });

    // 缩放、音量与开关控件
    dom.scaleSlider.addEventListener('input', () => {
      state.zoomFactor = Number(dom.scaleSlider.value) / 100;
      dom.scaleVal.textContent = `${dom.scaleSlider.value}%`;
      applyModelTransform();
    });

    dom.volumeSlider.addEventListener('input', () => {
      const vol = Number(dom.volumeSlider.value) / 100;
      dom.volumeVal.textContent = `${dom.volumeSlider.value}%`;
      if (SoundManager) SoundManager.volume = vol;
    });

    dom.trackMouseToggle.addEventListener('change', () => {
      state.trackMouse = dom.trackMouseToggle.checked;
      if (!state.trackMouse && state.currentModel && state.app) {
        state.currentModel.focus(state.app.renderer.screen.width / 2, state.app.renderer.screen.height / 2);
      }
    });

    dom.tapInteractToggle.addEventListener('change', () => {
      state.tapInteract = dom.tapInteractToggle.checked;
    });

    dom.flipXToggle.addEventListener('change', () => {
      state.flipX = dom.flipXToggle.checked;
      applyModelTransform();
    });

    dom.hitareaToggle.addEventListener('change', () => {
      state.showHitArea = dom.hitareaToggle.checked;
      updateHitAreaOverlay();
    });

    // 本地导入按钮
    dom.importFolderBtn.addEventListener('click', () => dom.folderInput.click());
    dom.importZipBtn.addEventListener('click', () => dom.zipInput.click());

    dom.folderInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length) {
        const firstPath = e.target.files[0].webkitRelativePath || '';
        const folderName = firstPath.split('/')[0] || '本地文件夹';
        importLocalFiles(e.target.files, folderName);
      }
      dom.folderInput.value = '';
    });

    dom.zipInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length) {
        importLocalFiles(e.target.files, e.target.files[0].name);
      }
      dom.zipInput.value = '';
    });

    // 全屏拖拽导入（兼容文件夹递归读取与 ZIP 压缩包）
    let dragCounter = 0;
    window.addEventListener('dragenter', (e) => {
      e.preventDefault();
      dragCounter++;
      dom.dropOverlay.classList.add('active');
    });

    window.addEventListener('dragover', (e) => {
      e.preventDefault();
    });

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
      if (key === 'h') {
        document.body.classList.toggle('immersive');
      } else if (key === 'escape') {
        document.body.classList.remove('immersive');
      } else if (key === 'r') {
        fitCurrentModel(true);
        showToast('已复位视角');
      } else if (key === 'l') {
        dom.leftPanel.classList.toggle('collapsed');
      } else if (key === 'k') {
        dom.rightPanel.classList.toggle('collapsed');
      } else if (key === ' ') {
        e.preventDefault();
        triggerRandomAction();
      }
    });
  }

  // ========== 启动入口 ==========
  async function bootstrap() {
    initPixi();
    bindEvents();

    // 在窄屏设备上默认先收起右侧面板，让角色展示空间更充裕
    if (window.innerWidth < 960) {
      dom.rightPanel.classList.add('collapsed');
    }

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
        showToast('展柜为空，拖入一个 Live2D 文件夹或 ZIP 开始体验吧！');
      }
    } catch (err) {
      console.error('读取 models.json 失败:', err);
      setLoading(false);
      showToast('无法读取角色清单（若直接双击打开 HTML，请通过本地服务器或 GitHub Pages 访问）', 5000);
    }
  }

  bootstrap();
})();
