/* Apply saved or OS color theme before first paint (external file for strict script-src 'self' CSP) */
(function () {
  try {
    var saved = localStorage.getItem('theme');
    var theme = saved || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', theme);
  } catch (_err) {
    // Ignore storage access errors in restricted browsing modes
  }
})();
