(() => {
  const key = 'jiho.workbench.appearance';
  const system = matchMedia('(prefers-color-scheme: dark)');
  const sheet = document.getElementById('studio-dark-style');
  const tint = document.querySelector('meta[name="theme-color"]');
  const valid = value => value === 'dark' || value === 'light';
  let choice;
  try { choice = localStorage.getItem(key); } catch {}

  function apply() {
    const theme = valid(choice) ? choice : system.matches ? 'dark' : 'light';
    if (document.documentElement.dataset.theme === theme) return;
    sheet.media = theme === 'dark' ? 'screen' : 'not all';
    tint.content = theme === 'dark' ? '#101214' : '#d7d5cb';
    document.documentElement.dataset.theme = theme;
    window.dispatchEvent(new Event('studio-theme-change'));
  }
  window.workbenchAppearance = {
    toggle() {
      choice = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(key, choice); } catch {}
      apply();
    }
  };
  system.addEventListener('change', apply);
  window.addEventListener('storage', event => {
    if (event.key !== key && event.key !== null) return;
    choice = event.newValue;
    apply();
  });
  apply();
})();
