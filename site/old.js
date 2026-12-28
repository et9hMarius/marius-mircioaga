// Only for old browsers, the first line of every page decides who gets this file.
// "webp": they can't read AVIF and get the WebP copies. That is Edge up to 120 (109 is the last one for Windows 7, 8 and Server 2012),
// Safari 16.0 to 16.3 on a Mac, and phones that stopped at iOS 15.
// "old": the last ones also don't know units that measure the box around a thing: the build writes "5cqw" as "calc(var(--cqw,1cqw)*5)"
// and marks every such box, and this file measures the boxes and fills in the numbers.
(function () {
  var root = document.documentElement, whole = { w: 'vw', h: 'vh', i: 'vw', b: 'vh', min: 'vmin', max: 'vmax' }, seen = [], old = 'old' in root.dataset, k;
  if (old) for (k in whole) root.style.setProperty('--cq' + k, '1' + whole[k]);
  function kind(e) { var m = getComputedStyle(e).counterReset; return /cq-size/.test(m) ? 2 : /cq-width/.test(m) ? 1 : 0; }
  function fill(box) {
    var t = kind(box), w = box.clientWidth / 100, h = box.clientHeight / 100, v = t === 2 ? { w: w, h: h, i: w, b: h, min: Math.min(w, h), max: Math.max(w, h) } : { w: w, i: w };
    if (t && w) [].forEach.call(box.children, function (c) { for (var k in v) c.style.setProperty('--cq' + k, v[k] + 'px'); });
  }
  var size = new ResizeObserver(function (l) { l.forEach(function (e) { fill(e.target); }); }), more = new MutationObserver(function (l) { l.forEach(function (e) { fill(e.target); }); });
  function look() { if (old) [].forEach.call(document.querySelectorAll('body *'), function (e) { if (seen.indexOf(e) < 0 && kind(e)) { seen.push(e); size.observe(e); more.observe(e, { childList: true }); fill(e); } }); }
  function webp(v) { return v.replace(/\.avif/g, '.webp'); }
  // the short spellings first: with a var() inside, the browser keeps the long ones empty
  function rules(list) { [].forEach.call(list, function (r) { if (r.cssRules) rules(r.cssRules); if (r.style) ['background', 'border-image', 'mask', '-webkit-mask'].forEach(function (p) { var v = r.style.getPropertyValue(p); if (v.indexOf('.avif') > 0) r.style.setProperty(p, webp(v), r.style.getPropertyPriority(p)); }); if (r.style) for (var i = 0; i < r.style.length; i++) { var p = r.style[i], v = r.style.getPropertyValue(p); if (v.indexOf('.avif') > 0) r.style.setProperty(p, webp(v), r.style.getPropertyPriority(p)); } }); }
  addEventListener('DOMContentLoaded', function () {
    [].forEach.call(document.styleSheets, function (s) { try { rules(s.cssRules); } catch (e) { /* a sheet from elsewhere */ } });
    [].forEach.call(document.querySelectorAll('[src*=".avif"],[srcset*=".avif"],[style*=".avif"]'), function (e) { ['src', 'srcset', 'style'].forEach(function (a) { var v = e.getAttribute(a); if (v && v.indexOf('.avif') > 0) e.setAttribute(a, webp(v)); }); });
    look();
  });
  addEventListener('load', look); addEventListener('resize', look);
})();
