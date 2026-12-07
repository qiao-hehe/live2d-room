/**
 * Spine 4.1 / 4.2 双版本离线 WebGL 渲染引擎
 * 支持直接从浏览器本地 File[] / ZIP 解压文件加载 .skel(.bytes) / .json + .atlas(.txt) + 多张贴图，
 * 兼容《棕色尘埃 2》《明日方舟》《蔚蓝档案》《NIKKE》等常见二游 Spine 资产。
 */
(() => {
  'use strict';

  class SpineStageEngine {
    constructor(canvas) {
      this.canvas = canvas;
      this.gl = null;
      this.context = null;
      this.runtime = null;
      this.version = '4.1';
      this.renderer = null;
      this.skeleton = null;
      this.state = null;
      this.atlas = null;
      this.textures = [];
      this.rafId = null;
      this.lastTime = 0;

      // 变换与播放控制状态
      this.playing = true;
      this.loop = true;
      this.timeScale = 1.0;
      this.pma = true;
      this.zoomFactor = 1.0;
      this.offsetX = 0;
      this.offsetY = 0;
      this.flipX = false;
      this.boundsOffset = { x: 0, y: 0 };
      this.boundsSize = { x: 800, y: 800 };
      this.active = false;
      this.currentFiles = null;
      this.currentEntry = null;
    }

    /**
     * 初始化独立 WebGL 上下文（带透明通道与 preserveDrawingBuffer 方便截图）
     */
    ensureGL() {
      if (this.gl) return;
      const attrs = {
        alpha: true,
        premultipliedAlpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
      };
      this.gl = this.canvas.getContext('webgl2', attrs) || this.canvas.getContext('webgl', attrs);
      if (!this.gl) {
        throw new Error('当前浏览器不支持 WebGL，无法渲染 Spine 角色');
      }
      this.resize();
    }

    resize() {
      if (!this.canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(window.innerWidth * dpr));
      const h = Math.max(1, Math.floor(window.innerHeight * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
    }

    /**
     * 自动探测 Spine 骨架文件的运行时版本（4.1 或 4.2）
     */
    static async detectVersion(skelFile) {
      const isJson = /\.json$/i.test(skelFile.name);
      if (isJson) {
        try {
          const text = await skelFile.text();
          const data = JSON.parse(text);
          const ver = String((data.skeleton && data.skeleton.spine) || '');
          if (ver.startsWith('4.2')) return '4.2';
          if (ver.startsWith('4.1')) return '4.1';
        } catch (_) {
          return '4.1';
        }
        return '4.1';
      }

      // 二进制 .skel / .skel.bytes 在文件头前 128 字节内明文记录版本号（如 4.1.24 / 4.2.33）
      const slice = await skelFile.slice(0, 128).arrayBuffer();
      const bytes = new Uint8Array(slice);
      let ascii = '';
      for (let i = 0; i < bytes.length; i++) {
        const b = bytes[i];
        ascii += b >= 32 && b <= 126 ? String.fromCharCode(b) : ' ';
      }
      const match = ascii.match(/4\.(\d+)\.\d+/);
      if (match) {
        return match[1] === '2' ? '4.2' : '4.1';
      }
      return '4.1';
    }

    /**
     * 通过相对 URL 加载仓库中托管的 Spine 模型（带实时分步进度回调，消除大贴图等待焦虑）
     */
    async loadFromUrl(entry, forceVersion = null, onProgress = null) {
      const report = (pct, msg) => {
        if (typeof onProgress === 'function') onProgress(pct, msg);
      };

      report(8, `正在读取 ${entry.name} 图集清单...`);
      const atlasResp = await fetch(entry.atlasPath, { cache: 'default' });
      if (!atlasResp.ok) throw new Error(`图集文件加载失败: HTTP ${atlasResp.status}`);
      const atlasText = await atlasResp.text();
      const atlasName = entry.atlasPath.split('/').pop();
      const atlasFile = new File([atlasText], atlasName, { type: 'text/plain' });

      report(20, `正在下载 ${entry.name} 骨架数据...`);
      const skelResp = await fetch(entry.skelPath, { cache: 'default' });
      if (!skelResp.ok) throw new Error(`骨架文件加载失败: HTTP ${skelResp.status}`);
      const skelBlob = await skelResp.blob();
      const skelName = entry.skelPath.split('/').pop();
      const skelFile = new File([skelBlob], skelName);

      // 解析 atlas 文本中声明的所有贴图页文件名（如 xxx.png）
      const atlasDir = entry.atlasPath.split('/').slice(0, -1).join('/');
      const pageNames = [];
      atlasText.split(/\r?\n/).forEach((line) => {
        const trimmed = line.trim();
        if (/\.(?:png|webp|jpe?g)$/i.test(trimmed) && !trimmed.includes(':')) {
          if (!pageNames.includes(trimmed)) pageNames.push(trimmed);
        }
      });

      let loadedPages = 0;
      const totalPages = Math.max(pageNames.length, 1);
      report(28, `正在加载高清贴图 (0 / ${pageNames.length})...`);

      const texFiles = await Promise.all(
        pageNames.map(async (pageName) => {
          const texUrl = atlasDir ? `${atlasDir}/${pageName}` : pageName;
          const resp = await fetch(texUrl, { cache: 'default' });
          if (!resp.ok) throw new Error(`贴图加载失败: ${texUrl}`);
          const blob = await resp.blob();
          loadedPages++;
          const pct = 28 + Math.round((loadedPages / totalPages) * 64);
          report(pct, `正在加载高清贴图 (${loadedPages} / ${pageNames.length})...`);
          return new File([blob], pageName.split('/').pop(), { type: blob.type || 'image/png' });
        })
      );

      report(95, `正在初始化 WebGL 骨骼渲染...`);
      const hydratedEntry = {
        ...entry,
        skelFile,
        atlasFile,
        files: [skelFile, atlasFile, ...texFiles],
      };
      return this.loadFromFiles(hydratedEntry, forceVersion || entry.spineVersion || null);
    }

    /**
     * 解析本地 File[] 加载 Spine 模型；若指定版本失败，自动回退另一个版本重试
     */
    async loadFromFiles(entry, forceVersion = null) {
      this.ensureGL();
      const skelFile = entry.skelFile;
      const atlasFile = entry.atlasFile;
      const allFiles = entry.files || [];

      const detected = forceVersion || (await SpineStageEngine.detectVersion(skelFile));
      const tryVersions = forceVersion
        ? [forceVersion]
        : detected === '4.2'
          ? ['4.2', '4.1']
          : ['4.1', '4.2'];

      let lastErr = null;
      for (const ver of tryVersions) {
        try {
          const meta = await this._loadWithRuntime(ver, skelFile, atlasFile, allFiles, entry);
          this.currentEntry = entry;
          this.currentFiles = allFiles;
          this.active = true;
          this.playing = true;
          this.startLoop();
          return meta;
        } catch (err) {
          console.warn(`尝试使用 Spine ${ver} 加载失败:`, err);
          lastErr = err;
        }
      }
      throw lastErr || new Error('无法解析该 Spine 骨架文件（目前支持 Spine 4.1 / 4.2）');
    }

    async _loadWithRuntime(ver, skelFile, atlasFile, allFiles, entry = {}) {
      const preferredSkin = entry.defaultSkin || null;
      const S = ver === '4.2' ? window.Spine42 : window.Spine41;
      if (!S) throw new Error(`Spine ${ver} 运行库未加载`);

      this._disposeResources();

      const atlasText = await atlasFile.text();
      // 优先使用条目显式配置的 PMA，否则按图集声明自动判断
      this.pma = typeof entry.pma === 'boolean' ? entry.pma : /pma\s*:\s*true/i.test(atlasText);

      const managedCtx = new S.ManagedWebGLRenderingContext(this.gl);
      const renderer = new S.SceneRenderer(this.canvas, managedCtx);
      const atlas = new S.TextureAtlas(atlasText);

      // 为图集的每一页匹配对应的本地贴图文件（兼容多页贴图与不同子路径）
      const atlasDir = (atlasFile.webkitRelativePath || '').split('/').slice(0, -1).join('/');
      const textures = [];

      for (const page of atlas.pages) {
        const texFile = this._findTextureFile(allFiles, page.name, atlasDir);
        if (!texFile) {
          throw new Error(`缺少图集贴图文件：${page.name}`);
        }
        const img = await this._loadImageFromFile(texFile);
        const glTex = new S.GLTexture(managedCtx, img, false);
        page.setTexture(glTex);
        textures.push(glTex);
      }

      const atlasLoader = new S.AtlasAttachmentLoader(atlas);
      let skeletonData;
      if (/\.json$/i.test(skelFile.name)) {
        const jsonText = await skelFile.text();
        const parser = new S.SkeletonJson(atlasLoader);
        skeletonData = parser.readSkeletonData(JSON.parse(jsonText));
      } else {
        const buf = await skelFile.arrayBuffer();
        const parser = new S.SkeletonBinary(atlasLoader);
        skeletonData = parser.readSkeletonData(new Uint8Array(buf));
      }

      const skeleton = new S.Skeleton(skeletonData);
      skeleton.setToSetupPose();

      // 若模型带有皮肤，优先激活指定默认皮肤或首个完整套装皮肤
      const skinNames = (skeletonData.skins || []).map((sk) => sk.name);
      let activeSkin = 'default';
      if (skinNames.length > 0) {
        const preferred =
          (preferredSkin && skinNames.includes(preferredSkin) ? preferredSkin : null) ||
          skinNames.find((n) => /^full-skins\//i.test(n)) ||
          skinNames.find((n) => n !== 'default') ||
          skinNames[0];
        skeleton.setSkinByName(preferred);
        skeleton.setSlotsToSetupPose();
        activeSkin = preferred;
      }

      const stateData = new S.AnimationStateData(skeletonData);
      stateData.defaultMix = 0.2;
      const animState = new S.AnimationState(stateData);

      const animations = (skeletonData.animations || []).map((a) => ({
        name: a.name,
        duration: a.duration,
      }));

      // 优先选择待机动画（idle / stand / loop），否则选第一个动画
      let activeAnimation = '';
      if (animations.length > 0) {
        const idle = animations.find((a) => /idle|stand|normal|loop/i.test(a.name)) || animations[0];
        animState.setAnimation(0, idle.name, this.loop);
        activeAnimation = idle.name;
      }

      animState.update(0);
      animState.apply(skeleton);
      this._updateSkeletonWorld(S, skeleton, 0);

      // 计算模型包围盒用于自动居中与缩放适配
      const offset = new S.Vector2();
      const size = new S.Vector2();
      skeleton.getBounds(offset, size, []);

      this.runtime = S;
      this.version = ver;
      this.context = managedCtx;
      this.renderer = renderer;
      this.atlas = atlas;
      this.textures = textures;
      this.skeleton = skeleton;
      this.state = animState;

      this.boundsOffset = {
        x: Number.isFinite(offset.x) ? offset.x : -300,
        y: Number.isFinite(offset.y) ? offset.y : -300,
      };
      this.boundsSize = {
        x: Number.isFinite(size.x) && size.x > 10 ? size.x : 800,
        y: Number.isFinite(size.y) && size.y > 10 ? size.y : 800,
      };

      this.resetView();

      return {
        version: ver,
        pma: this.pma,
        animations,
        activeAnimation,
        skins: skinNames,
        activeSkin,
      };
    }

    _updateSkeletonWorld(S, skeleton, dt) {
      if (typeof skeleton.update === 'function') {
        skeleton.update(dt);
      }
      if (S.Physics && typeof S.Physics.update !== 'undefined') {
        skeleton.updateWorldTransform(S.Physics.update);
      } else {
        skeleton.updateWorldTransform();
      }
    }

    _findTextureFile(files, pageName, atlasDir) {
      const targetLower = pageName.replace(/\\/g, '/').toLowerCase();
      const baseName = targetLower.split('/').pop();
      const expectedRel = atlasDir ? `${atlasDir}/${targetLower}`.toLowerCase() : targetLower;

      return (
        files.find((f) => (f.webkitRelativePath || '').toLowerCase() === expectedRel) ||
        files.find((f) => f.name.toLowerCase() === baseName) ||
        files.find((f) => f.name.toLowerCase().replace(/\.png\.bytes$/i, '.png') === baseName)
      );
    }

    _loadImageFromFile(file) {
      return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(url);
          resolve(img);
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error(`贴图解码失败：${file.name}`));
        };
        img.src = url;
      });
    }

    resetView() {
      this.zoomFactor = 1.0;
      this.offsetX = 0;
      this.offsetY = 0;
    }

    setAnimation(name, loop = this.loop) {
      if (!this.state || !this.skeleton) return;
      this.loop = loop;
      this.skeleton.setToSetupPose();
      this.state.setAnimation(0, name, loop);
    }

    setSkin(name) {
      if (!this.skeleton) return;
      this.skeleton.setSkinByName(name);
      this.skeleton.setSlotsToSetupPose();
    }

    startLoop() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.lastTime = performance.now();
      const tick = (now) => {
        if (!this.active) return;
        const dt = Math.min((now - this.lastTime) / 1000, 0.1);
        this.lastTime = now;
        this.renderFrame(this.playing ? dt * this.timeScale : 0);
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    renderFrame(dt = 0) {
      if (!this.gl || !this.renderer || !this.skeleton || !this.state || !this.runtime) return;
      this.resize();

      const gl = this.gl;
      const w = this.canvas.width;
      const h = this.canvas.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (dt > 0) {
        this.state.update(dt);
        this.state.apply(this.skeleton);
      }
      this._updateSkeletonWorld(this.runtime, this.skeleton, dt);

      // 计算居中相机视口（对含超大黑幕/特效外框的骨架自动限幅聚焦核心画幅）
      const bw = Math.max(this.boundsSize.x, 120);
      const bh = Math.max(this.boundsSize.y, 120);
      const centerX = this.boundsOffset.x + bw / 2;
      const centerY = this.boundsOffset.y + bh / 2;

      const refW = Math.min(bw, 2200);
      const refH = Math.min(bh, 1500);
      const entryScale = (this.currentEntry && this.currentEntry.scale) || 1.0;
      const isPortrait = h > w;
      const scaleByH = (h * (isPortrait ? 0.88 : 0.92)) / refH;
      const scaleByW = (w * (isPortrait ? 0.96 : 0.90)) / refW;
      const finalScale = Math.min(scaleByH, scaleByW) * entryScale * this.zoomFactor;

      const worldW = w / Math.max(finalScale, 0.01);
      const worldH = h / Math.max(finalScale, 0.01);

      this.skeleton.scaleX = this.flipX ? -1 : 1;
      this.skeleton.scaleY = 1;
      this.skeleton.x = 0;
      this.skeleton.y = 0;

      const cam = this.renderer.camera;
      cam.position.x = (this.flipX ? -centerX : centerX) - (this.offsetX * dpr) / Math.max(finalScale, 0.01);
      cam.position.y = centerY + (this.offsetY * dpr) / Math.max(finalScale, 0.01);
      cam.viewportWidth = worldW;
      cam.viewportHeight = worldH;
      cam.update();

      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      this.renderer.begin();
      this.renderer.drawSkeleton(this.skeleton, this.pma);
      this.renderer.end();
    }

    stop(releaseGpu = false) {
      this.active = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      if (releaseGpu) {
        this._disposeResources();
      }
      if (this.gl) {
        this.gl.clearColor(0, 0, 0, 0);
        this.gl.clear(this.gl.COLOR_BUFFER_BIT);
      }
    }

    _disposeResources() {
      this.textures.forEach((t) => {
        try {
          t.dispose();
        } catch (_) {}
      });
      this.textures = [];
      if (this.renderer) {
        try {
          this.renderer.dispose();
        } catch (_) {}
        this.renderer = null;
      }
      this.skeleton = null;
      this.state = null;
      this.atlas = null;
    }
  }

  window.SpineStageEngine = SpineStageEngine;
})();
