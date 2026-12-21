"use strict";
// 小偷之家 · 界面语言（中文 / English）：文本片段词典 + DOM/Canvas 自动翻译 + 可切换
(function () {
  const TH = (window.TH = window.TH || {});
  const DICT = window.TH_I18N_EN || {};
  const LANG_KEY = "thief_house_lang";
  const MARK = "⟦EXPR⟧";
  const CJK = /[\u4e00-\u9fff]/;
  let lang = "zh";
  try {
    const s = localStorage.getItem(LANG_KEY);
    if (s === "en" || s === "zh") lang = s;
  } catch (e) {}

  function norm(s) {
    return String(s).replace(/\s+/g, " ").trim();
  }
  function escRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  const exact = Object.create(null);
  const patterns = [];
  const phrases = [];
  const MARK_RE = /⟦EXPR⟧/g;
  Object.keys(DICT).forEach((raw) => {
    const key = norm(raw),
      val = String(DICT[raw]);
    if (!key) return;
    if (key.indexOf(MARK) < 0) {
      exact[key] = val;
      if (key.length >= 2) phrases.push([key, val]);
    } else {
      const parts = key.split(MARK);
      let re = null;
      try {
        re = new RegExp("^" + parts.map(escRe).join("([\\s\\S]+?)") + "$");
      } catch (e) {
        re = null;
      }
      if (re)
        patterns.push({
          key: key,
          re: re,
          val: val,
          n: parts.length - 1,
          len: key.replace(MARK_RE, "").length,
        });
    }
  });
  patterns.sort((a, b) => b.len - a.len);
  phrases.sort((a, b) => b[0].length - a[0].length);

  function fillMarkers(val, groups) {
    let i = 0;
    // 捕获到的动态片段也走一遍翻译：技能名、作物名这类词只在词典里出现一次，
    // 拼句时若原样塞回去，英文模式下会留下中文碎片
    const out = val.replace(MARK_RE, (m) =>
      i < groups.length ? translateStr(groups[i++]) : "",
    );
    return out;
  }

  function translateStr(s) {
    if (lang !== "en" || typeof s !== "string" || !CJK.test(s)) return s;
    const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const lead = m[1],
      core = m[2],
      trail = m[3];
    const k = norm(core);
    if (exact[k] !== undefined) return lead + exact[k] + trail;
    for (let i = 0; i < patterns.length; i++) {
      const p = patterns[i];
      const mt = p.re.exec(k);
      if (mt) {
        const groups = [];
        for (let j = 0; j < p.n; j++) groups.push(mt[j + 1]);
        return lead + fillMarkers(p.val, groups) + trail;
      }
    }
    let out = core;
    for (let i = 0; i < phrases.length; i++) {
      const zh = phrases[i][0];
      if (out.indexOf(zh) >= 0) out = out.split(zh).join(phrases[i][1]);
    }
    return lead + out + trail;
  }

  // ---------------- Canvas 文字（3D 招牌 / 小地图 / 画布游戏） ----------------
  if (
    window.CanvasRenderingContext2D &&
    !CanvasRenderingContext2D.prototype.__thI18n
  ) {
    const proto = CanvasRenderingContext2D.prototype;
    const origFill = proto.fillText;
    proto.fillText = function (text, x, y, maxWidth) {
      if (lang === "en" && typeof text === "string" && CJK.test(text)) {
        text = translateStr(text);
        try {
          const cw = this.canvas ? this.canvas.width : 0;
          if (cw && !maxWidth) {
            const tw = this.measureText(text).width;
            if (tw > cw - 18) maxWidth = Math.max(40, cw - 18);
          }
        } catch (e) {
          /* 忽略 */
        }
      }
      if (maxWidth !== undefined)
        return origFill.call(this, text, x, y, maxWidth);
      return origFill.call(this, text, x, y);
    };
    const origStroke = proto.strokeText;
    proto.strokeText = function (text, x, y, maxWidth) {
      if (lang === "en" && typeof text === "string" && CJK.test(text))
        text = translateStr(text);
      if (maxWidth !== undefined)
        return origStroke.call(this, text, x, y, maxWidth);
      return origStroke.call(this, text, x, y);
    };
    proto.__thI18n = true;
  }

  // 静态 CanvasTexture 招牌在切换语言时重绘
  const redrawers = [];
  function onCanvasRedraw(fn) {
    if (typeof fn === "function") redrawers.push(fn);
  }

  // ---------------- DOM 文本 / 属性自动翻译 ----------------
  // input 不在排除列表里：输入框没有子文本节点，翻译器只会动 placeholder 等属性，
  // 用户已经输入的 value 永远不会被翻译
  const SKIP =
    "script,style,noscript,textarea,select,option,.no-i18n,[data-no-i18n],.br-name b,.br-ava,.title-houses";
  const textRec = new WeakMap();
  const attrRec = new WeakMap();
  const ATTRS = ["placeholder", "title", "aria-label", "alt"];

  function skipped(node) {
    const el = node.nodeType === 1 ? node : node.parentElement;
    return !!(el && el.closest && el.closest(SKIP));
  }
  function applyText(node) {
    if (lang !== "en") return;
    const v = node.nodeValue;
    if (!v || !CJK.test(v)) return;
    const rec = textRec.get(node);
    if (rec && rec.en === v) return;
    if (skipped(node)) return;
    const tr = translateStr(v);
    if (tr !== v) {
      textRec.set(node, { zh: v, en: tr });
      node.nodeValue = tr;
    }
  }
  function applyAttrs(el) {
    if (lang !== "en" || !el || el.nodeType !== 1 || skipped(el)) return;
    let map = attrRec.get(el);
    for (let i = 0; i < ATTRS.length; i++) {
      const name = ATTRS[i];
      const v = el.getAttribute && el.getAttribute(name);
      if (!v || !CJK.test(v)) continue;
      if (map && map[name] && map[name].en === v) continue;
      const tr = translateStr(v);
      if (tr !== v) {
        if (!map) {
          map = {};
          attrRec.set(el, map);
        }
        map[name] = { zh: v, en: tr };
        el.setAttribute(name, tr);
      }
    }
  }
  function walkEn(root) {
    if (!root) return;
    if (root.nodeType === 3) {
      applyText(root);
      return;
    }
    if (root.nodeType === 1) {
      applyAttrs(root);
      if (skipped(root)) return;
    }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11)
      return;
    const tw = document.createTreeWalker(
      root,
      NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
      null,
    );
    let n = tw.nextNode();
    while (n) {
      if (n.nodeType === 3) applyText(n);
      else applyAttrs(n);
      n = tw.nextNode();
    }
  }
  function restoreAll(root) {
    const scope = root || document.body;
    if (!scope) return;
    if (scope.nodeType === 3) {
      const rec = textRec.get(scope);
      if (rec && scope.nodeValue === rec.en) scope.nodeValue = rec.zh;
      return;
    }
    const tw = document.createTreeWalker(
      scope,
      NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
      null,
    );
    let n = scope.nodeType === 1 ? scope : tw.nextNode();
    while (n) {
      if (n.nodeType === 3) {
        const rec = textRec.get(n);
        if (rec && n.nodeValue === rec.en) n.nodeValue = rec.zh;
        textRec.delete(n);
      } else if (n.nodeType === 1) {
        const map = attrRec.get(n);
        if (map) {
          Object.keys(map).forEach((name) => {
            if (n.getAttribute(name) === map[name].en)
              n.setAttribute(name, map[name].zh);
          });
          attrRec.delete(n);
        }
      }
      n = tw.nextNode();
    }
  }

  let mo = null;
  function startObserver() {
    if (mo || !window.MutationObserver || !document.body) return;
    mo = new MutationObserver((muts) => {
      if (lang !== "en") return;
      for (let i = 0; i < muts.length; i++) {
        const m = muts[i];
        if (m.type === "childList") {
          for (let j = 0; j < m.addedNodes.length; j++) walkEn(m.addedNodes[j]);
        } else if (m.type === "characterData") {
          applyText(m.target);
        } else if (m.type === "attributes") {
          applyAttrs(m.target);
        }
      }
    });
    mo.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS,
    });
  }

  function applyDoc() {
    try {
      document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
      document.title =
        lang === "en"
          ? "Thief's House · 3D Pixel Thief Training Town"
          : "小偷之家 · 3D 像素小偷训练小镇";
    } catch (e) {
      /* 忽略 */
    }
  }

  const listeners = [];
  function onChange(fn) {
    if (typeof fn === "function") listeners.push(fn);
  }

  function setLang(next) {
    const nl = next === "en" ? "en" : "zh";
    if (nl === lang) return lang;
    lang = nl;
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch (e) {
      /* 忽略 */
    }
    applyDoc();
    if (document.body) {
      if (lang === "zh") restoreAll(document.body);
      else walkEn(document.body);
    }
    for (let i = 0; i < redrawers.length; i++) {
      try {
        redrawers[i](lang);
      } catch (e) {
        /* 忽略 */
      }
    }
    for (let i = 0; i < listeners.length; i++) {
      try {
        listeners[i](lang);
      } catch (e) {
        /* 忽略 */
      }
    }
    return lang;
  }

  function getLang() {
    return lang;
  }
  function isEn() {
    return lang === "en";
  }

  TH.i18n = {
    get lang() {
      return lang;
    },
    getLang: getLang,
    isEn: isEn,
    setLang: setLang,
    t: translateStr,
    tr: translateStr,
    // 每帧刷新的界面文字用它写：直接写入「已翻译好」的文本，内容没变就不碰 DOM。
    // 如果每帧写回中文、再由观察器翻成英文，按钮里的文本节点会每帧被换掉；
    // 浏览器在按下和松开之间发现被按的文字节点没了，就不派发 click —— 表现为「有按压动效但点击无效」。
    setText: function (el, zh) {
      if (!el) return;
      const s = String(zh);
      const out = lang === "en" && CJK.test(s) ? translateStr(s) : s;
      if (el.textContent !== out) el.textContent = out;
    },
    onChange: onChange,
    onCanvasRedraw: onCanvasRedraw,
    redraw: function () {
      for (let i = 0; i < redrawers.length; i++) {
        try {
          redrawers[i](lang);
        } catch (e) {
          /* 忽略 */
        }
      }
    },
    _walk: walkEn,
    _restore: restoreAll,
  };

  function boot() {
    applyDoc();
    startObserver();
    if (lang === "en" && document.body) walkEn(document.body);
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", boot);
  else setTimeout(boot, 0);
})();
