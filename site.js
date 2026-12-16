/* 案件の動き（土台の部品＋案件だけの動き）。ページ送りには触らない（swipe.js が担当。AGENTS.md 4）
 * 案件だけの動きは、この下に 2. 3. … と番号を足して書く。土台の部品（1.）は消さない・書き換えない
 */

/* 1. 数字のカウントアップ（土台の部品。v5 11/12。責任者決定「数字は基本カウントアップ」・sp-34。AGENTS.md 2.8）
 *    class="cu" を付けた要素の中の数字を、画面に見えたときに 0 から数え上げ、終わったら元の文字に戻す。
 *    HTML の文字はシートのまま（文言照合に影響しない）。画面から外れたら元の文字に戻し、また見えたら数え直す
 *    数えるもの：整数（「13,000」はカンマを付けたまま数える。「30万円」の 30 も数える）。範囲（13,000円～20,000円）は両端を同時に数える
 *    数えないもの（そのまま残す）：小数（1.5）・0 で始まる数字（05）・全角の数字
 *    style="--cd:1" で始まりを 0.65 秒ずつずらせる
 *    動きを減らす設定（prefers-reduced-motion）では数えない。自動操作のブラウザ（検査の道具。navigator.webdriver）でも数えない
 *    （検査が数えている途中の短い文字で測らないように。検査は最後の文字で測る）
 */
(() => {
  const els = document.querySelectorAll('.cu');
  if (!els.length || !('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.webdriver) return;
  const DUR = 1100, START = 300, STEP = 650;
  const NUM = /\d+(?:,\d{3})*(?:\.\d+)?/g;
  const fmt = (src, k) => src.replace(NUM, (m) => {
    if (m.includes('.') || /^0\d/.test(m)) return m;
    const v = Math.round(Number(m.replace(/,/g, '')) * k);
    return m.includes(',') ? v.toLocaleString('en-US') : String(v);
  });
  const texts = (el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const out = [];
    while (w.nextNode()) if (/\d/.test(w.currentNode.data)) out.push({ n: w.currentNode, orig: w.currentNode.data });
    return out;
  };
  const stop = (el) => {
    clearTimeout(el._cuT); cancelAnimationFrame(el._cuR);
    (el._cuN || []).forEach((x) => { x.n.data = x.orig; });
  };
  const run = (el) => {
    stop(el);
    const nodes = el._cuN || (el._cuN = texts(el));
    nodes.forEach((x) => { x.n.data = fmt(x.orig, 0); });
    const delay = START + STEP * (parseFloat(getComputedStyle(el).getPropertyValue('--cd')) || 0);
    el._cuT = setTimeout(() => {
      const t0 = performance.now();
      const tick = (t) => {
        const p = Math.min(1, Math.max(0, (t - t0) / DUR)), k = 1 - Math.pow(1 - p, 3);
        nodes.forEach((x) => { x.n.data = p < 1 ? fmt(x.orig, k) : x.orig; });
        if (p < 1) el._cuR = requestAnimationFrame(tick);
      };
      el._cuR = requestAnimationFrame(tick);
    }, delay);
  };
  const io = new IntersectionObserver((entries) => entries.forEach((en) => {
    const el = en.target;
    if (en.isIntersecting && !el._cuOn) { el._cuOn = true; run(el); }
    else if (!en.isIntersecting && el._cuOn) { el._cuOn = false; stop(el); }
  }), { threshold: 0.6 });
  els.forEach((el) => io.observe(el));
})();

/* 2. 見出しを1文字ずつに分ける（案件の動き。文字は変えない＝文言照合に影響しない）
 *    <wbr> で区切られたかたまりを .seg（折れない）に入れ、文字を .ch に包む。出方は style.css の ch-pop
 */
(() => {
  const split = (node, st) => {
    const out = document.createDocumentFragment();
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        [...n.data].forEach((c) => {
          if (!c.trim()) { out.appendChild(document.createTextNode(c)); return; }
          const s = document.createElement('span'); s.className = 'ch'; s.style.setProperty('--i', st.i++); s.textContent = c; out.appendChild(s);
        });
      } else if (n.nodeType === 1 && n.tagName !== 'WBR' && n.tagName !== 'BR') {
        const c = n.cloneNode(false); c.appendChild(split(n, st)); out.appendChild(c);
      } else out.appendChild(n.cloneNode(true));
    });
    return out;
  };
  document.querySelectorAll('.page .hd:not(.qh)').forEach((h) => {   /* 鍵括弧で始まる見出し（.qh）は字下げの決まりを保つため分けない */
    const st = { i: 0 }; const frag = document.createDocumentFragment();
    let seg = document.createElement('span'); seg.className = 'seg';
    const flush = () => { if (seg.childNodes.length) frag.appendChild(seg); seg = document.createElement('span'); seg.className = 'seg'; };
    [...h.childNodes].forEach((n) => {
      if (n.nodeType === 1 && (n.tagName === 'WBR' || n.tagName === 'BR')) { flush(); frag.appendChild(n.cloneNode(true)); return; }
      const holder = document.createElement('span'); holder.appendChild(n.cloneNode(true));
      seg.appendChild(split(holder, st));
    });
    flush(); h.textContent = ''; h.appendChild(frag);
  });
})();

/* 3. 背景を流れる大きな英字ときらめき（案件の動き）。ページの data-label から作る。飾りなので aria-hidden の .deco に入れる */
(() => {
  const STARS = [['4%', '13%', 'tw', '0s'], ['90%', '9%', 'tw tw--b', '0.8s'], ['93%', '55%', 'tw', '1.5s'], ['3%', '90%', 'tw tw--b', '0.4s']];
  document.querySelectorAll('.page[data-label]:not(.page--long)').forEach((pg, k) => {
    let deco = pg.querySelector('.deco');
    if (!deco) { deco = document.createElement('div'); deco.className = 'deco'; deco.setAttribute('aria-hidden', 'true'); pg.insertBefore(deco, pg.firstChild); }
    if (!pg.querySelector('.flow-en')) {
      const g = document.createElement('span'); g.className = 'ghost-en'; g.dataset.text = pg.dataset.label + '  ' + pg.dataset.label + '  ';
      g.style.setProperty('--gy', k % 2 ? '72%' : '14%'); deco.insertBefore(g, deco.firstChild);
    }
    const dark = pg.dataset.tone === 'dark';
    STARS.forEach(([x, y, cls, d]) => {
      const t = document.createElement('span'); t.className = dark ? 'tw tw--w' : cls;
      t.style.setProperty('--x', x); t.style.setProperty('--y', y); t.style.setProperty('--d', d); deco.appendChild(t);
    });
  });
})();
