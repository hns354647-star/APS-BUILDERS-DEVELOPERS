// Drives the giant interactive blueprint wordmark ("APS B&D") two-layer reveal:
// a crisp solid black ink core backed by a wider, trailing glass-shaded gray halo.
export function installFooterInk(zone, reduced, requestFrame) {
  if (!zone) return () => {};
  const svg = zone.querySelector('#blueprint-svg');
  const maskCircle = zone.querySelector('#mask-circle');
  const maskGlassCircle = zone.querySelector('#mask-glass-circle');
  const accentDot = zone.querySelector('#accent-dot');
  if (!svg || !maskCircle || !accentDot) return () => {};

  const box = svg.viewBox.baseVal;
  const hover = matchMedia('(any-hover: hover) and (any-pointer: fine)');

  let targetX = -300;
  let targetY = box.height / 2;
  let currentX = targetX;
  let currentY = targetY;
  let glassX = targetX;
  let glassY = targetY;

  let targetR = 0;
  let currentR = 0;
  let targetGlassR = 0;
  let currentGlassR = 0;
  let targetGlassOpacity = 0;
  let currentGlassOpacity = 0;

  let active = false;
  let visible = false;
  let touchId = null;
  let previousTime = 0;

  function updateTargetFromClient(clientX, clientY) {
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    targetX = ((clientX - rect.left) / rect.width) * box.width;
    targetY = ((clientY - rect.top) / rect.height) * box.height;
    if (!active && currentR < 1 && currentGlassR < 1) {
      currentX = targetX;
      currentY = targetY;
      glassX = targetX;
      glassY = targetY;
    }
    targetR = 150;
    targetGlassR = 235;
    targetGlassOpacity = 1;
    active = true;
    accentDot.setAttribute('opacity', '1');
    requestFrame();
  }

  function handlePointerMove(event) {
    if (reduced.matches) return;
    if (event.pointerType === 'touch') {
      if (event.type !== 'pointerdown' && event.pointerId !== touchId) return;
      touchId = event.pointerId;
    }
    updateTargetFromClient(event.clientX, event.clientY);
  }

  function clearPointer() {
    active = false;
    touchId = null;
    targetR = 0;
    targetGlassR = 0;
    targetGlassOpacity = 0;
    accentDot.setAttribute('opacity', '0');
    requestFrame();
  }

  zone.addEventListener('pointerenter', handlePointerMove);
  zone.addEventListener('pointerdown', handlePointerMove);
  zone.addEventListener('pointermove', handlePointerMove, { passive: true });
  zone.addEventListener('pointerleave', clearPointer);
  zone.addEventListener('pointercancel', clearPointer);
  window.addEventListener('pointerup', (event) => {
    if (event.pointerId === touchId) clearPointer();
  });
  window.addEventListener('blur', clearPointer);
  reduced.addEventListener('change', clearPointer);

  new ResizeObserver(requestFrame).observe(svg);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) {
      active = false;
      touchId = null;
      targetR = 0;
      currentR = 0;
      targetGlassR = 0;
      currentGlassR = 0;
      targetGlassOpacity = 0;
      currentGlassOpacity = 0;
      previousTime = 0;
      maskCircle.setAttribute('r', '0');
      if (maskGlassCircle) {
        maskGlassCircle.setAttribute('r', '0');
        maskGlassCircle.setAttribute('opacity', '0');
      }
      accentDot.setAttribute('opacity', '0');
    } else {
      requestFrame();
    }
  }).observe(zone);

  return function updateFooter(now, viewportHeight) {
    if (!visible || reduced.matches) return;

    const dt = previousTime ? Math.min(64, Math.max(0, now - previousTime)) : 1000 / 60;
    previousTime = now;

    // On touch devices without a fine hover pointer, sweep both the glass halo and ink core across APS B&D as it scrolls in.
    const touchAutoSweep = !hover.matches && !active;
    if (touchAutoSweep) {
      const rect = svg.getBoundingClientRect();
      if (rect.width && rect.height) {
        const progress = Math.max(0, Math.min(1, (viewportHeight - rect.top) / (rect.height * 1.45)));
        targetX = box.width * (0.1 + 0.8 * progress);
        targetY = box.height * 0.52;
        targetR = 148;
        targetGlassR = 230;
        targetGlassOpacity = 1;
      }
    }

    const inkPosBlend = 1 - Math.pow(1 - 0.16, dt * 0.06);
    const inkRadBlend = 1 - Math.pow(1 - 0.13, dt * 0.06);
    const glassPosBlend = 1 - Math.pow(1 - 0.075, dt * 0.06);
    const glassRadBlend = 1 - Math.pow(1 - 0.095, dt * 0.06);

    currentX += (targetX - currentX) * inkPosBlend;
    currentY += (targetY - currentY) * inkPosBlend;
    currentR += (targetR - currentR) * inkRadBlend;

    glassX += (targetX - glassX) * glassPosBlend;
    glassY += (targetY - glassY) * glassPosBlend;
    currentGlassR += (targetGlassR - currentGlassR) * glassRadBlend;
    currentGlassOpacity += (targetGlassOpacity - currentGlassOpacity) * glassRadBlend;

    if (targetR === 0 && currentR < 0.25) currentR = 0;
    if (targetGlassR === 0 && currentGlassR < 0.25) currentGlassR = 0;
    if (targetGlassOpacity === 0 && currentGlassOpacity < 0.005) currentGlassOpacity = 0;

    maskCircle.setAttribute('cx', currentX.toFixed(2));
    maskCircle.setAttribute('cy', currentY.toFixed(2));
    maskCircle.setAttribute('r', currentR.toFixed(2));

    if (maskGlassCircle) {
      maskGlassCircle.setAttribute('cx', glassX.toFixed(2));
      maskGlassCircle.setAttribute('cy', glassY.toFixed(2));
      maskGlassCircle.setAttribute('r', currentGlassR.toFixed(2));
      maskGlassCircle.setAttribute('opacity', currentGlassOpacity.toFixed(3));
    }

    accentDot.setAttribute('x', (currentX - 4).toFixed(2));
    accentDot.setAttribute('y', (currentY - 4).toFixed(2));

    const moving =
      Math.hypot(targetX - currentX, targetY - currentY) > 0.25 ||
      Math.hypot(targetX - glassX, targetY - glassY) > 0.25 ||
      Math.abs(targetR - currentR) > 0.25 ||
      Math.abs(targetGlassR - currentGlassR) > 0.25 ||
      Math.abs(targetGlassOpacity - currentGlassOpacity) > 0.01;
    if (moving) {
      requestFrame();
    } else {
      previousTime = 0;
    }
  };
}
