const page = document.documentElement;
const shells = [...document.querySelectorAll('[data-glass-scene]')];
const priority = { primary: 0, tab: 1, 'switch-track': 2, 'switch-thumb': 3, segment: 5, secondary: 6, icon: 7, score: 8, option: 9 };

function rank(control) {
  if (control.dataset.glassControl === 'segment' && control.matches('.on, [aria-pressed="true"]')) return 4;
  return priority[control.dataset.glassControl];
}

function replaceShell(from, to) {
  const active = document.activeElement;
  const restoreFocus = from.contains(active);
  to.append(...from.childNodes);
  from.replaceWith(to);
  if (restoreFocus) active.focus({ preventScroll: true });
}

function mount(neutral) {
  const scene = document.createElement('liquid-glass');
  scene.className = neutral.className;

  const updateBackdrop = () => {
    const light = page.dataset.theme === 'light';
    const backdrop = `assets/impulse/glass-${light ? 'light' : 'dark'}.svg`;
    if (scene.getAttribute('backdrop') !== backdrop) scene.setAttribute('backdrop', backdrop);
    scene.setAttribute('dim', light ? '0.02' : '0.06');
  };

  updateBackdrop();
  replaceShell(neutral, scene);
  const controls = [...scene.querySelectorAll('[data-glass-control]')];

  const updateControls = () => {
    const ready = scene.dataset.renderer === 'webgl' && scene.hasAttribute('data-ready');
    const visible = ready ? controls.filter(control => !control.disabled && control.getClientRects().length > 0) : [];
    const candidates = new Set(visible);
    for (const control of controls) control.toggleAttribute('glass', candidates.has(control));
    const budget = ready ? scene.panes.length : 0;
    visible.sort((a, b) => rank(a) - rank(b));
    const live = new Set(visible.slice(0, budget));
    for (const control of controls) {
      control.toggleAttribute('glass', live.has(control));
      control.toggleAttribute('data-glass-live', live.has(control));
    }
  };

  updateControls();
  const theme = new MutationObserver(updateBackdrop);
  theme.observe(page, { attributeFilter: ['data-theme'] });
  let frame = 0;
  const scheduleUpdate = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; updateControls(); });
  };
  const layout = new MutationObserver(scheduleUpdate);
  layout.observe(document.body, { attributeFilter: ['data-screen'] });
  layout.observe(scene, { subtree: true, attributeFilter: ['disabled', 'hidden', 'data-mode', 'data-renderer', 'data-ready'] });
  const dialog = scene.closest('.sheet');
  if (dialog) layout.observe(dialog, { attributeFilter: ['hidden'] });
  for (const control of controls) {
    if (control.dataset.glassControl === 'segment') layout.observe(control, { attributeFilter: ['class', 'aria-pressed'] });
  }
  window.addEventListener('resize', scheduleUpdate);

  return () => {
    cancelAnimationFrame(frame);
    theme.disconnect();
    layout.disconnect();
    window.removeEventListener('resize', scheduleUpdate);
    for (const control of controls) {
      control.removeAttribute('glass');
      control.removeAttribute('data-glass-live');
    }
    replaceShell(scene, neutral);
  };
}

let mounted = [];
async function syncGlass() {
  if (page.dataset.liquidGlass !== 'on') {
    for (const unmount of mounted) unmount();
    mounted = [];
    return;
  }
  try { await import('./vendor/liquid-glass.js'); } catch { return; }
  if (page.dataset.liquidGlass === 'on' && !mounted.length) mounted = shells.map(mount);
}

new MutationObserver(syncGlass).observe(page, { attributeFilter: ['data-liquid-glass'] });
syncGlass();
