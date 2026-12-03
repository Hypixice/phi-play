// eslint-disable-next-line strict
'use strict';
// utils
const Utils = {
  /** @this {HTMLElement} */
  copyText() {
    const that = this;
    const isHTMLElement = that instanceof HTMLElement;
    const isHTMLInputElement = that instanceof HTMLInputElement;
    const isHTMLTextAreaElement = that instanceof HTMLTextAreaElement;
    let data = '';
    if (isHTMLInputElement || isHTMLTextAreaElement) {
      that.focus();
      that.select();
      data = that.value;
    } else if (isHTMLElement) {
      const selection = self.getSelection();
      const range = document.createRange();
      range.selectNodeContents(that);
      selection.removeAllRanges();
      selection.addRange(range);
      data = that.textContent;
    } else return Promise.reject(new Error('未知错误'));
    if (navigator.clipboard) return navigator.clipboard.writeText(data);
    return Promise[document.execCommand('copy') ? 'resolve' : 'reject']();
  },
  /** @this {HTMLElement} */
  setText(str = '') {
    const that = this;
    const isHTMLElement = that instanceof HTMLElement;
    const isHTMLInputElement = that instanceof HTMLInputElement;
    const isHTMLTextAreaElement = that instanceof HTMLTextAreaElement;
    if (isHTMLInputElement || isHTMLTextAreaElement) that.value = str;
    else if (isHTMLElement) that.textContent = str;
    else return Promise.reject(new Error('未知错误'));
    return Promise.resolve();
  },
  formatDate(locales = navigator.language, options = {}) {
    const options1 = { dateStyle: 'medium', ...options };
    const b = new Intl.DateTimeFormat(locales, options1);
    const c = b.resolvedOptions();
    for (const i in options1) {
      if (options1[i] === c[i]) continue;
      return time => {
        const d = new Date(time * 1e3);
        return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
      };
    }
    return time => b.format(time * 1e3);
  },
  loadJS: str => new Promise(resolve => {
    const script = document.createElement('script');
    script.onload = resolve;
    script.onerror = resolve;
    try {
      const url = new URL(str);
      script.src = url.href;
      script.crossOrigin = 'anonymous';
    } catch (_) {
      script.textContent = String(str);
    }
    document.head.appendChild(script);
  }),
  /** @param {(...args)} func */
  lazyload(func, ...args) {
    if (document.readyState === 'complete') return func(...args);
    return new Promise(resolve => {
      self.addEventListener('load', () => resolve(func(...args)), { once: true });
    });
  },
  /** @param {string} str */
  escapeHTML(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  },
  summonED: () => Math.floor(Date.now() / 1e3).toString(36).toUpperCase(),
  checkED: ed => /^[A-Z\d]{6}$/.test(ed) && parseInt(ed, 36) * 1e3 < Date.now() && parseInt(ed, 36) * 1e3 > Date.now() - 2e7,
  /** @type {(familyName:string,{...options}?:{})=>Promise<void>} */
  addFont() {},
  randomUUID(separator = '-') {
    let uuid = '';
    if (typeof crypto.randomUUID === 'function') {
      uuid = crypto.randomUUID();
    } else {
      const url = URL.createObjectURL(new Blob());
      uuid = url.slice(url.lastIndexOf('/') + 1);
      URL.revokeObjectURL(url);
    }
    return uuid.replace(/-/g, separator);
  }
};
self.Utils = Utils; // export for iOS 14- qwq
// font
(function() {
  const fontLoader = {
    load(familyName, { ...options } = {}) {
      if (new URLSearchParams(location.search).has('embedded')) return Promise.resolve([]);
      const fn = String(familyName).replace('+', ' ');
      const alt = options.alt == null ? fn : String(options.alt);
      if (!fn) throw new SyntaxError('Missing family name');
      // const i0 = /[^\w ]/.exec(fn);
      // if (i0) throw new SyntaxError(`Invalid character '${i0[0]}' at position ${i0.index}`);
      const sarr = ['Google', 'Baomitu', 'Local'];
      return new Promise((resolve, reject) => {
        let index = sarr.length;
        const err = new DOMException('The requested font families are not available.', 'Missing font family');
        for (const i of sarr.map(e => this.loadFonts(fn, { alt, from: e }))) {
          // eslint-disable-next-line no-loop-func
          Promise.resolve(i).then(resolve, _ => !--index && reject(err)); // promise-any polyfill
        }
      });
    },
    async loadFonts(familyName, { ...options } = {}) {
      const from = options.from == null ? 'Unknown' : String(options.from);
      const alt = options.alt == null ? familyName : String(options.alt);
      const csst = await this.getFonts(familyName, { alt, from }).catch(_ => []);
      return new Promise((resolve, reject) => {
        Promise.all(csst.map(a => a.load())).then(a => {
          if (!a.length) { reject(new DOMException('The requested font families are not available.', 'Missing font family')); return }
          resolve(Object.assign(a, { qwq: from }));
        }, reject);
      });
    },
    async getFonts(name = 'Noto Sans SC', { ...options } = {}) {
      const style = options.style == null ? 'Normal' : String(options.style);
      const weight = options.weight == null ? 'Regular' : String(options.weight);
      const from = options.from == null ? 'Unknown' : String(options.from);
      const alt = options.alt == null ? name : String(options.alt);
      const fn = name.replace('+', ' ');
      const sn = style.replace('+', ' ');
      const wn = weight.replace('+', ' ');
      if (!fn) throw new SyntaxError('Missing family name');
      const f1 = fn.toLocaleLowerCase().split(' ').join('-');
      const f2 = fn.replace(' ', '');
      const f3 = fn.split(' ').join('+');
      const s1 = sn.toLocaleLowerCase();
      const w1 = wn.toLocaleLowerCase();
      // const d0 = str => `@font-face{font-family:'${fn}';font-style:${s1};font-weight:${w1};${str}}`; // declaration
      switch (from) {
        case 'Google': {
          const u0 = `//fonts.googleapis.com/css?family=${f3}:${w1}${s1 === 'italic' ? 'i' : ''}`;
          // const u1 = `//fonts.googleapis.com/css2?family=${f3}&display=swap`;
          const text = await fetch(u0).then(a => a.text(), _ => '');
          const rg0 = (text.match(/@font-face {.+?}/gs) || []).map(a => a.slice(12, -1)); // Safari不支持(?<=)
          const rg = rg0.map(a => Object.fromEntries(a.split(';').filter(b => b.trim()).map(c => c.split(': ').map(d => d.trim()))));
          return rg.map(a => new FontFace(alt || a['font-family'], a.src, {
            style: a['font-style'],
            weight: a['font-weight'],
            // stretch: a['font-stretch'],
            unicodeRange: a['unicode-range']
            // variant: a['font-variant'],
            // featureSettings: a['font-feature-settings'],
            // display: a['font-display'],
          }));
        }
        case 'Baomitu': {
          const u0 = `//lib.baomitu.com/fonts/${f1}/${f1}-${w1}`;
          const source = [
            `url('${u0}.woff2')format('woff2')`, // Super Modern Browsers
            `url('${u0}.woff')format('woff')`, // Modern Browsers
            `url('${u0}.ttf')format('truetype')` // Safari, Android, iOS
          ];
          return [new FontFace(alt, source.join())]; // 以后添加descriptors支持
        }
        case 'Local': {
          return [new FontFace(alt, `local('${fn}'),local('${f2}-${sn}')`)];
        }
        default:
          return [];
      }
    }
  };
  Utils.addFont = (...args) => fontLoader.load(...args).then(i => i.forEach(a => document.fonts.add(a)));
  // Utils.addFont('Noto Sans SC').catch(_ => '');
  // Utils.addFont('Material Icons').catch(_ => '');
}());
// fxxk safe
{
  let percent = 0;
  const _ = localStorage;
  if (String(_.setItem) === 'function (a,b){}') {
    delete _.setItem;
    // Object.defineProperty(_, 'setItem', { value: function(a, b) { _[a] = b } });
    percent += 20;
  }
  if (String(_.getItem) === 'function (a){return null}') {
    delete _.getItem;
    // Object.defineProperty(_, 'getItem', { value: function(a) { return _[a] } });
    percent += 20;
  }
  if (String(_.removeItem) === 'function (a){}') {
    delete _.removeItem;
    // Object.defineProperty(_, 'removeItem', { value: function(a) { delete _[a] } });
    percent += 20;
  }
  if (String(_.clear) === 'function (){}') {
    delete _.clear;
    // Object.defineProperty(_, 'removeItem', { value: function() { Object.keys(_).forEach(v => delete _[v]) } });
    percent += 20;
  }
  if (String(_.key) === 'function (a){return null}') {
    delete _.key;
    // Object.defineProperty(_, 'key', { value: function(a) { return Object.keys(_)[a] } });
    percent += 20;
  }
  self.isIncognito = percent;
}
// cookie
// PhiPlay 改动：上游这段是作者官网的「同意条款」门 —— 没有 dct=ok cookie 就跳 /401-.html、
// 拒绝就跳 /403.html；非本地端口时还会注入一个 debugger 死循环反调试。
// 本仓库部署在自己的域名（GitHub Pages）下，这两个跳转目标并不存在，会直接把页面甩去 404，
// 反调试循环也会让打开 devtools 的浏览器卡死，因此整段移除，只保留标题/信息填充与 .main 显示。
// PhiPlay 改动：标题/署名改为本项目品牌，署名（上游作者）放进 .info 与页脚，满足 GPL 的署名要求。
Utils.lazyload(() => {
  if (self.__TWPHIGROS_EMBEDDED_HOST__ || /^(?:data|blob):$/.test(location.protocol)) return undefined;
  const upstream = 'lchz\x683\x3473';
  const appVersion = (document.querySelector('meta[name="app-version"]') || {}).content || '';
  const versionTag = appVersion === '' ? '' : `v${appVersion}`;
  const attribution = `引擎基于 <a style="text-decoration:underline" target="_blank" rel="noopener" href="https://github.com/sim-phi/sim-phi">sim-phi</a> 大量改进实现，原始实现 © 2020-2024 <a style="text-decoration:underline" target="_blank" rel="noopener" href="https://github.com/${upstream}">${upstream}</a>（GPL-3.0）`;
  document.title = 'PhiPlay — 在浏览器里打 Phigros 谱面';
  for (const i of document.querySelectorAll('.main')) i.style.display = 'block';
  for (const i of document.querySelectorAll('.title')) i.innerHTML = `PhiPlay${appVersion === '' ? '' : `&nbsp;<small>${versionTag}</small>`}`;
  for (const i of document.querySelectorAll('.info')) i.innerHTML = `${attribution}<br>PhiPlay ${versionTag} · 纯网页谱面播放器 · 以 GPL-3.0-only 开源发布`;
  return undefined;
});
