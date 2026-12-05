import './vendor/liquid-glass.js';

const scene = document.querySelector('.impulse-scene');
const page = document.documentElement;

if (scene) {
  const panels = [...scene.querySelectorAll('[glass]')];
  for (const panel of panels) panel.setAttribute('data-glass-panel', '');

  const updateBackdrop = () => {
    const theme = page.dataset.theme;
    const palette = theme === 'light' || theme === 'midnight' ? theme : 'plum';
    scene.setAttribute('backdrop', `assets/impulse/backdrop-${palette}.webp`);
    scene.setAttribute('dim', palette === 'light' ? '0.05' : '0.22');
  };

  const updatePanels = () => {
    for (const panel of panels) panel.toggleAttribute('glass', panel.getClientRects().length > 0);
    const active = scene.dataset.renderer === 'webgl' && scene.hasAttribute('data-ready') ? scene.panes : [];
    for (const panel of panels) panel.toggleAttribute('data-glass-live', active.includes(panel));
  };

  updateBackdrop();
  updatePanels();
  const theme = new MutationObserver(updateBackdrop);
  theme.observe(page, { attributeFilter: ['data-theme'] });
  const layout = new MutationObserver(updatePanels);
  layout.observe(document.body, { attributeFilter: ['data-screen'] });
  layout.observe(scene, { subtree: true, attributeFilter: ['hidden', 'data-renderer', 'data-ready'] });
  window.addEventListener('resize', updatePanels);
}
