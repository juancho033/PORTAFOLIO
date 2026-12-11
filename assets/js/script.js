const root = document.documentElement;
const toggle = document.getElementById('themeToggle');
const navToggle = document.getElementById('navToggle');
const navMenu = document.getElementById('navMenu');
const navPanel = document.getElementById('navPanel');
const navBackdrop = document.getElementById('navBackdrop');
const navLinks = document.querySelectorAll('.nav-links a');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const applyTheme = (theme, persist = true) => {
  const next = theme === 'minimal' ? 'minimal' : 'brutal';
  root.setAttribute('data-theme', next);
  toggle.textContent = next === 'minimal' ? 'Minimalista' : 'Neobrutalista';
  if (persist) localStorage.setItem('theme-mode', next);
};

const saved = localStorage.getItem('theme-mode');
applyTheme(saved === 'minimal' ? 'minimal' : 'brutal', false);

toggle.addEventListener('click', (event) => {
  const current = root.getAttribute('data-theme');
  const next = current === 'brutal' ? 'minimal' : 'brutal';
  const switchTheme = () => applyTheme(next);

  if (reduceMotion.matches || typeof document.startViewTransition !== 'function') {
    switchTheme();
    return;
  }

  const rect = toggle.getBoundingClientRect();
  const x = event.clientX || (rect.left + rect.width / 2);
  const y = event.clientY || (rect.top + rect.height / 2);
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  root.style.setProperty('--vt-x', x + 'px');
  root.style.setProperty('--vt-y', y + 'px');
  root.style.setProperty('--vt-r', endRadius + 'px');
  root.classList.add('theme-vt');

  try {
    const transition = document.startViewTransition(() => {
      switchTheme();
    });
    transition.finished.finally(() => {
      root.classList.remove('theme-vt');
      root.style.removeProperty('--vt-x');
      root.style.removeProperty('--vt-y');
      root.style.removeProperty('--vt-r');
    });
  } catch {
    root.classList.remove('theme-vt');
    switchTheme();
  }
});

const setMenu = (open) => {
  navToggle.setAttribute('aria-expanded', String(open));
  navPanel.classList.toggle('is-open', open);
  navBackdrop.classList.toggle('is-open', open);
  document.body.classList.toggle('menu-open', open);
};

const menuController = new AbortController();
const menuSignal = menuController.signal;

navToggle.addEventListener('click', () => {
  setMenu(navToggle.getAttribute('aria-expanded') !== 'true');
}, { signal: menuSignal });

navMenu.addEventListener('click', (e) => {
  if (e.target.closest('a')) setMenu(false);
}, { signal: menuSignal });

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && navToggle.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    navToggle.focus();
  }
}, { signal: menuSignal });

document.addEventListener('click', (e) => {
  if (navToggle.getAttribute('aria-expanded') !== 'true') return;
  if (!e.target.closest('nav')) setMenu(false);
}, { signal: menuSignal });

const mobileQuery = window.matchMedia('(max-width: 860px)');
mobileQuery.addEventListener('change', () => setMenu(false), { signal: menuSignal });

const sections = [...navLinks]
  .map(link => document.querySelector(link.getAttribute('href')))
  .filter(Boolean);

const setActive = (id) => {
  navLinks.forEach(link => {
    const on = link.getAttribute('href') === '#' + id;
    link.classList.toggle('active', on);
    if (on) {
      link.setAttribute('aria-current', 'true');
    } else {
      link.removeAttribute('aria-current');
    }
  });
};

const spyController = new AbortController();
let spyFrame = 0;
let probeOffset = 120;

const measureProbe = () => {
  probeOffset = Math.max(120, (parseFloat(getComputedStyle(root).scrollPaddingTop) || 0) + 2);
};

const syncActiveLink = () => {
  spyFrame = 0;
  if (!sections.length) return;
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  const fromTop = window.scrollY + probeOffset;
  let current;
  if (window.scrollY >= maxScroll - 2) {
    current = sections[sections.length - 1];
  } else {
    current = sections[0];
    for (const section of sections) {
      if (section.getBoundingClientRect().top + window.scrollY > fromTop) break;
      current = section;
    }
  }
  setActive(current.id);
};

window.addEventListener('scroll', () => {
  if (spyFrame) return;
  spyFrame = requestAnimationFrame(syncActiveLink);
}, { passive: true, signal: spyController.signal });

window.addEventListener('resize', () => {
  measureProbe();
  syncActiveLink();
}, { signal: spyController.signal });

navLinks.forEach(link => {
  link.addEventListener('click', () => {
    setActive(link.getAttribute('href').slice(1));
  }, { signal: spyController.signal });
});

syncActiveLink();

// Scroll reveal (MacOS-like soft rise), staggered per section.
const revealController = new AbortController();
const revealSignal = revealController.signal;
root.classList.add('has-reveal');

const revealGroups = [
  ['.skills-group', '.section-header'],
  ['.project-card', '.projects-grid'],
  ['.cta-panel', '.cta'],
  ['.contact-link', '.contact-links']
];

const revealTargets = new Set();
revealGroups.forEach(([selector, parentSelector]) => {
  document.querySelectorAll(selector).forEach((el, index, list) => {
    el.classList.add('reveal');
    const parent = el.closest(parentSelector) || el.parentElement;
    const siblings = [...(parent?.querySelectorAll(selector) || list)];
    const localIndex = Math.max(0, siblings.indexOf(el));
    el.style.setProperty('--reveal-delay', `${Math.min(localIndex, 6) * 70}ms`);
    revealTargets.add(el);
  });
});

document.querySelectorAll('.section-header').forEach((header) => {
  if (header.closest('.hero-header')) return;
  header.classList.add('reveal');
  header.style.setProperty('--reveal-delay', '0ms');
  revealTargets.add(header);
});

if (reduceMotion.matches || !('IntersectionObserver' in window)) {
  revealTargets.forEach((el) => el.classList.add('is-visible'));
} else {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.14, rootMargin: '0px 0px -8% 0px' });

  revealTargets.forEach((el) => revealObserver.observe(el));
  window.addEventListener('pagehide', () => revealObserver.disconnect(), { signal: revealSignal });
}

// Subtle pointer tilt for hero card (desktop/fine pointer only).
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
const tiltCard = document.querySelector('[data-tilt]');
if (tiltCard && finePointer.matches && !reduceMotion.matches) {
  let tiltFrame = 0;
  let tiltX = 0;
  let tiltY = 0;

  const applyTilt = () => {
    tiltFrame = 0;
    tiltCard.style.setProperty('--tilt-x', tiltX.toFixed(2) + 'deg');
    tiltCard.style.setProperty('--tilt-y', tiltY.toFixed(2) + 'deg');
    tiltCard.style.setProperty('--tilt-lx', (50 + tiltX * 2).toFixed(1) + '%');
    tiltCard.style.setProperty('--tilt-ly', (35 - tiltY * 2).toFixed(1) + '%');
  };

  tiltCard.addEventListener('pointermove', (event) => {
    const rect = tiltCard.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    tiltY = (px - 0.5) * 6;
    tiltX = (0.5 - py) * 6;
    if (!tiltFrame) tiltFrame = requestAnimationFrame(applyTilt);
  }, { signal: revealSignal });

  tiltCard.addEventListener('pointerleave', () => {
    tiltX = 0;
    tiltY = 0;
    tiltCard.style.setProperty('--tilt-x', '0deg');
    tiltCard.style.setProperty('--tilt-y', '0deg');
    tiltCard.style.setProperty('--tilt-lx', '50%');
    tiltCard.style.setProperty('--tilt-ly', '35%');
  }, { signal: revealSignal });
}

// First-visit "swarm cursors build the page" intro.
// Plays once per browser (localStorage). Builds visible sections; on scroll builds what enters view.
const BUILD_KEY = 'portfolio-built-v1';
const shouldPlayBuildIntro = () => {
  if (reduceMotion.matches) return false;
  if (window.innerWidth < 720) return false;
  try {
    if (localStorage.getItem(BUILD_KEY) === '1') return false;
  } catch {
    return false;
  }
  return true;
};

const runBuildIntro = () => {
  const overlay = document.getElementById('buildOverlay');
  const cursorLayer = document.getElementById('buildCursors');
  const caption = document.getElementById('buildCaption');
  if (!overlay || !cursorLayer) {
    root.classList.remove('build-pending', 'build-playing');
    return;
  }

  const groups = [
    { selector: '.logo', count: 1 },
    { selector: '.nav-links li', count: 2 },
    { selector: '.theme-toggle', count: 1 },
    { selector: '.hero-eyebrow', count: 1 },
    { selector: '.hero-heading', count: 2 },
    { selector: '.hero-subheading, .hero-divider, .hero-meta', count: 2 },
    { selector: '.hero-actions .btn', count: 2 },
    { selector: '.overlay-card', count: 2 },
    { selector: '#habilidades .section-header', count: 1 },
    { selector: '#habilidades .skills-group', count: 2 },
    { selector: '#proyectos .section-header', count: 1 },
    { selector: '.project-card', count: 2 },
    { selector: '#contacto .cta-panel', count: 2 },
    { selector: 'footer .footer-card', count: 1 }
  ];

  const targets = [];
  const seen = new Set();
  groups.forEach((group) => {
    document.querySelectorAll(group.selector).forEach((el) => {
      if (seen.has(el)) return;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      seen.add(el);
      el.classList.add('build-block');
      targets.push({ el, count: group.count, built: false, building: false });
    });
  });

  if (!targets.length) {
    root.classList.remove('build-pending', 'build-playing');
    overlay.remove();
    return;
  }

  // Hide everything first; we'll build what is in view and keep watching scroll.
  targets.forEach((t) => t.el.classList.add('build-pending-block'));

  const palette = ['#FF6B5B', '#4F8CFF', '#34C759', '#F5B301', '#AF52DE', '#FF8A3D'];
  const labels = ['UI', 'CSS', 'JS', 'DEV', 'UX', 'WEB'];
  const maxCursors = Math.max(4, Math.min(6, Math.round(window.innerWidth / 260)));
  const cursors = [];

  const makeCursor = (color, index) => {
    const el = document.createElement('div');
    el.className = 'swarm-cursor';
    el.style.setProperty('--cursor-color', color);
    el.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M5 2.5L19 11.5L11.2 13.3L8.2 21.2L5 2.5Z" fill="currentColor" stroke="white" stroke-width="1.4" stroke-linejoin="round"/>
      </svg>
      <span class="cursor-label">${labels[index % labels.length]}</span>`;
    cursorLayer.appendChild(el);
    const startX = window.innerWidth * (0.18 + (index / Math.max(1, maxCursors - 1)) * 0.64);
    const startY = window.innerHeight * 0.32 + (index % 3) * 26;
    return { el, x: startX, y: startY, tx: startX, ty: startY, speed: 0.11 + Math.random() * 0.035 };
  };

  for (let i = 0; i < maxCursors; i += 1) {
    cursors.push(makeCursor(palette[i % palette.length], i));
  }

  const box = document.createElement('div');
  box.className = 'build-box';
  overlay.appendChild(box);

  let raf = 0;
  let activeTask = null;
  let activeProgress = 0;
  let building = false;
  let finished = false;
  let scrollTimer = 0;

  const wait = (ms) => new Promise((resolve) => { window.setTimeout(resolve, ms); });

  const isInViewport = (rect, margin = 110) => (
    rect.bottom > -margin && rect.top < window.innerHeight + margin && rect.right > -40 && rect.left < window.innerWidth + 40
  );

  const getPendingVisible = () => {
    const centerY = window.innerHeight * 0.42;
    return targets
      .filter((t) => !t.built && !t.building)
      .map((t) => {
        const r = t.el.getBoundingClientRect();
        const mid = r.top + r.height * 0.5;
        const visibleScore = isInViewport(r, 140) ? 0 : 10000;
        return { t, r, score: visibleScore + Math.abs(mid - centerY) + Math.max(0, r.top) * 0.15 };
      })
      .filter(({ r }) => isInViewport(r, 160))
      .sort((a, b) => a.score - b.score);
  };

  const placeBox = (rect, progress) => {
    const p = Math.max(0.08, Math.min(1, progress));
    const pad = 5;
    const w = Math.max(26, rect.width + pad * 2);
    const h = Math.max(24, rect.height + pad * 2);
    const left = Math.max(6, rect.left - pad);
    const top = Math.max(6, rect.top - pad);
    box.style.opacity = '1';
    box.style.width = `${(w * p).toFixed(1)}px`;
    box.style.height = `${(h * Math.min(1, p * 1.15)).toFixed(1)}px`;
    box.style.transform = `translate3d(${left}px, ${top}px, 0)`;
  };

  const hideBox = () => { box.style.opacity = '0'; };

  const moveCursors = () => {
    const now = performance.now() / 700;
    if (activeTask && activeTask.rect) {
      const r = activeTask.rect;
      const active = cursors.slice(0, Math.min(activeTask.count, cursors.length));
      active.forEach((cursor, i) => {
        const spread = (i - (active.length - 1) / 2) * 20;
        const xProg = Math.max(0.05, activeProgress);
        const yProg = i % 2 === 0 ? (0.2 + activeProgress * 0.7) : (0.8 - activeProgress * 0.55);
        cursor.tx = r.left + 8 + Math.max(18, r.width - 16) * xProg + spread;
        cursor.ty = r.top + 8 + Math.max(16, r.height - 16) * yProg;
      });
      cursors.forEach((cursor, i) => {
        if (active.includes(cursor)) return;
        cursor.tx = r.right + 30 + Math.cos(now + i * 0.9) * 24;
        cursor.ty = r.top + Math.min(r.height, 120) * 0.45 + Math.sin(now * 1.1 + i * 0.9) * 20;
      });
      placeBox(r, activeProgress);
    } else {
      const baseY = Math.min(window.innerHeight * 0.45, window.innerHeight - 120);
      cursors.forEach((cursor, i) => {
        cursor.tx = window.innerWidth * (0.2 + (i / Math.max(1, cursors.length - 1)) * 0.6) + Math.cos(now + i) * 30;
        cursor.ty = baseY + Math.sin(now * 1.15 + i) * 28;
      });
      hideBox();
    }
  };

  const animate = () => {
    moveCursors();
    cursors.forEach((cursor) => {
      cursor.x += (cursor.tx - cursor.x) * cursor.speed;
      cursor.y += (cursor.ty - cursor.y) * cursor.speed;
      cursor.el.style.transform = `translate3d(${cursor.x.toFixed(1)}px, ${cursor.y.toFixed(1)}px, 0)`;
    });
    raf = requestAnimationFrame(animate);
  };

  const buildTask = async (task) => {
    task.building = true;
    activeTask = task;
    activeProgress = 0;
    task.el.classList.add('build-building');
    if (caption) caption.querySelector('.build-caption-text').textContent = 'Armando tu portafolio...';

    const steps = 10;
    for (let s = 0; s <= steps; s += 1) {
      const r = task.el.getBoundingClientRect();
      task.rect = { left: r.left, top: r.top, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
      activeProgress = s / steps;
      // move the selection box color with the lead cursor
      const lead = cursors[0];
      if (lead) box.style.borderColor = getComputedStyle(lead.el).color;
      await wait(18);
    }

    task.el.classList.add('built', 'is-visible');
    task.el.classList.remove('build-pending-block', 'build-building');
    task.built = true;
    task.building = false;
    activeTask = null;
    activeProgress = 0;
    await wait(45);
  };

  const cleanup = () => {
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onResize);
  };

  const finish = async () => {
    if (finished) return;
    finished = true;
    cleanup();
    hideBox();
    if (caption) caption.classList.add('is-done');
    cursors.forEach((cursor, i) => {
      cursor.tx = window.innerWidth + 140 + i * 50;
      cursor.ty = -140 - i * 30;
    });
    await wait(380);
    cancelAnimationFrame(raf);
    root.classList.remove('build-playing');
    root.classList.add('build-done');
    overlay.remove();
    try { localStorage.setItem(BUILD_KEY, '1'); } catch {}
    window.setTimeout(() => root.classList.remove('build-pending', 'build-done'), 450);
  };

  const markIfOffscreen = (t) => {
    if (t.built || t.building) return;
    const r = t.el.getBoundingClientRect();
    // If user already scrolled past it (above viewport), reveal it so scrolling up doesn't show blanks.
    if (r.bottom < -140) {
      t.built = true;
      t.el.classList.add('built', 'is-visible');
      t.el.classList.remove('build-pending-block', 'build-building');
    }
  };

  const pump = async () => {
    if (building || finished) return;
    building = true;
    root.classList.add('build-playing');
    if (caption) {
      const text = caption.querySelector('.build-caption-text');
      if (text) text.textContent = 'Armando tu portafolio...';
    }

    while (!finished) {
      // Reveal blocks the user already passed.
      targets.forEach(markIfOffscreen);

      const pendingVisible = getPendingVisible();
      if (!pendingVisible.length) break;

      // Build visible items in order of where the user is looking.
      const next = pendingVisible[0];
      if (next) {
        const r = next.t.el.getBoundingClientRect();
        if (isInViewport(r, 160)) {
          await buildTask(next.t);
        } else {
          next.t.building = false;
        }
      }
      await wait(10);

      if (targets.every((t) => t.built)) {
        await finish();
        return;
      }
    }

    building = false;
    activeTask = null;
    hideBox();

    // If everything got built (including passed blocks), finish.
    targets.forEach(markIfOffscreen);
    if (targets.every((t) => t.built)) {
      await finish();
    }
  };

  const onScroll = () => {
    if (finished) return;
    window.clearTimeout(scrollTimer);
    scrollTimer = window.setTimeout(() => { pump().catch(() => {}); }, 40);
  };

  const onResize = () => {
    if (finished) return;
    pump().catch(() => {});
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize);

  // Safety: never trap the page hidden.
  window.setTimeout(() => {
    if (finished) return;
    targets.forEach((t) => { t.el.classList.add('built'); t.el.classList.remove('build-pending-block', 'build-building'); });
    finish().catch(() => {
      overlay.remove();
      root.classList.remove('build-pending', 'build-playing', 'build-done');
    });
  }, 10000);

  raf = requestAnimationFrame(animate);
  root.classList.add('build-playing');

  window.setTimeout(() => {
    pump().catch(() => {
      cancelAnimationFrame(raf);
      cleanup();
      targets.forEach((t) => { t.el.classList.add('built', 'is-visible'); t.el.classList.remove('build-pending-block', 'build-building'); });
      try { localStorage.setItem(BUILD_KEY, '1'); } catch {}
      overlay.remove();
      root.classList.remove('build-pending', 'build-playing', 'build-done');
    });
  }, 80);
};

if (root.classList.contains('build-pending')) {
  if (shouldPlayBuildIntro()) {
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(runBuildIntro).catch(runBuildIntro);
    } else {
      runBuildIntro();
    }
  } else {
    root.classList.remove('build-pending');
    const overlay = document.getElementById('buildOverlay');
    if (overlay) overlay.remove();
  }
}

const contactController = new AbortController();
const copyButtons = document.querySelectorAll('[data-copy]');
const contactStatus = document.getElementById('contactStatus');

copyButtons.forEach(btn => {
  btn.addEventListener('click', async () => {
    const value = btn.dataset.copy;
    let ok = false;
    try {
      await navigator.clipboard.writeText(value);
      ok = true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      try {
        ta.select();
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      } finally {
        document.body.removeChild(ta);
      }
    }
    btn.classList.toggle('is-copied', ok);
    if (contactStatus) {
      contactStatus.textContent = ok
        ? value + ' copiado al portapapeles.'
        : 'No se pudo copiar. El ID es ' + value;
    }
    if (ok) {
      setTimeout(() => btn.classList.remove('is-copied'), 1600);
    }
  }, { signal: contactController.signal });
});








