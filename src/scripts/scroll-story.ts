/** Keep the visual beside the chapter at the reader's current scroll position. */
function initScrollStory() {
  const chapters = [...document.querySelectorAll<HTMLElement>('[data-chapter]')];
  const stage = document.querySelector<HTMLElement>('#stage-content');
  const label = document.querySelector<HTMLElement>('#stage-label');
  const narrative = document.querySelector<HTMLElement>('.narrative');
  const links = [...document.querySelectorAll<HTMLAnchorElement>('[data-chapter-link]')];
  if (!stage || !label || !narrative || !chapters.length) return;

  // Small or short windows retain the complete, inline reading experience.
  const canPin = window.matchMedia('(min-width: 700px) and (min-height: 660px)');
  let activeId = '';
  let pendingFrame = 0;

  function update() {
    pendingFrame = 0;
    const readingLine = window.innerHeight * 0.34;
    let nearest = chapters[0];
    let distance = Infinity;

    // Read geometry together, before changing the stage. A small chapter list keeps this
    // inexpensive, including fast scrolls, reverse scrolls, and expanded details.
    for (const chapter of chapters) {
      const box = chapter.getBoundingClientRect();
      const delta = Math.max(box.top - readingLine, readingLine - box.bottom, 0);
      if (delta < distance) {
        nearest = chapter;
        distance = delta;
      }
    }
    if (!nearest || nearest.id === activeId) return;
    activeId = nearest.id;
    for (const link of links) {
      if (link.hash === `#${activeId}`) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }

    if (!canPin.matches) return;
    const visual = nearest.querySelector<HTMLElement>('.chapter-visual');
    if (!visual) return;
    const copy = visual.cloneNode(true) as HTMLElement;
    // Originals remain in reading order; this duplicate is presentational only.
    copy.removeAttribute('id');
    copy.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
    copy.classList.add('scene-enter');
    stage!.replaceChildren(copy);
    label!.textContent = nearest.dataset.label ?? '';
  }

  function scheduleUpdate() {
    if (!pendingFrame) pendingFrame = window.requestAnimationFrame(update);
  }

  function setLayout() {
    document.documentElement.classList.toggle('is-enhanced', canPin.matches);
    activeId = '';
    if (!canPin.matches) stage!.replaceChildren();
    scheduleUpdate();
  }

  setLayout();
  canPin.addEventListener('change', setLayout);
  window.addEventListener('scroll', scheduleUpdate, { passive: true });
  window.addEventListener('resize', scheduleUpdate, { passive: true });
  window.addEventListener('hashchange', scheduleUpdate);
  window.addEventListener('pageshow', scheduleUpdate);
  if ('ResizeObserver' in window) new ResizeObserver(scheduleUpdate).observe(narrative);
}

initScrollStory();
