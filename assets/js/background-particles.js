(() => {
  const wrapper = document.querySelector(".wrapper");
  const site = wrapper?.querySelector(".site");
  if (!site) return;

  const wideScreen = window.matchMedia("(min-width: 1200px)");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const svgNamespace = "http://www.w3.org/2000/svg";
  const colors = ["#C5E4CE", "#CBD9EA"];
  const duration = 5;
  const stepsPerSecond = 60;
  const step = 1 / stepsPerSecond;
  const totalSteps = duration * stepsPerSecond;
  const paintInterval = 1000 / 24;
  // Leave room for the circles to separate and drift within each margin.
  const centerInset = 46;

  const field = document.createElementNS(svgNamespace, "svg");
  field.classList.add("particle-background");
  field.setAttribute("aria-hidden", "true");
  field.setAttribute("focusable", "false");

  let pairs;
  let frameId = null;
  let previousFrameTime = null;
  let lastPaintTime = -Infinity;
  let visibleSeconds = 0;
  let completedSteps = 0;

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function createPair(color) {
    const radii = [randomBetween(4, 6), randomBetween(4, 6)];
    const circles = radii.map(radius => {
      const circle = document.createElementNS(svgNamespace, "circle");
      circle.setAttribute("r", radius);
      circle.setAttribute("fill", color);
      field.append(circle);
      return circle;
    });

    const angle = randomBetween(0, 2 * Math.PI);
    const driftAngle = randomBetween(0, 2 * Math.PI);
    const driftSpeed = randomBetween(0.8, 2);
    return {
      circles,
      contactDistance: radii[0] + radii[1],
      separation: randomBetween(25, 34),
      relativeVelocity: -randomBetween(11, 14),
      axisX: Math.cos(angle),
      axisY: Math.sin(angle),
      driftX: Math.cos(driftAngle) * driftSpeed,
      driftY: Math.sin(driftAngle) * driftSpeed,
      xFraction: Math.random(),
      yFraction: Math.random(),
    };
  }

  function advancePairs() {
    for (const pair of pairs) {
      // Aligned dipole attraction falls off as 1/d⁴. Cap the force near contact.
      const attraction = 2.5 * (16 / Math.max(pair.separation, 16)) ** 4;
      pair.relativeVelocity += (-attraction - 0.1 * pair.relativeVelocity) * step;
      pair.separation += pair.relativeVelocity * step;
      if (pair.separation < pair.contactDistance) {
        pair.separation = pair.contactDistance;
        pair.relativeVelocity *= -0.75;
      }
    }
  }

  function paintParticles() {
    const seconds = completedSteps * step;
    for (const pair of pairs) {
      const x = pair.centerX + seconds * pair.driftX;
      const y = pair.centerY + seconds * pair.driftY;
      const offsetX = pair.axisX * pair.separation / 2;
      const offsetY = pair.axisY * pair.separation / 2;
      const [first, second] = pair.circles;
      first.setAttribute("cx", x - offsetX);
      first.setAttribute("cy", y - offsetY);
      second.setAttribute("cx", x + offsetX);
      second.setAttribute("cy", y + offsetY);
    }
  }

  function syncAnimation() {
    if (!field.isConnected || document.hidden || completedSteps === totalSteps) {
      if (frameId !== null) cancelAnimationFrame(frameId);
      frameId = null;
      previousFrameTime = null;
      return;
    }

    if (frameId === null) frameId = requestAnimationFrame(animate);
  }

  function animate(now) {
    frameId = null;
    if (previousFrameTime !== null) {
      visibleSeconds = Math.min(duration, visibleSeconds + (now - previousFrameTime) / 1000);
    }
    previousFrameTime = now;

    const targetStep = Math.floor(visibleSeconds * stepsPerSecond);
    if (targetStep > completedSteps && now - lastPaintTime >= paintInterval) {
      while (completedSteps < targetStep) {
        advancePairs();
        completedSteps += 1;
      }
      paintParticles();
      lastPaintTime = now;
    }

    syncAnimation();
  }

  function placeParticles() {
    const { clientWidth: width, clientHeight: height } = document.documentElement;
    const { left, right } = site.getBoundingClientRect();
    const margins = [[0, left], [right, width]];
    const halfHeight = height / 2;
    if (!wideScreen.matches || reducedMotion.matches || halfHeight < 2 * centerInset
        || margins.some(([start, end]) => end - start < 2 * centerInset)) {
      field.remove();
      syncAnimation();
      return;
    }

    if (!pairs) pairs = [...colors, ...colors].map(createPair);
    field.setAttribute("viewBox", `0 0 ${width} ${height}`);
    pairs.forEach((pair, index) => {
      const [start, end] = margins[Math.floor(index / colors.length)];
      pair.centerX = start + centerInset + pair.xFraction * (end - start - 2 * centerInset);
      const top = (index % colors.length) * halfHeight;
      pair.centerY = top + centerInset + pair.yFraction * (halfHeight - 2 * centerInset);
    });

    paintParticles();
    if (!field.isConnected) wrapper.before(field);
    syncAnimation();
  }

  window.addEventListener("resize", placeParticles);
  reducedMotion.addEventListener("change", placeParticles);
  document.addEventListener("visibilitychange", syncAnimation);
  placeParticles();
})();
