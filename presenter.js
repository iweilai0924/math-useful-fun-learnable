/**
 * Numeracy Lab — Slide Presenter（自適應版）
 * 翻頁：←/→、空白、PageUp/Down、Home/End、點畫面左1/3 或右2/3、觸控左右滑。
 * 規劃模式（按 P）：投影片維持 16:9 置頂，規劃面板「往下展開」接在下方，往下捲才看完。
 *   面板內＝該頁對應的完整逐字原文（也就是上台念的稿）＋小設計條。
 *   原文存在每頁的 <aside class="plan-note">（永遠隱藏），由本檔複製進 #plan-panel。
 *   列印（出 PDF）時規劃層自動隱藏（見 base.css @media print）。
 * 總覽模式（按 O）：全部頁面縮圖格狀排列，點哪頁跳哪頁；Esc 或再按 O 關閉。
 * 安全線（按 g）：切換 .slide-frame 安全框紅虛線（驗收內容有無爆框）。
 * 隱藏頁（按 H）：把目前這一頁設成隱藏／取消隱藏。隱藏頁在播放時（→ ← 空白 點擊 滑動 Home End）會跳過；
 *   總覽（O）裡仍看得到（變淡、左上角標「隱藏中」），可以點進去，也可以直接按每格左上角的按鈕切換。
 *   狀態寫在該頁 <section> 的 data-hidden 屬性：用本機伺服器（開啟簡報.command）開的會立刻寫回 html 檔，
 *   直接開檔案時先記在這台電腦，按 E →「儲存」才寫回檔案。列印／出 PDF 時隱藏頁不印。
 * 動態開關（按 M）：一鍵關掉／打開所有進場動畫（在 <html> 加 .no-motion）。
 *   設定記在 localStorage，同一台電腦下次開任何一份簡報都沿用。
 *   若系統開了「減少動態效果」，預設就是關閉。
 */
(function () {
  const slides = Array.from(document.querySelectorAll('.slide'));
  if (!slides.length) return;
  const deck = document.querySelector('.deck');

  let current = 0;

  // Progress indicator
  const progress = document.createElement('div');
  progress.className = 'progress';
  document.body.appendChild(progress);

  // Mode hint（右上角小藥丸）
  const hint = document.createElement('div');
  hint.className = 'mode-hint';
  document.body.appendChild(hint);

  // 規劃面板（接在 .deck 之後，往下展開）
  const planPanel = document.createElement('div');
  planPanel.id = 'plan-panel';
  document.body.appendChild(planPanel);

  // 總覽層（按 O）
  const overview = document.createElement('div');
  overview.id = 'overview';
  overview.style.cssText = 'position:fixed;inset:0;background:rgba(0,75,36,.97);z-index:800;display:none;overflow-y:auto;padding:2vw;box-sizing:border-box;';
  document.body.appendChild(overview);

  function planOn() { return document.body.classList.contains('mode-plan'); }
  function overviewOn() { return overview.style.display !== 'none'; }

  // 動態開關（按 M）
  const MOTION_KEY = 'nl-deck-motion';
  function motionOff() { return document.documentElement.classList.contains('no-motion'); }
  function applyMotion(off) {
    document.documentElement.classList.toggle('no-motion', off);
    try { localStorage.setItem(MOTION_KEY, off ? 'off' : 'on'); } catch (e) {}
    updateHint();
  }
  function toggleMotion() { applyMotion(!motionOff()); }

  function updateHint() {
    hint.textContent = planOn()
      ? '規劃模式 · 按 P 收起'
      : '簡報模式 · P 規劃 · O 總覽 · H 隱藏這頁 · g 安全線 · M 動態：' + (motionOff() ? '關' : '開') + ' · E 編輯';
  }

  // ── 隱藏頁（按 H）──
  const HIDE_KEY = 'deck-hidden:' + location.pathname;
  const buildStamp = (document.querySelector('meta[name="deck-build"]') || {}).content || '';
  function isHidden(i) { return !!slides[i] && slides[i].hasAttribute('data-hidden'); }
  function hiddenList() { return slides.map(function (s, i) { return isHidden(i) ? i + 1 : 0; }).filter(Boolean); }
  // 從 from 往 dir（+1／-1）找下一張沒隱藏的頁；找不到回 -1
  function stepFrom(from, dir) { let i = from + dir; while (i >= 0 && i < slides.length && isHidden(i)) i += dir; return (i >= 0 && i < slides.length) ? i : -1; }
  let flashTimer = null;
  function flashHint(text) {
    hint.textContent = text; hint.classList.remove('mode-hint--hide');
    clearTimeout(flashTimer);
    flashTimer = setTimeout(function () { updateHint(); hint.classList.add('mode-hint--hide'); }, 2800);
  }
  function updateProgress() {
    progress.textContent = `${current + 1} / ${slides.length}` + (isHidden(current) ? ' · 隱藏頁' : '');
    progress.classList.toggle('progress--hidden', isHidden(current));
  }
  function storeHidden() { try { localStorage.setItem(HIDE_KEY, JSON.stringify({ build: buildStamp, n: slides.length, hidden: hiddenList() })); } catch (e) {} }
  function pushHidden(i, on) {
    storeHidden();
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;      // 直接開檔案：只記在這台電腦，按 E →「儲存」才寫回
    const fname = decodeURIComponent(location.pathname.replace(/^\/+/, ''));
    const later = '隱藏狀態先記在這台電腦；按 E →「儲存」可寫回檔案';
    fetch('/__hide?file=' + encodeURIComponent(fname), { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ index: i + 1, hidden: on, build: buildStamp, total: slides.length }) })
      .then(function (r) { return r.json().catch(function () { return null; }).then(function (d) { if (!(r.ok && d && d.ok)) flashHint((d && d.stale && d.error) || later); }); })
      .catch(function () { flashHint(later); });
  }
  function setHidden(i, on) {
    slides[i].toggleAttribute('data-hidden', on);
    updateProgress();
    flashHint('第 ' + (i + 1) + ' 頁' + (on ? '已隱藏：播放時會跳過（再按 H 取消）' : '取消隱藏'));
    pushHidden(i, on);
    if (overviewOn()) { const y = overview.scrollTop; buildOverview(); overview.scrollTop = y; }
  }

  function updatePlan() {
    const note = slides[current].querySelector('.plan-note');
    planPanel.innerHTML = note
      ? note.innerHTML
      : '<div class="plan-note__source"><b>對應原文</b>（此頁無規劃資料）</div>';
  }

  function show(index) {
    if (index < 0 || index >= slides.length) return;
    slides[current].classList.remove('active');
    current = index;
    slides[current].classList.add('active');
    syncLetterbox(slides[current]);
    updateProgress();
    window.location.hash = current + 1;
    updatePlan();
    if (planOn()) window.scrollTo(0, 0);   // 換頁時回到投影片頂端
  }

  // 全螢幕時 16:9 以外的上下（或左右）留白：跟著這一頁的底色（section 的 inline background），全幅／米白／深綠頁才不會露出白邊
  function syncLetterbox(slide) {
    if (slide && slide.classList.contains('probe-chapter')) { document.body.style.background = ''; document.documentElement.style.background = ''; return; }   // 章節頁：base.css 有左綠右米白的漸層規則
    var bleed = slide && slide.querySelector('img[data-bleed]');
    if (bleed) { applyBleed(slide, bleed); return; }
    var bg = (slide && slide.style && slide.style.background) || '';
    if (!bg) { try { bg = getComputedStyle(slide).backgroundColor; } catch (e) { bg = ''; } }
    if (!bg || bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent') bg = '#FFFFFF';
    document.body.style.background = bg;
    document.documentElement.style.background = bg;
  }
  // 全幅圖（img[data-bleed]）：把同一張圖用同樣的縮放與位置鋪在 body 上，16:9 以外的上下留白就會是圖的延伸而不是一條色帶
  function applyBleed(slide, img) {
    var bg = (slide.style && slide.style.background) || '#FFFFFF';
    var iw = img.naturalWidth, ih = img.naturalHeight;
    if (!iw || !ih) { document.body.style.background = bg; document.documentElement.style.background = bg; img.addEventListener('load', function () { if (slide.classList.contains('active')) applyBleed(slide, img); }, { once: true }); return; }
    var r = slide.getBoundingClientRect();
    var pos = (img.getAttribute('data-bleed') || '50 50').split(/[\s,]+/); var cx = parseFloat(pos[0]) / 100, cy = parseFloat(pos[1] || pos[0]) / 100;
    var s = Math.max(r.width / iw, r.height / ih), w = iw * s, h = ih * s;
    var ox = r.left + (r.width - w) * cx, oy = r.top + (r.height - h) * cy;
    var src = img.getAttribute('src');
    document.body.style.background = bg + ' url("' + src + '") no-repeat ' + ox.toFixed(1) + 'px ' + oy.toFixed(1) + 'px / ' + w.toFixed(1) + 'px ' + h.toFixed(1) + 'px';
    document.documentElement.style.background = bg;
  }
  window.addEventListener('resize', function () { var a = document.querySelector('.deck > .slide.active'); if (a) syncLetterbox(a); });
  function next() { const i = stepFrom(current, 1); if (i >= 0) show(i); }      // 跳過隱藏頁
  function prev() { const i = stepFrom(current, -1); if (i >= 0) show(i); }

  function togglePlan() {
    const on = !planOn();
    document.body.classList.toggle('mode-plan', on);
    document.documentElement.classList.toggle('mode-plan', on);
    updateHint();
    window.scrollTo(0, 0);
  }

  // --- 總覽：每次開啟時 clone 所有 slide 成縮圖（靜態快照），點擊跳頁 ---
  // 自適應版要點：.slide 用 container-query 單位（cqw），縮圖必須先把 clone 放進一個
  // 「100vw 寬、16:9」的 stage（讓 1cqw 重新等於 1vw，比例與真實舞台一致），再用
  // transform:scale() 把整個 stage 縮到 cell 大小。clone 不加 .active（避免觸發
  // body:has() 底色延伸 / 影響真實頁），改用 inline opacity:1 顯示。
  const OV_COLS = 4;
  const STAGE_W = 100;                       // vw：縮圖內部參考舞台寬（= 16:9 螢幕的舞台寬）
  function buildOverview() {
    overview.innerHTML = '';
    const grid = document.createElement('div');
    grid.style.cssText = `display:grid;grid-template-columns:repeat(${OV_COLS},1fr);gap:1.2vw;`;
    slides.forEach((s, i) => {
      const cellW = 100 / OV_COLS - 1.5;     // vw
      const cellH = cellW * 9 / 16;
      const factor = cellW / STAGE_W;
      const cell = document.createElement('div');
      cell.style.cssText = `position:relative;width:${cellW}vw;height:${cellH}vw;overflow:hidden;border-radius:.4vw;cursor:pointer;outline:${i === current ? '.25vw solid #E8FF3A' : '1px solid rgba(255,255,255,.25)'};background:#fff;`;
      const stage = document.createElement('div');
      stage.style.cssText = `position:absolute;top:0;left:0;width:${STAGE_W}vw;aspect-ratio:16/9;background:#fff;overflow:hidden;container-type:inline-size;transform:scale(${factor});transform-origin:top left;`;
      const clone = s.cloneNode(true);
      clone.classList.remove('active');   // 縮圖不可帶 active，否則觸發 body:has() 底色延伸、卡住整頁底色
      clone.style.cssText += ';opacity:1;pointer-events:none;transition:none;';
      stage.appendChild(clone);
      // 隱藏頁：縮圖變淡；每格左上角有按鈕可以直接切換（沒隱藏的頁，滑鼠移上去才出現「隱藏」）
      const hid = isHidden(i);
      if (hid) { stage.style.opacity = '.32'; stage.style.filter = 'grayscale(.5)'; }
      const hb = document.createElement('button');
      hb.type = 'button';
      hb.textContent = hid ? '隱藏中 · 點此顯示' : '隱藏';
      hb.style.cssText = 'position:absolute;left:.4vw;top:.35vw;z-index:6;font:700 .85vw "Noto Sans TC",sans-serif;border:0;border-radius:.3vw;padding:.2vw .6vw;cursor:pointer;transition:opacity .15s;'
        + (hid ? 'background:#E8FF3A;color:#1a1a1a;opacity:1;' : 'background:rgba(0,0,0,.62);color:#fff;opacity:0;');
      hb.addEventListener('click', function (e) { e.stopPropagation(); e.preventDefault(); setHidden(i, !isHidden(i)); });
      if (!hid) { cell.addEventListener('mouseenter', function () { hb.style.opacity = '1'; }); cell.addEventListener('mouseleave', function () { hb.style.opacity = '0'; }); }
      cell.appendChild(hb);
      const tag = document.createElement('div');
      tag.textContent = i + 1;
      tag.style.cssText = 'position:absolute;right:.4vw;bottom:.3vw;z-index:5;font:700 .9vw "Noto Sans TC",sans-serif;color:#fff;background:rgba(0,75,36,.85);border-radius:.3vw;padding:.05vw .45vw;';
      cell.appendChild(stage);
      cell.appendChild(tag);
      cell.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleOverview(false);
        show(i);
      });
      grid.appendChild(cell);
    });
    overview.appendChild(grid);
  }
  function toggleOverview(force) {
    const on = force !== undefined ? force : !overviewOn();
    if (on) buildOverview();
    overview.style.display = on ? 'block' : 'none';
  }

  // Keyboard
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && overviewOn()) { e.preventDefault(); toggleOverview(false); return; }
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown' || e.key === 'ArrowDown') {
      e.preventDefault();
      next();
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowUp') {
      e.preventDefault();
      prev();
    } else if (e.key === 'Home') {
      e.preventDefault();
      show(Math.max(0, stepFrom(-1, 1)));                 // 第一張沒隱藏的頁
    } else if (e.key === 'End') {
      e.preventDefault();
      const last = stepFrom(slides.length, -1); show(last >= 0 ? last : slides.length - 1);
    } else if ((e.key === 'h' || e.key === 'H') && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (e.target && e.target.closest && e.target.closest('input, textarea, [contenteditable="true"]')) return;   // 正在打字不算
      e.preventDefault();
      setHidden(current, !isHidden(current));             // 隱藏／取消隱藏目前這頁
    } else if (e.key === 'p' || e.key === 'P') {
      e.preventDefault();
      togglePlan();
    } else if (e.key === 'o' || e.key === 'O') {
      e.preventDefault();
      toggleOverview();
    } else if (e.key === 'g' || e.key === 'G') {
      e.preventDefault();
      if (deck) deck.classList.toggle('safe-guides');   // 切換內容安全區輔助線
    } else if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      toggleMotion();                                   // 切換進場動畫
    }
  });

  // Click 翻頁（左 1/3 上一頁、右 2/3 下一頁）。規劃/總覽模式停用點擊翻頁。
  document.addEventListener('click', function (e) {
    if (planOn() || overviewOn()) return;
    if (e.target.closest('a, button, input, textarea, #plan-panel, .plan-note')) return;
    if (e.clientX < window.innerWidth / 3) { prev(); } else { next(); }
  });

  // Touch swipe（規劃/總覽模式停用，讓使用者正常上下捲）
  let touchStartX = 0;
  document.addEventListener('touchstart', function (e) {
    touchStartX = e.changedTouches[0].clientX;
  });
  document.addEventListener('touchend', function (e) {
    if (planOn() || overviewOn()) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 50) { dx < 0 ? next() : prev(); }
  });

  // Init: 動態開關（記住的設定 > 系統「減少動態效果」偏好）
  let motionStored = null;
  try { motionStored = localStorage.getItem(MOTION_KEY); } catch (e) {}
  const prefersReduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.toggle('no-motion', motionStored ? motionStored === 'off' : !!prefersReduce);

  // Init: 這台電腦記著的隱藏狀態（同一次 build 才套用；檔案被重建過就作廢，以檔案為準）
  try {
    const hs = JSON.parse(localStorage.getItem(HIDE_KEY) || 'null');
    if (hs && hs.build === buildStamp && hs.n === slides.length && Array.isArray(hs.hidden)) slides.forEach(function (s, i) { s.toggleAttribute('data-hidden', hs.hidden.indexOf(i + 1) >= 0); });
    else if (hs) localStorage.removeItem(HIDE_KEY);
  } catch (e) {}

  // Init: check hash or start at slide 1（沒指定頁碼時從第一張沒隱藏的頁開始；網址指定的頁就算隱藏也照開）
  const hash = parseInt(window.location.hash.slice(1), 10);
  show(hash > 0 && hash <= slides.length ? hash - 1 : Math.max(0, stepFrom(-1, 1)));
  updatePlan();
  updateHint();
})();

/* ── 2026-09-13 升級（本 deck 專用）───────────────────────────────────────
 * 1. 右上角模式藥丸：開場 10 秒後自動淡出；按任何鍵會再顯示 3 秒；按鍵功能不受影響。
 * 2. 編輯模式（按 E）：頁面上所有文字點一下就能改；SVG 圖裡的字點一下會跳出小輸入框（Enter 確定）。
 *    改完自動重排：整塊文字刪掉 → 那個方塊收起來、色塊跟著縮、卡片列重新分配寬度，空出來的位置給圖／圖表（flex:1）；
 *    並標記「剩多少」：data-grow 元素依字數標 data-tier=s/m/l，卡片列標可見張數 data-n，版型 CSS 據此放大字級與內距（補回）。
 * 3. 自動進場動態（依功能）：骨架不動（標題、軸線、標籤、有框方塊、頁尾一開始就在），只動承載論點的東西——長條長出、折線畫出、圓點彈出、數字跑上去、卡片依序浮上、表格逐列、帶子最後淡上。
 *    任何元素可寫 data-anim="up|fade|pop|drop|slam|left|right|stamp|bar|bar-v|draw|draw-rev|in-y|count|rows|none" 指定；data-seq="1,2,3" 定順序；section data-anim="none" 整頁關；按 M 全域關。
 *    按一下揭曉：標了 data-reveal 的元素進頁時藏著，按 →（或點右邊）一次演出來，再按才翻頁；右下角頁碼旁的小點＝這頁還有一段。
 *    - 自動存在這台電腦的瀏覽器（localStorage），翻頁、重開都在。
 *    - 「儲存」＝下載 edits.json，放進 html/ 之後，build.py 重建時會嵌進簡報，換電腦也在。
 *    - 「下載整份 HTML」＝把目前畫面（含修改）另存成一份獨立檔。
 */
(function () {
  var hint = document.querySelector('.mode-hint');
  var hideTimer = null;
  function showHint(ms) {
    if (!hint) return;
    hint.classList.remove('mode-hint--hide');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function () { hint.classList.add('mode-hint--hide'); }, ms);
  }
  showHint(5000);
  document.addEventListener('keydown', function () { showHint(3000); });

  // ── 編輯模式 ──
  var STORE = 'deck-edits:' + location.pathname;
  var edits = {};
  var embRev = 0, embExtra = {};
  try { var emb = document.getElementById('deck-edits'); if (emb) { var ej = JSON.parse(emb.textContent || '{}'); edits = ej.edits || {}; embRev = parseInt(ej.rev, 10) || 0; Object.keys(ej).forEach(function (k) { if (['deck', 'saved', 'rev', 'edits'].indexOf(k) < 0) embExtra[k] = ej[k]; }); } } catch (e) {}   // 其他欄位（build 寫的鏡射清單等）存檔時原樣保留
  try { var loc = JSON.parse(localStorage.getItem(STORE) || '{}'); if ((parseInt(loc.__rev, 10) || 0) === embRev) Object.keys(loc).forEach(function (k) { if (k !== '__rev') edits[k] = loc[k]; }); else localStorage.removeItem(STORE); } catch (e) {}   // 檔案的 rev 變了＝頁面結構重做過，本機舊快取作廢

  function cleanHTML(s) {
    return String(s).replace(/\s+(?:data-eid|contenteditable|spellcheck)="[^"]*"/g, '')
      .replace(/\sclass="([^"]*)"/g, function (m, c) { var v = c.split(/\s+/).filter(function (x) { return x && ['is-editable','is-editable-svg','is-cleared','is-pending'].indexOf(x) < 0 && x.indexOf('anim-') !== 0; }).join(' '); return v ? ' class="' + v + '"' : ''; });
  }
  Object.keys(edits).forEach(function (k) { if (typeof edits[k] === 'string') edits[k] = cleanHTML(edits[k]); });
  function isBlank(s) { return /^(?:\s|<br\s*\/?>|&nbsp;)*$/i.test(String(s)); }
  var slides = Array.from(document.querySelectorAll('.deck > .slide'));
  var targets = [];
  setTimeout(function () { var a0 = document.querySelector('.deck > .slide.active'); if (a0 && typeof syncLetterbox === 'function') syncLetterbox(a0); }, 0);
  var svgTargets = [];
  var pristine = {};   // eid → build 出來的原始內容；儲存時寫回原始 DOM，修改只留在 deck-edits，重開時 eid 才不會位移
  slides.forEach(function (slide, si) {
    var k = 0;
    slide.querySelectorAll('*').forEach(function (el) {
      if (el.closest('svg') || el.closest('.plan-note') || el.hasAttribute('data-key')) return;
      if (el.classList.contains('page-label__num')) return;
      var hasText = Array.from(el.childNodes).some(function (n) { return n.nodeType === 3 && n.textContent.trim(); });
      if (!hasText) return;
      var id = (si + 1) + ':' + (k++);
      el.setAttribute('data-eid', id);
      targets.push(el);
      pristine[id] = el.innerHTML;
      if (edits[id] !== undefined) { el.innerHTML = edits[id]; el.classList.toggle('is-cleared', isBlank(edits[id])); }
    });
    // SVG 圖裡的字：<text>（沒有 tspan 的）與每個 <tspan> 各自一個目標，編號 "頁:sN"
    var j = 0;
    slide.querySelectorAll('svg text, svg tspan').forEach(function (el) {
      if (el.closest('.plan-note') || el.closest('symbol') || el.closest('defs')) return;
      if (el.tagName.toLowerCase() === 'text' && el.querySelector('tspan')) return;
      if (!el.textContent.trim()) return;
      var sid = (si + 1) + ':s' + (j++);
      el.setAttribute('data-eid', sid);
      svgTargets.push(el);
      pristine[sid] = el.textContent;
      if (edits[sid] !== undefined) { el.textContent = edits[sid]; el.classList.toggle('is-cleared', isBlank(edits[sid])); }
    });
  });


  // ── 自動重排（老師 2026-09-13 的規則）：文字方塊被整個刪掉 → 方塊拿掉、色塊縮小、剩下的空間給圖／圖表 ──
  function visibleText(el) {
    var s = '';
    Array.from(el.childNodes).forEach(function (n) {
      if (n.nodeType === 3) s += n.textContent;
      else if (n.nodeType === 1 && !n.classList.contains('is-cleared')) s += visibleText(n);
    });
    return s;
  }
  function specifiedCols(el) {
    // 從樣式表找出這個網格「寫的」欄寬（例如 "1fr auto 1fr"、"repeat(3,1fr)"），展開成 token；第一次算完記在 data-cols-orig
    if (el.hasAttribute('data-cols-orig')) { try { return JSON.parse(el.getAttribute('data-cols-orig')); } catch (e) {} }
    var val = el.hasAttribute('data-cols-auto') ? '' : (el.style.gridTemplateColumns || '');
    if (!val) {
      try {
        Array.from(document.styleSheets).forEach(function (ss) {
          var rules; try { rules = ss.cssRules; } catch (e) { return; }
          Array.from(rules || []).forEach(function (r) {
            if (r.style && r.style.gridTemplateColumns && r.selectorText && el.matches(r.selectorText)) val = r.style.gridTemplateColumns;
          });
        });
      } catch (e) {}
    }
    if (!val) return null;
    val = val.replace(/repeat\((\d+)\s*,\s*([^)]+)\)/g, function (m, n, x) { return Array(parseInt(n, 10) + 1).join(x.trim() + ' '); });
    var toks = val.trim().split(/\s+/).filter(Boolean);
    if (toks.length) el.setAttribute('data-cols-orig', JSON.stringify(toks));
    return toks.length ? toks : null;
  }
  function reflow(slide) {
    var frame = slide.querySelector('.slide-frame') || slide;
    // (a) 由下往上：所有字都被清掉、又沒有圖的容器，一起收起來（只處理因為清字才變空的）
    Array.from(frame.querySelectorAll('*')).reverse().forEach(function (el) {
      if (el.closest('svg') || el.closest('.plan-note') || el.matches('.slide-frame,.page-label,.brand-footer')) return;
      if (el.classList.contains('is-cleared') && !el.hasAttribute('data-auto-cleared')) return;
      var hasCleared = !!el.querySelector('.is-cleared');
      var hasMedia = !!el.querySelector('img,svg,video,canvas');
      var empty = hasCleared && !hasMedia && !visibleText(el).trim();
      if (empty) { el.classList.add('is-cleared'); el.setAttribute('data-auto-cleared', '1'); }
      else if (el.hasAttribute('data-auto-cleared')) { el.classList.remove('is-cleared'); el.removeAttribute('data-auto-cleared'); }
    });
    // (c) 補回：字刪少了、卡片變少了，版型要能把剩下的放大——這裡只「量」，放大的樣式由版型 CSS 針對 data-tier／data-n 定義
    //     data-grow 的元素：依可見文字字數標 data-tier="s|m|l"（≤30／≤90／更多）
    frame.querySelectorAll('[data-grow]').forEach(function (el) {
      var n = visibleText(el).replace(/\s+/g, '').length;
      el.setAttribute('data-tier', n <= 45 ? 's' : (n <= 100 ? 'm' : 'l'));
    });
    //     卡片列（grid／flex 的容器，原本 ≥2 個子項）：標可見子項數 data-n
    Array.from(frame.querySelectorAll('*')).forEach(function (g) {
      if (g.closest('svg')) return;
      var d = getComputedStyle(g).display; if (d !== 'grid' && d !== 'flex') return;
      var kids = Array.from(g.children); if (kids.length < 2) return;
      var vis = kids.filter(function (k) { return !k.classList.contains('is-cleared'); }).length;
      g.setAttribute('data-n', vis);
    });
    // (b) 網格（卡片排成一列）：有卡片收起來時，把它的欄位拿掉，剩下的卡片分掉寬度
    Array.from(frame.querySelectorAll('*')).forEach(function (g) {
      if (g.closest('svg') || getComputedStyle(g).display !== 'grid') return;
      var kids = Array.from(g.children); if (kids.length < 2) return;
      var toks = specifiedCols(g); if (!toks || toks.length !== kids.length) return;
      var keep = toks.filter(function (tk, i) { return !kids[i].classList.contains('is-cleared'); });
      if (keep.length === kids.length) { if (g.hasAttribute('data-cols-auto')) { g.style.gridTemplateColumns = ''; g.removeAttribute('data-cols-auto'); } }
      else { g.style.gridTemplateColumns = keep.join(' '); g.setAttribute('data-cols-auto', '1'); }
    });
  }
  var reflowTimers = new Map();   // 每頁各自 debounce，連續改不同頁不會漏掉
  function scheduleReflow(slide) { if (!slide) return; clearTimeout(reflowTimers.get(slide)); reflowTimers.set(slide, setTimeout(function () { reflow(slide); }, 120)); }

  // ── 自動進場動態 v2（依功能給動畫）──────────────────────────────────────
  //  作者可在任何元素寫 data-anim="up|fade|pop|drop|slam|left|right|stamp|bar|bar-v|draw|count|rows|stagger|none"，
  //  沒寫的由結構判斷：標題浮上 → 圖表（長條長出來、折線畫出來、圓點彈出、數字跑上去）→ 卡片依序浮上 → 帶子最後進來。
  //  <section data-anim="none"> 整頁關；按 M 全域關。
  var ANIM_CLASSES = ['anim-up','anim-fade','anim-pop','anim-drop','anim-slam','anim-left','anim-right','anim-stamp','anim-bar','anim-bar-v','anim-draw','anim-draw-rev','anim-in-y','anim-stagger','anim-rows','anim-count'];
  var SEQ_GAP = 0.38;   // data-seq 每一步相隔幾秒
  function tagged(el) { return el.hasAttribute('data-anim') || ANIM_CLASSES.some(function (c) { return el.classList.contains(c); }); }
  function setAnim(el, kind, delay, dur, force) {
    if (!kind || kind === 'none') return;
    if (!force && el.closest && el.closest('[data-reveal]')) {   // 按一下才揭曉：先記下計畫、藏起來
      el.setAttribute('data-anim-plan', kind + '|' + (delay == null ? 0 : delay) + '|' + (dur == null ? '' : dur));
      el.classList.add('is-pending');
      return;
    }
    if (kind === 'count') { el.classList.add('anim-count'); el.setAttribute('data-count', '1'); return; }
    if (kind === 'rows') { var tb = el.tagName === 'TABLE' ? (el.tBodies[0] || el) : el; tb.classList.add('anim-rows'); return; }
    if (kind === 'draw' || kind === 'draw-rev') {
      try { var len = el.getTotalLength ? el.getTotalLength() : 0; if (len) el.style.setProperty('--anim-draw-len', Math.ceil(len)); } catch (e) {}
    }
    el.classList.add('anim-' + kind);
    if (delay != null) el.style.setProperty('--anim-delay', Math.min(delay, 1.8).toFixed(2) + 's');   // 最晚 1.8 秒全部到齊
    if (dur != null) el.style.setProperty('--anim-dur', dur + 's');
  }
  function num(v) { var n = parseFloat(v); return isNaN(n) ? 0 : n; }
  // SVG 圖表：作者沒標的元素用形狀猜——長條／直條／折線／圓點／文字
  function svgRole(el) {
    // 只動「承載論點」的元素：長條、直條、折線／連線、圓點、填色形狀；骨架（底色大塊、有框方塊、軸線、文字）留在原位
    var tag = el.tagName.toLowerCase();
    var cs = getComputedStyle(el), fill = cs.fill, stroke = cs.stroke;
    var hasFill = fill && fill !== 'none' && fill !== 'rgba(0, 0, 0, 0)', hasStroke = stroke && stroke !== 'none' && stroke !== 'rgba(0, 0, 0, 0)';
    var dashed = el.hasAttribute('stroke-dasharray') || (cs.strokeDasharray && cs.strokeDasharray !== 'none');
    if (tag === 'rect') {
      var w = num(el.getAttribute('width')), h = num(el.getAttribute('height'));
      var boxed = (el.getAttribute('stroke') && el.getAttribute('stroke') !== 'none') || (el.hasAttribute('rx') && h > 28 && w > 140);
      if (boxed) return null;
      if (el.hasAttribute('rx') && num(el.getAttribute('rx')) >= h / 2 - 0.5) return null;   // 藥丸型標籤
      if (h > w && w <= 320) return 'bar-v';
      if (w > h * 1.5 && h <= 80) return 'bar';
      return null;
    }
    if (tag === 'circle' || tag === 'ellipse') {
      var r = num(el.getAttribute('r')) || Math.max(num(el.getAttribute('rx')), num(el.getAttribute('ry')));
      var vb = (el.ownerSVGElement && el.ownerSVGElement.viewBox && el.ownerSVGElement.viewBox.baseVal) || null;
      if (vb && vb.width && r * r * 3.14 > 0.2 * vb.width * vb.height) return null;   // 大底圓＝骨架
      return 'pop';
    }
    if (tag === 'polygon') return hasFill ? 'pop' : null;
    if (tag === 'polyline') return dashed ? null : 'draw';
    if (tag === 'line') return null;                      // 軸線、連接線＝骨架
    if (tag === 'path') {
      if (hasFill) return 'pop';                         // 填色形狀（圓餅塊）
      if (hasStroke) return dashed ? null : 'draw';      // 折線、連線
      return null;
    }
    return null;                                         // text／image／use：骨架
  }
  function markBarGroups(svg) {
    // 同一條基準線上、高度不同的幾根 rect ＝ 直條圖；同一左緣、寬度不同的 ＝ 橫條圖（比只看長寬比準）
    var rects = Array.from(svg.querySelectorAll('rect')).filter(function (r) { return !r.hasAttribute('data-anim') && !r.closest('defs,symbol,clipPath,mask'); });
    var byBottom = {}, byLeft = {};
    rects.forEach(function (r) {
      var x = num(r.getAttribute('x')), y = num(r.getAttribute('y')), w = num(r.getAttribute('width')), h = num(r.getAttribute('height'));
      if (!w || !h) return;
      var kb = Math.round((y + h) / 4), kl = Math.round(x / 4);
      (byBottom[kb] = byBottom[kb] || []).push([r, w, h]); (byLeft[kl] = byLeft[kl] || []).push([r, w, h]);
    });
    rects.forEach(function (a) { rects.forEach(function (b) { if (a === b) return;
      var ax = num(a.getAttribute('x')), aw = num(a.getAttribute('width')), ay = num(a.getAttribute('y')), ah = num(a.getAttribute('height'));
      var bx = num(b.getAttribute('x')), bw = num(b.getAttribute('width')), by = num(b.getAttribute('y')), bh = num(b.getAttribute('height'));
      if (Math.abs(ax - bx) < 1 && Math.abs(aw - bw) < 1 && Math.abs(ay + ah - by) < 2 && aw <= 320) { a.setAttribute('data-anim-auto', 'bar-v'); b.setAttribute('data-anim-auto', 'bar-v'); }
    }); });
    Object.keys(byBottom).forEach(function (k) { var g = byBottom[k]; if (g.length >= 2 && new Set(g.map(function (p) { return Math.round(p[2]); })).size >= 2 && g.every(function (p) { return p[1] <= 320; })) g.forEach(function (p) { p[0].setAttribute('data-anim-auto', 'bar-v'); }); });
    Object.keys(byLeft).forEach(function (k) { var g = byLeft[k]; if (g.length >= 2 && new Set(g.map(function (p) { return Math.round(p[1]); })).size >= 2 && g.every(function (p) { return p[2] <= 80 && !p[0].hasAttribute('data-anim-auto'); })) g.forEach(function (p) { p[0].setAttribute('data-anim-auto', 'bar'); }); });
  }
  function seqOf(el) {
    var s = el.closest('[data-seq]'); if (!s) return null;
    var v = parseFloat(s.getAttribute('data-seq')); return isNaN(v) ? null : v;
  }
  function kindOf(el) {
    if (el.hasAttribute('data-anim')) return el.getAttribute('data-anim');
    var g = el.closest('[data-anim]'); if (g && g !== el && g.tagName.toLowerCase() !== 'svg' && g.closest('svg')) return g.getAttribute('data-anim');
    var k = el.getAttribute('data-anim-auto') || svgRole(el);
    if (!k && (seqOf(el) != null || el.closest('[data-reveal]'))) k = 'fade';   // 在步驟群組／揭曉群組裡的骨架元素跟著群組一起出
    return k;
  }
  function bboxOf(el) { try { return el.getBBox(); } catch (e) { return null; } }
  function textAnchorPoint(el) {
    var x = num(el.getAttribute('x')), y = num(el.getAttribute('y'));
    var m = (el.getAttribute('transform') || '').match(/translate\(\s*([-\d.]+)[ ,]+([-\d.]+)/); if (m) { x += num(m[1]); y += num(m[2]); }
    var b = bboxOf(el); if (b) { y = b.y + b.height / 2; x = b.x + b.width / 2; }
    return [x, y];
  }
  function animSvg(svg, base) {
    // 順序：作者標的 data-seq（同一步一起出現）＞ 沒標的：形狀先、字跟著它所在的形狀
    markBarGroups(svg);
    var els = Array.from(svg.querySelectorAll('rect,circle,ellipse,line,polyline,polygon,path,text,image,use')).filter(function (el) {
      return !el.closest('defs,symbol,clipPath,mask') && !el.closest('[data-anim="none"]');
    });
    if (!els.length) return base;
    var hasSeq = !!svg.querySelector('[data-seq]');
    var items = els.map(function (el) { return { el: el, kind: kindOf(el), seq: seqOf(el), tag: el.tagName.toLowerCase() }; }).filter(function (it) { return it.kind && it.kind !== 'none'; });
    var shapes = items.filter(function (it) { return it.tag !== 'text'; }), texts = items.filter(function (it) { return it.tag === 'text'; });
    var end = base;
    if (hasSeq) {
      // 沒標的＝底圖（座標、軸線、底色），先出；標了的依步驟；同一步裡依 DOM 順序小小錯開
      var groups = {};
      items.forEach(function (it) { var k = it.seq == null ? 0 : it.seq; (groups[k] = groups[k] || []).push(it); });
      Object.keys(groups).map(Number).sort(function (a, b) { return a - b; }).forEach(function (k) {
        var g = groups[k], d0 = base + (k === 0 ? 0 : 0.15 + (k - 1) * SEQ_GAP), step = Math.min(0.1, 0.25 / g.length), d = d0;
        g.forEach(function (it) { setAnim(it.el, it.kind, d, it.kind.indexOf('draw') === 0 ? 0.8 : null); d += step; });
        end = Math.max(end, d + 0.3);
      });
      return end;
    }
    var d = base, step = Math.min(0.08, 1.1 / Math.max(1, shapes.length));   // 整張圖 1.1 秒內演完
    var placed = [];
    shapes.forEach(function (it) {
      setAnim(it.el, it.kind, d, it.kind.indexOf('draw') === 0 ? 0.9 : null);
      var b = (it.tag === 'rect' || it.tag === 'circle' || it.tag === 'ellipse' || it.tag === 'polygon') ? bboxOf(it.el) : null;
      if (b && b.width > 0 && b.height > 0) placed.push({ b: b, d: d, area: b.width * b.height });
      d += step;
    });
    var td = d + 0.12, tstep = Math.min(0.06, 0.6 / Math.max(1, texts.length));
    texts.forEach(function (it) {
      var p = textAnchorPoint(it.el), host = null;
      placed.forEach(function (s) { if (p[0] >= s.b.x && p[0] <= s.b.x + s.b.width && p[1] >= s.b.y && p[1] <= s.b.y + s.b.height && (!host || s.area < host.area)) host = s; });
      if (host) { setAnim(it.el, it.kind, host.d + 0.06); }        // 字跟著它所在的形狀
      else { setAnim(it.el, it.kind, td); td += tstep; }
    });
    return Math.max(td, d);
  }
  function animBlock(el, base) {
    // 回傳這個區塊「演完」大約在幾秒，讓下一個區塊接在後面
    var kind = el.getAttribute('data-anim');
    if (kind === 'none') return base;
    if (kind) { setAnim(el, kind, base); return base + 0.3; }
    if (tagged(el)) return base + 0.3;
    var tag = el.tagName.toLowerCase();
    if (tag === 'img' || tag === 'picture' || tag === 'video') { setAnim(el, 'fade', base); return base + 0.3; }
    if (tag === 'table') { setAnim(el, 'rows', base); return base + 0.12 * Math.min(12, el.rows.length); }
    if (tag === 'svg') return animSvg(el, base);
    var inner = el.querySelector('svg,table,img');
    if (inner && el.children.length === 1) { var ch = el.children[0]; if (ch.tagName.toLowerCase() === 'img') { setAnim(ch, 'fade', base); return base + 0.3; } if (ch.tagName.toLowerCase() === 'svg') return animSvg(ch, base); if (ch.tagName.toLowerCase() === 'table') { setAnim(ch, 'rows', base); return base + 0.12 * Math.min(12, ch.rows.length); } }
    var vis = Array.from(el.children).filter(function (c) { return !c.classList.contains('is-cleared') && c.tagName !== 'SCRIPT'; });
    var d = getComputedStyle(el).display;
    if (vis.length >= 2 && vis.length <= 10 && (d === 'grid' || d === 'flex')) {
      var dd = base, cstep = Math.min(0.11, 0.8 / vis.length);
      vis.forEach(function (c) {
        if (tagged(c)) { dd += cstep; return; }
        var only = c.children.length === 1 ? c.children[0] : null;
        var sv = only && only.tagName.toLowerCase() === 'svg' ? only : (c.tagName.toLowerCase() === 'svg' ? c : null);
        if (sv) { dd = animSvg(sv, dd); return; }            // 欄位裡只有一張圖表 → 圖表自己演
        setAnim(c, 'up', dd); dd += cstep;
      });
      return dd;
    }
    setAnim(el, 'up', base); return base + 0.25;
  }
  function autoAnim(slide) {
    if (slide.getAttribute('data-anim') === 'none') return;
    // 作者自己標的元素先套（任何層級）
    slide.querySelectorAll('[data-anim]').forEach(function (el) {
      if (el === slide || el.closest('svg') !== null && el.tagName.toLowerCase() !== 'svg') return;
      if (el.closest('.plan-note')) return;
      var k = el.getAttribute('data-anim'); if (k && k !== 'none' && k !== 'stagger') setAnim(el, k, null);
    });
    if (slide.classList.contains('probe-cover')) {
      var t0 = 0.1;
      slide.querySelectorAll(':scope > img').forEach(function (el) { if (!tagged(el)) setAnim(el, 'fade', 0.05, 0.9); });
      return;
    }
    if (slide.classList.contains('probe-chapter')) {
      var l = slide.querySelector('.probe-chapter__left'), r = slide.querySelector('.probe-chapter__right');
      if (l && !tagged(l)) { setAnim(l, 'left', 0); var badge = l.querySelector('.probe-chapter__num--stamp'); if (badge && !tagged(badge)) setAnim(badge, 'pop', 0.55); }
      if (r) { var sub = r.querySelector('.probe-chapter__sub'); if (sub && !tagged(sub)) setAnim(sub, 'up', 0.45); }
      return;
    }
    var frame = slide.querySelector('.slide-frame'); if (!frame) return;
    slide.querySelectorAll(':scope > img').forEach(function (el) { if (!tagged(el)) setAnim(el, 'fade', 0.05, 0.9); });
    var d = 0.05, bands = [];
    Array.from(frame.children).forEach(function (el) {
      if (el.classList.contains('is-cleared') || el.tagName === 'SCRIPT') return;
      if (el.classList.contains('hero') || el.matches('h1,h2') || el.classList.contains('foot') || el.classList.contains('cite') || el.classList.contains('srclink')) { d = Math.max(d, 0.15); return; }   // 標題與註解＝骨架，一開始就在
      if (el.classList.contains('msask')) { bands.push(el); return; }
      d = animBlock(el, d + 0.05);
    });
    Array.from(frame.querySelectorAll('[data-reveal]')).filter(function (el) { return !el.closest('svg'); }).forEach(function (el) {
      if (el.hasAttribute('data-anim-plan')) return;
      var inner = Array.from(el.querySelectorAll('[data-anim-plan]')), d0 = d + 0.05;
      inner.forEach(function (c) { var v = parseFloat((c.getAttribute('data-anim-plan') || '').split('|')[1]); if (!isNaN(v)) d0 = Math.min(d0, v); });
      setAnim(el, el.getAttribute('data-anim') || (inner.length ? 'fade' : 'up'), d0);   // 容器自己也藏著，揭曉時跟著淡入
    });
    var seqEls = Array.from(frame.querySelectorAll('[data-seq]')).filter(function (el) { return !el.closest('svg'); });
    if (seqEls.length) {
      var maxSeq = 0;
      seqEls.forEach(function (el) {
        var n = parseFloat(el.getAttribute('data-seq')) || 1, kind = el.getAttribute('data-anim') || 'up';
        ANIM_CLASSES.forEach(function (c) { el.classList.remove(c); });
        setAnim(el, kind, 0.2 + (n - 1) * SEQ_GAP); maxSeq = Math.max(maxSeq, n);
      });
      d = Math.max(d, 0.2 + maxSeq * SEQ_GAP);
    }
    bands.forEach(function (b) { if (!tagged(b)) setAnim(b, 'up', Math.min(d + 0.1, 2.2)); d += 0.12; });
    // KPI 數字跑上去：類名像 __n／__big／kpi 且內容是單一個數字的
    Array.from(frame.querySelectorAll('[class]')).filter(function (el) {
      return Array.from(el.classList).some(function (c) { return /__(n|num|big|val)(--[\w-]+)?$/.test(c) || /kpi__(n|v|num|val)$/.test(c); });
    }).forEach(function (el) {
      if (tagged(el) || el.closest('svg,table')) return;
      if (countable(el)) setAnim(el, 'count');
    });
  }
  // ── 數字跑上去（count-up）：元素文字是「前綴＋數字＋後綴」時，翻到那一頁從 0 跑到該數字 ──
  var NUM_RE = /^([^\d]*?)(\d[\d,]*(?:\.\d+)?)([^\d]*)$/;
  function countable(el) {
    var t = el.textContent.trim(); var m = NUM_RE.exec(t); if (!m) return false;
    if (num(m[2].replace(/,/g, '')) < 2) return false;
    return Array.from(el.children).every(function (c) { return c.tagName === 'SMALL' || c.tagName === 'SPAN' || c.tagName === 'B'; });
  }
  function firstNumNode(el) {
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) { if (/\d/.test(n.textContent)) return n; }
    return null;
  }
  function runCount(el) {
    var node = firstNumNode(el); if (!node) return;
    var orig = node.__orig !== undefined ? node.__orig : (node.__orig = node.textContent);
    var m = /(\d[\d,]*(?:\.\d+)?)/.exec(orig); if (!m) return;
    var target = num(m[1].replace(/,/g, '')), commas = m[1].indexOf(',') >= 0, dec = (m[1].split('.')[1] || '').length;
    var dur = 900, wait = 0, a = el;
    while (a && a.nodeType === 1 && !a.classList.contains('slide')) { var dv = parseFloat(a.style.getPropertyValue('--anim-delay')); if (!isNaN(dv)) { wait = Math.max(wait, dv * 1000); } a = a.parentNode; }
    function fmt(v) { var s = v.toFixed(dec); if (commas) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ','); return s; }
    if (document.documentElement.classList.contains('no-motion')) { node.textContent = orig; return; }
    node.textContent = orig.replace(m[1], fmt(0));
    var t0 = performance.now() + wait;
    function step(now) {
      if (now < t0) { requestAnimationFrame(step); return; }
      var k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      node.textContent = orig.replace(m[1], fmt(target * e));
      if (k < 1) requestAnimationFrame(step); else node.textContent = orig;
    }
    requestAnimationFrame(step);
  }
  function finishCounts() { document.querySelectorAll('.anim-count').forEach(function (el) { var n = firstNumNode(el); if (n && n.__orig !== undefined) n.textContent = n.__orig; }); }
  var countObs = new MutationObserver(function (muts) {
    muts.forEach(function (m) {
      var s = m.target; if (!(s.classList && s.classList.contains('slide') && s.classList.contains('active'))) return;
      if (s.__countDone === s.className) return;
      setTimeout(function () { s.querySelectorAll('.anim-count').forEach(function (c) { if (!c.closest('.is-pending')) runCount(c); }); }, 250);
    });
  });
  document.querySelectorAll('.deck > .slide').forEach(function (s) { countObs.observe(s, { attributes: true, attributeFilter: ['class'] }); });
  setTimeout(function () { var a = document.querySelector('.deck > .slide.active'); if (a) a.querySelectorAll('.anim-count').forEach(function (c) { if (!c.closest('.is-pending')) runCount(c); }); }, 400);

  // 套完修改後：每頁重排＋自動動畫（要放在上面所有 var 定義之後）
  slides.forEach(function (slide) { reflow(slide); autoAnim(slide); });

  // ── 按一下揭曉（老師 2026-09-14）：有 data-reveal 的頁，進頁＝骨架＋現況；按 →（或點右邊）一次把論點演完；再按才翻頁 ──
  function pendingIn(slide) { return slide ? Array.from(slide.querySelectorAll('.is-pending')) : []; }
  function activeSlide() { return document.querySelector('.deck > .slide.active'); }
  function revealDot() {
    var pr = document.querySelector('.progress'); if (!pr) return;
    var s = activeSlide(), has = s && pendingIn(s).length > 0, dot = pr.querySelector('.reveal-dot');
    if (has && !dot) { dot = document.createElement('span'); dot.className = 'reveal-dot'; dot.title = '這頁還有一段：按 → 揭曉'; pr.appendChild(dot); }
    if (!has && dot) dot.remove();
  }
  function reveal(slide) {
    var els = pendingIn(slide); if (!els.length) return false;
    var plans = els.map(function (el) { var p = (el.getAttribute('data-anim-plan') || 'up|0|').split('|'); return { el: el, kind: p[0], delay: parseFloat(p[1]) || 0, dur: p[2] ? parseFloat(p[2]) : null }; });
    var d0 = Math.min.apply(null, plans.map(function (p) { return p.delay; }));
    // 帶子（小結／原則）排在最後：等這次揭曉的其他動畫都跑完再出來
    var DUR = { bar: 0.75, 'bar-v': 0.7, 'bar-w': 0.6, draw: 0.9, 'draw-rev': 0.9, up: 0.5, fade: 0.6, pop: 0.45, drop: 0.35, slam: 0.3, left: 0.5, right: 0.5, stamp: 0.45, 'in-y': 0.5, count: 0.9 };
    var isBand = function (el) { return el.classList && el.classList.contains('msask'); };
    var endOthers = 0;
    plans.forEach(function (p) { if (!isBand(p.el) && !(p.el.closest && p.el.closest('.msask'))) endOthers = Math.max(endOthers, p.delay - d0 + 0.05 + (p.dur || DUR[p.kind] || 0.5)); });
    plans.forEach(function (p) {
      var delay = p.delay - d0 + 0.05;
      if (isBand(p.el) || (p.el.closest && p.el.closest('.msask'))) delay = Math.max(delay, endOthers + 0.1);
      p.el.classList.remove('is-pending'); setAnim(p.el, p.kind, delay, p.dur, true);
    });
    plans.forEach(function (p) { if (p.kind === 'count') runCount(p.el); else if (p.el.querySelectorAll) p.el.querySelectorAll('.anim-count').forEach(function (c) { if (c.hasAttribute('data-anim-plan')) runCount(c); }); });
    setTimeout(revealDot, 0);
    return true;
  }
  function resetReveal(slide) {
    slide.querySelectorAll('[data-anim-plan]').forEach(function (el) {
      ANIM_CLASSES.forEach(function (c) { el.classList.remove(c); });
      ['--anim-delay', '--anim-dur', '--anim-draw-len'].forEach(function (v) { el.style.removeProperty(v); });
      el.classList.add('is-pending');
    });
  }
  function navBlocked() { return document.documentElement.classList.contains('plan-on') || document.body.classList.contains('overview-on') || document.querySelector('#overview.is-on, .overview.is-on, body.overview'); }
  document.addEventListener('keydown', function (e) {
    if (on) return;                                                   // 編輯模式不攔
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown' || e.key === 'ArrowDown') {
      var s = activeSlide(); if (s && pendingIn(s).length && reveal(s)) { e.preventDefault(); e.stopPropagation(); }
    }
  }, true);
  document.addEventListener('click', function (e) {
    if (on) return;
    if (e.target.closest('a, button, input, textarea, #plan-panel, .plan-note, #edit-bar, #overview')) return;
    if (e.clientX < window.innerWidth / 3) return;
    var s = activeSlide(); if (s && pendingIn(s).length && reveal(s)) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  new MutationObserver(function (muts) {
    muts.forEach(function (m) { var s = m.target; if (!(s.classList && s.classList.contains('slide'))) return; if (!s.classList.contains('active')) setTimeout(function () { if (!s.classList.contains('active')) resetReveal(s); }, 450); });   // 等淡出（.4s）跑完再重設
    revealDot();
  }).observe(document.querySelector('.deck') || document.body, { attributes: true, attributeFilter: ['class'], subtree: true });
  setTimeout(revealDot, 300);

  var on = false;
  var bar = document.createElement('div');
  bar.id = 'edit-bar';
  bar.innerHTML = '<span class="edit-bar__l">編輯模式</span><span class="edit-bar__t">點文字直接改（圖裡的字也可以）</span>' +
    '<button type="button" data-act="save">儲存</button>' +
    '<span class="edit-bar__s" id="edit-status"></span>' +
    '<button type="button" data-act="html">另存一份</button>' +
    '<button type="button" data-act="reset">清除本機修改</button>' +
    '<button type="button" data-act="close">關閉（E）</button>';
  document.body.appendChild(bar);
  ['keydown', 'keyup', 'keypress', 'click', 'mousedown'].forEach(function (t) { bar.addEventListener(t, function (ev) { ev.stopPropagation(); }); });

  function persist() { try { var o = {}; Object.keys(edits).forEach(function (k) { o[k] = edits[k]; }); o.__rev = embRev; localStorage.setItem(STORE, JSON.stringify(o)); } catch (e) {} }
  function download(name, text, type) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/plain;charset=utf-8' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function setEdit(state) {
    on = state;
    document.documentElement.classList.toggle('edit-on', on);
    targets.forEach(function (el) {
      if (on) { el.setAttribute('contenteditable', 'true'); el.setAttribute('spellcheck', 'false'); el.classList.add('is-editable'); }
      else { el.removeAttribute('contenteditable'); el.removeAttribute('spellcheck'); el.classList.remove('is-editable'); }
    });
    svgTargets.forEach(function (el) { el.classList.toggle('is-editable-svg', on); });
    if (!on) closeSvgBox(false);
  }
  // ── SVG 圖裡的字：點一下跳出一個小輸入框，Enter 確定、Esc 取消、點別處也確定 ──
  var svgBox = null, svgBoxEl = null;
  function closeSvgBox(commit) {
    if (!svgBox) return;
    var box = svgBox, el = svgBoxEl; svgBox = null; svgBoxEl = null;
    if (commit && el) {
      var v = box.value;
      if (v !== el.textContent) { el.textContent = v; edits[el.getAttribute('data-eid')] = v; el.classList.toggle('is-cleared', isBlank(v)); persist(); scheduleReflow(el.closest('.slide')); }
    }
    box.remove();
  }
  function openSvgBox(el) {
    closeSvgBox(true);
    var r = el.getBoundingClientRect();
    var box = document.createElement('input');
    box.type = 'text'; box.id = 'svg-edit-box'; box.value = el.textContent; box.setAttribute('spellcheck', 'false');
    var fs = Math.max(12, Math.round(r.height * 0.78));
    box.style.cssText = 'position:fixed;z-index:950;left:' + Math.max(0, r.left - 6) + 'px;top:' + Math.max(0, r.top - 4) + 'px;' +
      'min-width:' + Math.max(120, r.width + 40) + 'px;height:' + (r.height + 8) + 'px;font-size:' + fs + 'px;';
    ['keydown', 'keyup', 'keypress', 'click', 'mousedown'].forEach(function (t) { box.addEventListener(t, function (ev) { ev.stopPropagation(); }); });
    box.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); closeSvgBox(true); }
      else if (ev.key === 'Escape') { ev.preventDefault(); closeSvgBox(false); }
    });
    box.addEventListener('blur', function () { setTimeout(function () { if (svgBox === box) closeSvgBox(true); }, 0); });
    document.body.appendChild(box); svgBox = box; svgBoxEl = el;
    box.focus(); box.select();
  }
  svgTargets.forEach(function (el) {
    el.addEventListener('mousedown', function (ev) { if (on) ev.stopPropagation(); });
    el.addEventListener('click', function (ev) { if (!on) return; ev.stopPropagation(); ev.preventDefault(); openSvgBox(el); });
  });
  targets.forEach(function (el) {
    ['keydown', 'keyup', 'keypress', 'click', 'mousedown'].forEach(function (t) {
      el.addEventListener(t, function (ev) { if (on) ev.stopPropagation(); });
    });
    el.addEventListener('input', function () { if (!on) return; var v = cleanHTML(el.innerHTML); edits[el.getAttribute('data-eid')] = v; el.classList.toggle('is-cleared', isBlank(v)); persist(); scheduleReflow(el.closest('.slide')); });
  });
  // ── 直接寫回這份檔案（Chrome File System Access API；第一次會跳一次檔案視窗選這份 html，之後不再問）──
  function serialize() {
    closeSvgBox(true); finishCounts();
    var wasOn = on; if (wasOn) setEdit(false);
    var root = document.documentElement.cloneNode(true);
    root.classList.remove('edit-on');
    var eb = root.querySelector('#edit-bar'); if (eb) eb.remove();
    var ov = root.querySelector('#overview'); if (ov) ov.remove();
    var pp = root.querySelector('#plan-panel'); if (pp) pp.remove();
    var pr = root.querySelector('.progress'); if (pr) pr.remove();
    var mh = root.querySelector('.mode-hint'); if (mh) mh.remove();
    root.querySelectorAll('[contenteditable="true"][data-eid]').forEach(function (el) { el.removeAttribute('contenteditable'); el.removeAttribute('spellcheck'); });
    root.querySelectorAll('.is-editable').forEach(function (el) { el.classList.remove('is-editable'); if (!el.getAttribute('class')) el.removeAttribute('class'); });
    root.querySelectorAll('.is-editable-svg').forEach(function (el) { el.classList.remove('is-editable-svg'); if (!el.getAttribute('class')) el.removeAttribute('class'); });
    root.querySelectorAll('.is-cleared').forEach(function (el) { el.classList.remove('is-cleared'); if (!el.getAttribute('class')) el.removeAttribute('class'); });
    root.querySelectorAll('.is-pending,[data-anim-plan]').forEach(function (el) { el.classList.remove('is-pending'); el.removeAttribute('data-anim-plan'); if (!el.getAttribute('class')) el.removeAttribute('class'); });
    root.querySelectorAll('[data-auto-cleared]').forEach(function (el) { el.removeAttribute('data-auto-cleared'); });
    root.querySelectorAll('[data-cols-auto]').forEach(function (el) { el.style.gridTemplateColumns = ''; el.removeAttribute('data-cols-auto'); if (!el.getAttribute('style')) el.removeAttribute('style'); });
    root.querySelectorAll('[data-cols-orig]').forEach(function (el) { el.removeAttribute('data-cols-orig'); });
    root.querySelectorAll('[data-tier],[data-n]').forEach(function (el) { el.removeAttribute('data-tier'); el.removeAttribute('data-n'); });
    root.querySelectorAll(ANIM_CLASSES.map(function (c) { return '.' + c; }).join(',')).forEach(function (el) {
      if (el.hasAttribute('data-anim') && el.closest('svg') === null && false) return;
      ANIM_CLASSES.forEach(function (c) { el.classList.remove(c); }); el.removeAttribute('data-count'); el.removeAttribute('data-anim-auto');
      ['--anim-delay', '--anim-dur', '--anim-draw-len'].forEach(function (v) { el.style.removeProperty(v); });
      if (!el.getAttribute('class')) el.removeAttribute('class'); if (!el.getAttribute('style')) el.removeAttribute('style');
    });
    var sb = root.querySelector('#svg-edit-box'); if (sb) sb.remove();
    root.querySelectorAll('.slide.active').forEach(function (el) { el.classList.remove('active'); });
    // 存檔寫回原始內容（修改另存在 deck-edits），這樣重開時元素順序跟 build 一致、eid 不會位移
    Array.from(root.querySelectorAll('[data-eid]')).forEach(function (el) {
      var id = el.getAttribute('data-eid');
      if (pristine[id] !== undefined) { if (id.indexOf(':s') > 0) el.textContent = pristine[id]; else el.innerHTML = pristine[id]; }
    });
    root.querySelectorAll('[data-eid]').forEach(function (el) { el.removeAttribute('data-eid'); });
    var tag = root.querySelector('#deck-edits');
    if (!tag) { tag = document.createElement('script'); tag.id = 'deck-edits'; tag.type = 'application/json'; }
    // deck-edits 必須排在載入 presenter.js 的 <script> 之前：presenter.js 一載入就讀它，排在後面＝重開檔時還沒解析到，修改只剩 localStorage 撐著
    var loader = Array.from(root.querySelectorAll('script[src]')).filter(function (s) { return /(^|\/)presenter[\w.-]*\.js([?#].*)?$/.test(s.getAttribute('src') || ''); })[0];
    if (loader && loader.parentNode) loader.parentNode.insertBefore(tag, loader);
    else if (!tag.parentNode) root.querySelector('body').appendChild(tag);
    var payload = { deck: document.title, saved: new Date().toISOString(), rev: embRev, edits: edits };
    Object.keys(embExtra).forEach(function (k) { payload[k] = embExtra[k]; });
    tag.textContent = JSON.stringify(payload, null, 1).replace(/<\/script/g, '<\\/script');
    if (wasOn) setEdit(true);
    return '<!DOCTYPE html>\n' + root.outerHTML;
  }
  var status = bar.querySelector('#edit-status');
  function setStatus(t, bad) { if (status) { status.textContent = t; status.classList.toggle('is-bad', !!bad); } }
  var DB = 'deck-edit-fs', KEY = 'handle:' + location.pathname;
  function idb(mode, fn) {
    return new Promise(function (res, rej) {
      var q = indexedDB.open(DB, 1);
      q.onupgradeneeded = function () { q.result.createObjectStore('h'); };
      q.onerror = function () { rej(q.error); };
      q.onsuccess = function () {
        var tx = q.result.transaction('h', mode); var st = tx.objectStore('h'); var r = fn(st);
        tx.oncomplete = function () { res(r && r.result); }; tx.onerror = function () { rej(tx.error); };
      };
    });
  }
  var fileHandle = null;
  async function getHandle() {
    if (fileHandle) return fileHandle;
    try { fileHandle = await idb('readonly', function (st) { return st.get(KEY); }); } catch (e) {}
    if (fileHandle) {
      var perm = await fileHandle.queryPermission({ mode: 'readwrite' });
      if (perm !== 'granted') perm = await fileHandle.requestPermission({ mode: 'readwrite' });
      if (perm === 'granted') return fileHandle;
      fileHandle = null;
    }
    var name = decodeURIComponent(location.pathname.split('/').pop() || 'deck.html');
    fileHandle = await window.showSaveFilePicker({ suggestedName: name, types: [{ description: 'HTML', accept: { 'text/html': ['.html'] } }] });
    try { await idb('readwrite', function (st) { return st.put(fileHandle, KEY); }); } catch (e) {}
    return fileHandle;
  }
  async function saveToFile() {
    var hm = function () {
      var t = new Date();
      return t.getHours() + ':' + String(t.getMinutes()).padStart(2, '0');
    };
    var fallback = function () {
      download((document.title || 'deck').replace(/[\\/:*?"<>|]/g, '_') + '_edited.html', serialize(), 'text/html;charset=utf-8');
    };

    // ── 走本機伺服器（用「開啟簡報.command」開的）：直接 POST 回去，零對話框 ──
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      var fname = decodeURIComponent(location.pathname.replace(/^\/+/, ''));   // 相對伺服器根目錄的路徑（可含 decks/ 子資料夾）；空字串＝伺服器預設開的那份
      try {
        setStatus('儲存中…');
        // 先確認磁碟上的檔案跟這個分頁是同一次 build（AI 重建過就不能蓋回去）
        var myStamp = (document.querySelector('meta[name="deck-build"]') || {}).content || '';
        try {
          var bq = await fetch('/__build?file=' + encodeURIComponent(fname), { cache: 'no-store' });
          var bj = await bq.json();
          if (myStamp && bj && bj.build && bj.build !== myStamp) { setStatus('檔案已被重建，請重新整理後再儲存（你改的字會留在這台電腦）', true); return; }
        } catch (e0) {}
        var res = await fetch('/save?file=' + encodeURIComponent(fname), {
          method: 'POST',
          headers: { 'Content-Type': 'text/html;charset=utf-8' },
          body: serialize()
        });
        var data = null;
        try { data = await res.json(); } catch (e2) {}
        if (res.ok && data && data.ok) { setStatus('已儲存 ' + (data.saved || hm())); return; }
        if (res.status === 409 && data && data.stale) { setStatus(data.error, true); return; }   // 舊分頁：不蓋、不下載
        throw new Error((data && data.error) || ('HTTP ' + res.status));
      } catch (e) {
        setStatus('寫檔失敗，改用「另存一份」', true);
        fallback();
        return;
      }
    }

    // ── 直接用檔案開的（file:）：沿用 Chrome 的檔案存取流程，第一次要選檔 ──
    if (!window.showSaveFilePicker) {
      setStatus('這個瀏覽器不能直接寫檔，改用「另存一份」', true);
      fallback();
      return;
    }
    try {
      setStatus('儲存中…（用「開啟簡報.command」開，就不用選檔）');
      var h = await getHandle();
      var w = await h.createWritable();
      await w.write(serialize()); await w.close();
      setStatus('已儲存 ' + hm());
    } catch (e) {
      if (e && e.name === 'AbortError') { setStatus('已取消'); return; }
      setStatus('寫檔失敗，改用「另存一份」', true);
      fallback();
    }
  }
  var resetArmed = false;
  bar.addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    var act = b.getAttribute('data-act');
    if (act === 'close') setEdit(false);
    if (act === 'save') saveToFile();
    if (act === 'html') download((document.title || 'deck').replace(/[\\/:*?"<>|]/g, '_') + '_edited.html', serialize(), 'text/html;charset=utf-8');
    if (act === 'reset') {
      if (!resetArmed) { resetArmed = true; b.textContent = '再按一次確認清除'; setTimeout(function () { resetArmed = false; b.textContent = '清除本機修改'; }, 3000); return; }
      try { localStorage.removeItem(STORE); } catch (e) {}
      location.reload();
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'e' || e.key === 'E') { e.preventDefault(); setEdit(!on); }
  });
})();

/* ── 按一下逐步（.stepclick）導覽與重設（老師 2026-10-14）──
   1. 回到一頁時，這頁的逐步互動全部重設，可以重新按（離開後就重設）。
   2. → ／空白鍵／PageDown／點右邊：這頁還有沒出來的步驟時，先出下一步，全部出完才翻頁。
   3. ← ／PageUp／點左邊：這頁已經出過步驟時，先退回上一步，退到最前面才回上一頁。
   支援兩種寫法：單步（onclick 加 is-done）與多步（data-n＋data-k＋s1…sN）。
   也一併重設 .optbtn 選答（is-ans）與 .rvz 揭曉（is-open）。 */
(function () {
  if (window.__stepNav) return; window.__stepNav = true;
  function editing() { var r = document.documentElement; return r.classList.contains('edit-on') || r.classList.contains('plan-on') || document.body.classList.contains('overview-on'); }
  function active() { return document.querySelector('.deck > .slide.active'); }
  function steps(slide) { return slide ? Array.from(slide.querySelectorAll('.stepclick')) : []; }
  function total(el) { return +el.dataset.n || 1; }
  function done(el) { return +el.dataset.k || (el.classList.contains('is-done') ? total(el) : 0); }
  function syncSlide(slide) {
    var all = steps(slide), fin = all.length && all.every(function (el) { return done(el) >= total(el); });
    if (slide.classList.contains('is-stepdone') !== !!fin) slide.classList.toggle('is-stepdone', !!fin);
  }
  function forward(slide) {
    var el = steps(slide).find(function (x) { return done(x) < total(x); });
    if (!el) return false;
    el.click();                                   // 交給這個元件自己的 onclick（動畫、class 都照原本的寫法）
    return true;
  }
  function back(slide) {
    var el = steps(slide).reverse().find(function (x) { return done(x) > 0; });
    if (!el) return false;
    var k = done(el);
    if (el.dataset.n) {
      el.classList.remove('s' + k);
      k -= 1;
      if (k > 0) el.dataset.k = k; else delete el.dataset.k;
    }
    else k = 0;
    if (k < total(el)) el.classList.remove('is-done');
    syncSlide(slide);
    return true;
  }
  function reset(slide) {
    steps(slide).forEach(function (el) {
      Array.from(el.classList).forEach(function (c) { if (/^s\d+$/.test(c)) el.classList.remove(c); });
      if (el.classList.contains('is-done')) el.classList.remove('is-done'); delete el.dataset.k;
    });
    if (slide.classList.contains('is-stepdone')) slide.classList.remove('is-stepdone');
    slide.querySelectorAll('.is-ans').forEach(function (el) { el.classList.remove('is-ans'); });
    slide.querySelectorAll('.is-open').forEach(function (el) { el.classList.remove('is-open'); });
  }
  window.stepNav = { forward: forward, back: back, reset: reset };

  document.addEventListener('keydown', function (e) {
    if (editing() || e.altKey || e.ctrlKey || e.metaKey) return;
    var s = active(); if (!s) return;
    if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown' || e.key === 'ArrowDown') {
      if (forward(s)) { e.preventDefault(); e.stopImmediatePropagation(); }
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'ArrowUp') {
      if (back(s)) { e.preventDefault(); e.stopImmediatePropagation(); }
    }
  }, true);
  document.addEventListener('click', function (e) {
    if (editing()) return;
    if (e.target.closest('a, button, input, textarea, #plan-panel, .plan-note, #edit-bar, #overview, .stepclick, .optbtn, .rvz__cover')) return;
    var s = active(); if (!s) return;
    var ok = e.clientX < window.innerWidth / 3 ? back(s) : forward(s);
    if (ok) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  // 離開一頁就重設（等淡出跑完），回來時是乾淨的初始狀態。只在「active → 非 active」那一刻觸發。
  document.querySelectorAll('.deck > .slide').forEach(function (s) {
    new MutationObserver(function (muts) {
      var left = muts.some(function (m) { return /(^|\s)active(\s|$)/.test(m.oldValue || '') && !s.classList.contains('active'); });
      if (left) setTimeout(function () { if (!s.classList.contains('active')) reset(s); }, 450);
    }).observe(s, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  });
})();

/* ── 簡報者模式 speaker（patch_speaker.py）開始 ── 2026-12-13 加：播放時另開視窗看逐字稿（像投影片軟體的簡報者檢視畫面）
 * 這段的原始檔是 present-pipeline-v1/speaker.js；patch_speaker.py 把它塞進（或更新）各 kit 的 presenter.js。
 *
 * 用法：播放時按 S → 另開一個「簡報者視窗」（拖到筆電螢幕上），投影幕那個視窗照常全螢幕播放。
 *   簡報者視窗：左上＝目前這頁、右上＝下一頁、下方＝這頁的講者備註（字可放大縮小）、上方＝頁碼／計時／時鐘。
 *   兩邊同步：在任一個視窗按簡報筆／方向鍵／空白，兩邊一起前進後退（揭曉步驟、隱藏頁、慢鏡頭都照主視窗的規則）。
 *   備註來源：每頁 <aside class="plan-note"> 裡的 .plan-note__source（只顯示這一塊，不顯示 plan-note__meta 的製作註記）；
 *   開頭的 <b>講者備註</b>／<b>逐字講稿</b> 這類標籤會拿掉。沒有就顯示「這頁沒有講者備註」。
 * 同步用 BroadcastChannel（同一台電腦、同一個瀏覽器）；簡報者視窗網址＝原網址加 ?speaker。
 */
(function () {
  if (window.__speakerKit) return; window.__speakerKit = true;
  var CH = 'deck-speaker:' + location.pathname;
  var bc = ('BroadcastChannel' in window) ? new BroadcastChannel(CH) : null;
  var isSpeaker = /[?&]speaker\b/.test(location.search);
  function slidesAll() { return Array.prototype.slice.call(document.querySelectorAll('.deck > .slide')); }
  function activeIndex() { var s = slidesAll(); for (var i = 0; i < s.length; i++) if (s[i].classList.contains('active')) return i; return 0; }

  /* ───────── 主視窗（投影幕）───────── */
  if (!isSpeaker) {
    if (!bc) return;
    var last = -1;
    function announce(force) {
      var i = activeIndex(); if (!force && i === last) return; last = i;
      bc.postMessage({ type: 'slide', i: i, n: slidesAll().length });
    }
    new MutationObserver(function () { announce(false); })
      .observe(document.querySelector('.deck') || document.body, { attributes: true, attributeFilter: ['class'], subtree: true });
    bc.onmessage = function (e) {
      var m = e.data || {};
      if (m.type === 'hello') announce(true);
      if (m.type === 'key') {   // 簡報者視窗按的鍵：在主視窗重播一次，照主視窗的規則（揭曉、隱藏頁…）前進後退
        document.dispatchEvent(new KeyboardEvent('keydown', { key: m.key, code: m.code || '', bubbles: true, cancelable: true }));
        document.dispatchEvent(new KeyboardEvent('keyup', { key: m.key, code: m.code || '', bubbles: true, cancelable: true }));
      }
      if (m.type === 'goto') {
        var cur = activeIndex(), tgt = m.i;
        if (tgt === cur) return;
        location.hash = '#' + (tgt + 1);
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      }
    };
    document.addEventListener('keydown', function (e) {
      if (e.isTrusted === false) return;
      if ((e.key === 's' || e.key === 'S') && !e.metaKey && !e.ctrlKey && !e.altKey &&
          !document.documentElement.classList.contains('edit-on') && !(e.target && e.target.isContentEditable)) {
        e.preventDefault();
        var url = location.href.split('#')[0]; url += (url.indexOf('?') >= 0 ? '&' : '?') + 'speaker';
        var w = window.open(url + '#' + (activeIndex() + 1), 'deck-speaker', 'width=1280,height=800');
        if (w) w.focus();
      }
    }, true);
    return;
  }

  /* ───────── 簡報者視窗 ───────── */
  var css = '' +
    'html.speaker-mode,html.speaker-mode body{background:#1f2420!important;overflow:hidden;}' +
    'html.speaker-mode .deck,html.speaker-mode .progress,html.speaker-mode #edit-bar,html.speaker-mode .mode-hint,html.speaker-mode #plan-panel,html.speaker-mode #overview{display:none!important;}' +
    '.spk{position:fixed;inset:0;display:grid;grid-template-columns:1.55fr 1fr;grid-template-rows:auto auto 1fr;gap:14px;padding:14px 18px 18px;color:#eef2ea;font-family:"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;box-sizing:border-box;}' +
    '.spk__bar{grid-column:1/3;display:flex;align-items:center;gap:22px;font-size:20px;}' +
    '.spk__page{font-weight:700;font-variant-numeric:tabular-nums;}' +
    '.spk__timer{font-size:30px;font-weight:700;font-variant-numeric:tabular-nums;color:#c9e7a3;}' +
    '.spk__clock{opacity:.65;font-variant-numeric:tabular-nums;}' +
    '.spk__sp{flex:1;}' +
    '.spk button{font:inherit;font-size:15px;color:#eef2ea;background:#323a33;border:1px solid #4a554b;border-radius:8px;padding:6px 12px;cursor:pointer;}' +
    '.spk button:hover{background:#3d473e;}' +
    '.spk__lab{font-size:14px;letter-spacing:.08em;opacity:.6;margin:0 0 6px;}' +
    '.spk__stage{position:relative;width:100%;aspect-ratio:16/9;overflow:hidden;border-radius:6px;background:#fff;container-type:inline-size;}' +
    '.spk__stage > .slide{opacity:1!important;pointer-events:none!important;position:absolute;inset:0;}' +
    '.spk__stage .plan-note{display:none!important;}' +
    '.spk__cur{grid-column:1;grid-row:2;}' +
    '.spk__next{grid-column:2;grid-row:2;align-self:start;}' +
    '.spk__next .spk__stage{opacity:.92;}' +
    '.spk__end{display:flex;align-items:center;justify-content:center;aspect-ratio:16/9;border:1px dashed #4a554b;border-radius:6px;opacity:.6;}' +
    '.spk__notes{grid-column:1/3;grid-row:3;min-height:0;overflow:auto;background:#272d28;border-radius:8px;padding:16px 22px;line-height:1.75;}' +
    '.spk__notes .spk__txt{font-size:var(--spk-fs,26px);}' +
    '.spk__notes .spk__none{opacity:.5;}' +
    '.spk__hidden[hidden]{display:none!important;}' +
    '.spk__hidden{display:inline-block;margin-left:10px;padding:2px 8px;border-radius:6px;background:#6b5a1e;font-size:14px;}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  document.documentElement.classList.add('speaker-mode');
  document.title = '簡報者｜' + document.title;

  var ui = document.createElement('div'); ui.className = 'spk';
  ui.innerHTML =
    '<div class="spk__bar"><span class="spk__page"></span><span class="spk__hidden" hidden>隱藏頁</span>' +
    '<span class="spk__timer">00:00</span><button type="button" data-a="pause">暫停</button><button type="button" data-a="reset">歸零</button>' +
    '<span class="spk__sp"></span><span class="spk__clock"></span>' +
    '<button type="button" data-a="fs-">字 −</button><button type="button" data-a="fs+">字 ＋</button></div>' +
    '<div class="spk__cur"><div class="spk__lab">目前這頁</div><div class="spk__stage" data-k="cur"></div></div>' +
    '<div class="spk__next"><div class="spk__lab">下一頁</div><div class="spk__stage" data-k="next"></div></div>' +
    '<div class="spk__notes"><div class="spk__lab">講者備註</div><div class="spk__txt"></div></div>';
  document.body.appendChild(ui);

  var FS_KEY = 'deck-speaker-fs', fs = 26;
  try { fs = +localStorage.getItem(FS_KEY) || 26; } catch (e) {}
  function setFs(v) { fs = Math.max(16, Math.min(48, v)); ui.style.setProperty('--spk-fs', fs + 'px'); try { localStorage.setItem(FS_KEY, fs); } catch (e) {} }
  setFs(fs);

  var t0 = Date.now(), paused = false, pausedAt = 0;
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function tick() {
    var ms = (paused ? pausedAt : Date.now()) - t0, s = Math.floor(ms / 1000);
    ui.querySelector('.spk__timer').textContent = (s >= 3600 ? Math.floor(s / 3600) + ':' : '') + pad(Math.floor(s / 60) % 60) + ':' + pad(s % 60);
    var d = new Date(); ui.querySelector('.spk__clock').textContent = pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  setInterval(tick, 500); tick();

  ui.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; e.stopPropagation();
    var a = b.getAttribute('data-a');
    if (a === 'reset') { t0 = Date.now(); pausedAt = t0; }
    if (a === 'pause') { if (paused) { t0 += Date.now() - pausedAt; paused = false; b.textContent = '暫停'; } else { pausedAt = Date.now(); paused = true; b.textContent = '繼續'; } }
    if (a === 'fs+') setFs(fs + 2);
    if (a === 'fs-') setFs(fs - 2);
    tick();
  }, true);

  function snapshot(slide, box) {
    box.innerHTML = '';
    if (!slide) return;
    var c = slide.cloneNode(true);
    c.classList.remove('active'); c.removeAttribute('id');
    c.querySelectorAll('.is-pending').forEach(function (el) { el.classList.remove('is-pending'); });   // 目前頁：揭曉的內容先全部看得到
    c.querySelectorAll('script').forEach(function (el) { el.remove(); });
    c.querySelectorAll('[id]').forEach(function (el) { el.removeAttribute('id'); });
    box.appendChild(c);
  }
  function notesOf(slide) {
    var src = slide && slide.querySelector('.plan-note .plan-note__source');
    if (!src) return '';
    var c = src.cloneNode(true);
    var b = c.querySelector('b');
    if (b && /講者備註|逐字講稿|講述要點|對應原文|講稿/.test(b.textContent) && c.firstChild === b) b.remove();
    var html = c.innerHTML.replace(/^\s*(<br\s*\/?>\s*)+/, '').trim();
    if (!c.textContent.replace(/[（）()\s]/g, '').length || /^（?(原檔)?無講者備註|^（?新頁，無講者備註/.test(c.textContent.trim())) return '';
    return html;
  }
  function render(i) {
    var s = slidesAll(); if (!s.length) return;
    i = Math.max(0, Math.min(s.length - 1, i));
    var nxt = -1; for (var j = i + 1; j < s.length; j++) if (!s[j].hasAttribute('data-hidden')) { nxt = j; break; }
    ui.querySelector('.spk__page').textContent = '第 ' + (i + 1) + ' / ' + s.length + ' 頁';
    ui.querySelector('.spk__hidden').hidden = !s[i].hasAttribute('data-hidden');
    snapshot(s[i], ui.querySelector('[data-k="cur"]'));
    var nb = ui.querySelector('[data-k="next"]');
    if (nxt >= 0) { nb.className = 'spk__stage'; snapshot(s[nxt], nb); } else { nb.className = 'spk__end'; nb.innerHTML = '最後一頁了'; }
    var n = notesOf(s[i]), t = ui.querySelector('.spk__txt');
    t.innerHTML = n || '<span class="spk__none">這頁沒有講者備註</span>';
    ui.querySelector('.spk__notes').scrollTop = 0;
  }

  // 鍵盤：翻頁鍵轉給主視窗（主視窗決定揭曉／隱藏頁），自己不翻
  var NAV = { ArrowRight: 1, ArrowLeft: 1, ArrowDown: 1, ArrowUp: 1, PageDown: 1, PageUp: 1, ' ': 1, Home: 1, End: 1 };
  window.addEventListener('keydown', function (e) {
    if (NAV[e.key]) { e.preventDefault(); e.stopImmediatePropagation(); if (bc) bc.postMessage({ type: 'key', key: e.key, code: e.code }); return; }
    if (e.key === '+' || e.key === '=') { setFs(fs + 2); e.stopImmediatePropagation(); return; }
    if (e.key === '-') { setFs(fs - 2); e.stopImmediatePropagation(); return; }
    e.stopImmediatePropagation();   // 其他鍵（E、H、O…）在簡報者視窗不作用，免得誤觸
  }, true);
  window.addEventListener('click', function (e) { if (!e.target.closest('.spk button')) { e.stopImmediatePropagation(); } }, true);

  var start = parseInt((location.hash || '#1').slice(1), 10) - 1 || 0;
  render(start);
  if (bc) {
    bc.onmessage = function (e) { var m = e.data || {}; if (m.type === 'slide') render(m.i); };
    bc.postMessage({ type: 'hello' });
  }
})();
/* ── 簡報者模式 speaker 結束 ── */

/* 簡報筆：點過嵌入影片後焦點回到簡報（patch_clicker.py） */
(function () {
  window.addEventListener('blur', function () {
    setTimeout(function () {
      var a = document.activeElement;
      if (a && a.tagName === 'IFRAME' && /youtube|youtu\.be|vimeo|player|drive\.google/i.test(a.getAttribute('src') || '')) {
        a.blur(); window.focus();
      }
    }, 0);
  });
})();

/* ── 鏡頭感 camera（patch_camera.py）開始 ── 2026-12-13 加
 * 這段的原始檔是 present-pipeline-v1/camera.js；各套 kit 的 presenter.js 由 patch_camera.py 塞進來（改原始檔後重跑即可同步）。
 *
 * 把 <img> 包進 <div class="cam" …>，圖片就有鏡頭效果。三種用法：
 *   1. 只要慢推鏡：<div class="cam"><img …></div>
 *      進頁後圖片極慢地推近（約 20 秒推 5%），像紀錄片。
 *   2. 按一下放大局部：<div class="cam" data-cam="49,33,3,聖母百花大教堂的圓頂|87,89,3|50,50,1"><img …></div>
 *      按簡報筆（→ ↓ 空白 PageDown）或點右邊，鏡頭推到下一站、四周變暗；全部走完再按才翻頁；← 退一站；離頁自動重設。
 *   3. 自動放大（不用按）：同 2，再加 data-cam-auto
 *      進頁後自己一站一站走。data-cam-auto="2.5"＝每站停 2.5 秒（預設 2.5）；只寫一站就是「進頁後慢慢推到那裡停住」。
 *
 * data-cam：每站用「|」隔開，一站寫「橫向位置%, 縱向位置%, 放大倍數, 說明字」（說明字可省略）。
 *   位置＝要看的那一點在原圖的百分比（左上角 0,0；右下角 100,100）；最後一站寫 50,50,1 就是退回全景。
 * 其他選項：data-cam-speed="3"＝鏡頭移動秒數（預設：按一下 1.6 秒、自動 3 秒）；data-cam-delay="1"＝自動模式進頁後等幾秒才開始（預設 0.8）；
 *   data-cam-drift="off"＝不要慢推鏡。
 * 框的大小：.cam 會撐滿原本 img 的位置；要固定大小就給 .cam 寫 height＋aspect-ratio（例：height:calc(26*var(--u));aspect-ratio:2800/1317）。
 * 按 M 關動態時：慢推鏡停掉、鏡頭瞬間切換。列印／PDF 一律印全景。
 */
(function () {
  if (window.__camKit) return; window.__camKit = true;

  var css = '' +
    '.cam{position:relative;overflow:hidden;}' +
    '.cam__drift{width:100%;height:100%;transform-origin:50% 50%;}' +
    '.slide.active .cam:not([data-cam-drift="off"]) .cam__drift{animation:camDrift 20s ease-out both;}' +
    '@keyframes camDrift{from{transform:scale(1)}to{transform:scale(1.05)}}' +
    '.cam img{display:block;width:100%;height:100%;object-fit:cover;transform-origin:0 0;' +
      'transition:transform var(--cam-speed,1.6s) cubic-bezier(.65,0,.35,1);will-change:transform;}' +
    '.cam::after{content:"";position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity 1.2s ease;' +
      'background:radial-gradient(ellipse 46% 52% at 50% 50%,rgba(0,0,0,0) 55%,rgba(20,16,10,.55) 100%);}' +
    '.cam.is-zoomed::after{opacity:1;}' +
    '.cam__cap{position:absolute;left:calc(1.4*var(--u,1vw));bottom:calc(1.4*var(--u,1vw));max-width:80%;' +
      'padding:calc(.5*var(--u,1vw)) calc(1.1*var(--u,1vw));border-radius:999px;background:rgba(0,75,36,.92);color:#fff;' +
      'font-size:calc(1.6*var(--u,1vw));font-weight:700;line-height:1.3;opacity:0;transform:translateY(8px);' +
      'visibility:hidden;transition:opacity .5s ease,transform .5s ease,visibility 0s linear .5s;pointer-events:none;}' +
    '.cam__cap.is-on{opacity:1;transform:none;visibility:visible;transition-delay:calc(var(--cam-speed,1.6s) * .7);}' +
    '.cam.stepclick{cursor:zoom-in;}' +
    'html.no-motion .cam__drift{animation:none!important}html.no-motion .cam img{transition-duration:.01s}' +
    '@media print{.cam img{transform:none!important}.cam__drift{animation:none!important}.cam__cap{display:none}.cam::after{opacity:0}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function parse(el) {
    var t = (el.getAttribute('data-cam') || '').trim(); if (!t) return [];
    return t.split('|').map(function (x) {
      var p = x.split(','); return { x: +p[0], y: +p[1], s: +p[2] || 1, cap: p.slice(3).join(',').trim() };
    }).filter(function (o) { return !isNaN(o.x) && !isNaN(o.y); });
  }
  function stopFromClass(el) {
    var k = 0; el.classList.forEach(function (c) { var m = /^s(\d+)$/.exec(c); if (m) k = Math.max(k, +m[1]); }); return k;
  }
  function apply(el, k) {
    var stops = el.__stops, img = el.querySelector('img'); if (!img) return;
    var o = k ? stops[k - 1] : { x: 50, y: 50, s: 1 };
    var s = Math.max(1, o.s), half = 50 / s;
    var fx = Math.min(100 - half, Math.max(half, o.x)), fy = Math.min(100 - half, Math.max(half, o.y));
    // 以左上角為原點放大 s 倍，再平移讓 (fx,fy) 落在框的正中央；靠邊的點會停在圖的邊緣、不露出空白
    img.style.transform = 'translate(' + (50 - fx * s) + '%,' + (50 - fy * s) + '%) scale(' + s + ')';
    if (el.classList.contains('is-zoomed') !== (s > 1.01)) el.classList.toggle('is-zoomed', s > 1.01);
    el.__caps.forEach(function (c, i) { c.classList.toggle('is-on', i === k - 1 && !!stops[i].cap); });
  }
  function num(el, attr, dflt) { var v = parseFloat(el.getAttribute(attr)); return isNaN(v) ? dflt : v; }

  document.querySelectorAll('.cam').forEach(function (el) {
    var img = el.querySelector('img'); if (!img) return;
    if (!img.parentNode.classList.contains('cam__drift')) {
      var d = document.createElement('div'); d.className = 'cam__drift';
      img.parentNode.insertBefore(d, img); d.appendChild(img);
    }
    var stops = parse(el); el.__stops = stops;
    el.__caps = stops.map(function (o) {
      var c = document.createElement('div'); c.className = 'cam__cap'; c.textContent = o.cap; el.appendChild(c); return c;
    });
    if (!stops.length) return;                                   // 只有慢推鏡
    var auto = el.hasAttribute('data-cam-auto');
    el.style.setProperty('--cam-speed', num(el, 'data-cam-speed', auto ? 3 : 1.6) + 's');

    if (!auto) {                                                 // 按一下放大：交給 presenter 的 .stepclick 導覽（前進、後退、離頁重設）
      el.setAttribute('data-n', stops.length);
      el.classList.add('stepclick');
      el.addEventListener('click', function (e) {
        if (document.documentElement.classList.contains('edit-on')) return;
        var k = +el.dataset.k || 0; if (k >= stops.length) return;
        k += 1; el.dataset.k = k; el.classList.add('s' + k);
        if (k >= stops.length) el.classList.add('is-done');
        e.stopPropagation();
      });
      new MutationObserver(function () { apply(el, stopFromClass(el)); }).observe(el, { attributes: true, attributeFilter: ['class'] });
      apply(el, 0);
      return;
    }

    // 自動放大：進頁就自己走，離頁重設
    var slide = el.closest('.slide'), timers = [];
    var hold = num(el, 'data-cam-auto', 2.5), speed = num(el, 'data-cam-speed', 3), delay = num(el, 'data-cam-delay', 0.8);
    function clear() { timers.forEach(clearTimeout); timers = []; }
    function play() {
      clear(); apply(el, 0);
      var t = delay;
      stops.forEach(function (_, i) {
        timers.push(setTimeout(function () { apply(el, i + 1); }, t * 1000));
        t += speed + hold;
      });
    }
    apply(el, 0);
    if (!slide) { play(); return; }
    var wasOn = slide.classList.contains('active');
    if (wasOn) play();
    new MutationObserver(function () {
      var on = slide.classList.contains('active'); if (on === wasOn) return; wasOn = on;
      if (on) play(); else { clear(); setTimeout(function () { if (!slide.classList.contains('active')) apply(el, 0); }, 450); }
    }).observe(slide, { attributes: true, attributeFilter: ['class'] });
  });
})();
/* ── 鏡頭感 camera 結束 ── */
