(() => {
  const wrapper = document.querySelector(".wrapper");
  const site = wrapper?.querySelector(".site");
  if (!site) return;

  const wideScreen = window.matchMedia("(min-width: 1200px)");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const svgNamespace = "http://www.w3.org/2000/svg";
  const colors = ["#C5E4CE", "#CBD9EA"];
  const duration = 30;
  const stepsPerSecond = 60;
  const step = 1 / stepsPerSecond;
  const totalSteps = duration * stepsPerSecond;
  const paintInterval = 1000 / 24;
  const wallRestitution = 0.9;
  const particleRestitution = 0.75;
  // Room for both circles at their widest starting separation.
  const minimumPairSpace = 50;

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

  function createPair(color, bounds, band) {
    const radii = [randomBetween(4, 6), randomBetween(4, 6)];
    const angle = randomBetween(0, 2 * Math.PI);
    const axisX = Math.cos(angle);
    const axisY = Math.sin(angle);
    const halfSeparation = randomBetween(25, 34) / 2;
    const approachSpeed = randomBetween(11, 14) / 2;
    const driftAngle = randomBetween(0, 2 * Math.PI);
    const driftSpeed = randomBetween(0.8, 2);
    const driftX = Math.cos(driftAngle) * driftSpeed;
    const driftY = Math.sin(driftAngle) * driftSpeed;
    const clearance = Math.max(...radii) + 2;
    const insetX = clearance + Math.abs(axisX) * halfSeparation;
    const insetY = clearance + Math.abs(axisY) * halfSeparation;
    const halfHeight = bounds.height / 2;
    const centerX = randomBetween(bounds.left + insetX, bounds.right - insetX);
    const centerY = band * halfHeight + randomBetween(insetY, halfHeight - insetY);

    const particles = radii.map((radius, index) => {
      const circle = document.createElementNS(svgNamespace, "circle");
      circle.setAttribute("r", radius);
      circle.setAttribute("fill", color);
      field.append(circle);

      const direction = index === 0 ? -1 : 1;
      return {
        circle,
        radius,
        x: centerX + direction * axisX * halfSeparation,
        y: centerY + direction * axisY * halfSeparation,
        vx: driftX - direction * axisX * approachSpeed,
        vy: driftY - direction * axisY * approachSpeed,
      };
    });
    return { particles, bounds };
  }

  function directionBetween(first, second) {
    const dx = second.x - first.x;
    const dy = second.y - first.y;
    const distance = Math.hypot(dx, dy);
    if (distance === 0) return { distance, normalX: 1, normalY: 0 };
    return { distance, normalX: dx / distance, normalY: dy / distance };
  }

  function bounceAtWalls(particle, bounds) {
    const { x, y, vx, vy, radius } = particle;
    const minX = bounds.left + radius;
    const maxX = bounds.right - radius;
    const maxY = bounds.height - radius;
    if ((x <= minX && vx < 0) || (x >= maxX && vx > 0)) {
      particle.vx *= -wallRestitution;
    }
    if ((y <= radius && vy < 0) || (y >= maxY && vy > 0)) {
      particle.vy *= -wallRestitution;
    }
    particle.x = Math.max(minX, Math.min(maxX, x));
    particle.y = Math.max(radius, Math.min(maxY, y));
  }

  function resolveContact({ particles, bounds }) {
    const [first, second] = particles;
    const { distance, normalX, normalY } = directionBetween(first, second);
    const overlap = first.radius + second.radius - distance;
    if (overlap < 0) return;

    const relativeSpeed = (second.vx - first.vx) * normalX + (second.vy - first.vy) * normalY;
    if (relativeSpeed < 0) {
      const impulse = -(1 + particleRestitution) * relativeSpeed / 2;
      first.vx -= impulse * normalX;
      first.vy -= impulse * normalY;
      second.vx += impulse * normalX;
      second.vy += impulse * normalY;
    }

    first.x -= overlap * normalX / 2;
    first.y -= overlap * normalY / 2;
    second.x += overlap * normalX / 2;
    second.y += overlap * normalY / 2;

    // Fit a touching pair back inside the margin without squeezing it together.
    const left = Math.min(first.x - first.radius, second.x - second.radius);
    const right = Math.max(first.x + first.radius, second.x + second.radius);
    const top = Math.min(first.y - first.radius, second.y - second.radius);
    const bottom = Math.max(first.y + first.radius, second.y + second.radius);
    const shiftX = Math.max(0, bounds.left - left) - Math.max(0, right - bounds.right);
    const shiftY = Math.max(0, -top) - Math.max(0, bottom - bounds.height);
    for (const particle of particles) {
      particle.x += shiftX;
      particle.y += shiftY;
      bounceAtWalls(particle, bounds);
    }
  }

  function advancePairs() {
    for (const pair of pairs) {
      const [first, second] = pair.particles;
      const { distance, normalX, normalY } = directionBetween(first, second);
      // Aligned dipole attraction falls off as 1/d⁴. Cap the force near contact.
      const attraction = 2.5 * (16 / Math.max(distance, 16)) ** 4;
      const relativeSpeed = (second.vx - first.vx) * normalX + (second.vy - first.vy) * normalY;
      const change = (attraction + 0.1 * relativeSpeed) * step / 2;
      first.vx += change * normalX;
      first.vy += change * normalY;
      second.vx -= change * normalX;
      second.vy -= change * normalY;

      for (const particle of pair.particles) {
        particle.x += particle.vx * step;
        particle.y += particle.vy * step;
        bounceAtWalls(particle, pair.bounds);
      }
      resolveContact(pair);
    }
  }

  function paintParticles() {
    for (const { particles } of pairs) {
      for (const { circle, x, y } of particles) {
        circle.setAttribute("cx", x);
        circle.setAttribute("cy", y);
      }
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

  function resizePair(pair, bounds) {
    const previous = pair.bounds;
    pair.bounds = bounds;
    for (const particle of pair.particles) {
      const { x, y, radius } = particle;
      const diameter = 2 * radius;
      const xFraction = (x - previous.left - radius) / (previous.right - previous.left - diameter);
      const yFraction = (y - radius) / (previous.height - diameter);
      particle.x = bounds.left + radius + xFraction * (bounds.right - bounds.left - diameter);
      particle.y = radius + yFraction * (bounds.height - diameter);
      bounceAtWalls(particle, bounds);
    }
    resolveContact(pair);
  }

  function placeParticles() {
    const { clientWidth: width, clientHeight: height } = document.documentElement;
    const { left, right } = site.getBoundingClientRect();
    const margins = [{ left: 0, right: left, height }, { left: right, right: width, height }];
    if (!wideScreen.matches || reducedMotion.matches || height / 2 < minimumPairSpace
        || margins.some(margin => margin.right - margin.left < minimumPairSpace)) {
      field.remove();
      syncAnimation();
      return;
    }

    if (!pairs) {
      pairs = margins.flatMap(bounds => colors.map((color, band) => createPair(color, bounds, band)));
    } else {
      pairs.forEach((pair, index) => resizePair(pair, margins[Math.floor(index / colors.length)]));
    }
    field.setAttribute("viewBox", `0 0 ${width} ${height}`);
    paintParticles();
    if (!field.isConnected) wrapper.before(field);
    syncAnimation();
  }

  window.addEventListener("resize", placeParticles);
  reducedMotion.addEventListener("change", placeParticles);
  document.addEventListener("visibilitychange", syncAnimation);
  placeParticles();
})();
