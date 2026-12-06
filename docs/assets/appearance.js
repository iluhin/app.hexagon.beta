(function () {
  var prefs = {};
  var config = window.HEX_CONFIG;
  var prefix = config && (config.standalone || config.beta) ? 'hexagon.beta.' : 'hx1.';
  try { prefs = JSON.parse(localStorage.getItem(prefix + 'prefs') || '{}') || {}; } catch (_) {}
  var theme = prefs.theme;
  if (theme !== 'dark' && theme !== 'midnight' && theme !== 'light') {
    theme = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.liquidGlass = prefs.liquidGlass === true ? 'on' : 'off';
  if (prefs.language === 'en' || prefs.language === 'zh-CN') document.documentElement.lang = prefs.language;
})();
