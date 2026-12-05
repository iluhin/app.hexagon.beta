(function () {
  var prefs = {};
  var prefix = window.HEX_CONFIG && window.HEX_CONFIG.standalone ? 'hexagon.beta.' : 'hx1.';
  try { prefs = JSON.parse(localStorage.getItem(prefix + 'prefs') || '{}') || {}; } catch (_) {}
  var theme = prefs.theme;
  if (theme !== 'dark' && theme !== 'midnight' && theme !== 'light') {
    theme = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  document.documentElement.dataset.theme = theme;
  if (prefs.language === 'en' || prefs.language === 'zh-CN') document.documentElement.lang = prefs.language;
})();
