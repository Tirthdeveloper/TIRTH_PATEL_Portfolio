(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rootEl = document.documentElement;

  /* --------------------------------------------------------------------------
     1. Toast Live Region
  -------------------------------------------------------------------------- */
  const toastRegion = document.getElementById('toast-region');
  let toastTimer = null;

  function showToast(msg) {
    if (!toastRegion) return;
    toastRegion.textContent = '';
    const item = document.createElement('div');
    item.className = 'toast-item';
    item.textContent = msg;
    toastRegion.appendChild(item);
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastRegion.textContent = '';
    }, 3000);
  }

  /* --------------------------------------------------------------------------
     2. Hanging Pull-Cord Lamp: Pendulum Swing + Radial Theme Spread
  -------------------------------------------------------------------------- */
  const hangingLamp = document.getElementById('hanging-lamp');
  const lampWireBulb = document.getElementById('lamp-wire-bulb');
  const lampBulb = document.getElementById('lamp-bulb');
  const pullCordBtn = document.getElementById('pull-cord-btn');
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');

  function applyTheme(theme) {
    const isLight = theme === 'light';
    rootEl.setAttribute('data-theme', theme);
    if (pullCordBtn) {
      pullCordBtn.setAttribute('aria-pressed', String(isLight));
      pullCordBtn.setAttribute(
        'aria-label',
        isLight ? 'Pull cord to switch to dark mode' : 'Pull cord to switch to light mode'
      );
    }
    if (themeColorMeta) {
      themeColorMeta.setAttribute('content', isLight ? '#f5f2eb' : '#121211');
    }
  }

  let savedTheme = 'dark';
  try {
    const stored = localStorage.getItem('tp-ref-theme');
    if (stored === 'light' || stored === 'dark') savedTheme = stored;
  } catch {
    savedTheme = 'dark';
  }
  applyTheme(savedTheme);

  /* Smooth Delta-Time Pendulum Physics (zero high-refresh jitter) */
  let bulbAngle = 0;
  let bulbVel = 0;
  let displayBulb = 0;
  let cordAngle = 0;
  let cordVel = 0;
  let displayCord = 0;
  let cordPull = 0;
  let cordPullTarget = 0;
  let lampRaf = null;
  let lastLampTs = null;
  let lastPointerX = null;
  let smoothDx = 0;

  function stepLampPhysics(ts) {
    if (lastLampTs === null) lastLampTs = ts;
    const dt = Math.min(0.032, Math.max(0.004, (ts - lastLampTs) / 1000));
    lastLampTs = ts;

    // Slow, weighty pendulum: ~2s natural period, gentle viscous damping
    const k = 10.24;
    const c = 1.45;

    const bulbAcc = -k * bulbAngle - c * bulbVel;
    bulbVel += bulbAcc * dt;
    bulbAngle = Math.max(-16, Math.min(16, bulbAngle + bulbVel * dt));

    const cordAcc = -(k * 1.15) * cordAngle - (c * 1.1) * cordVel;
    cordVel += cordAcc * dt;
    cordAngle = Math.max(-18, Math.min(18, cordAngle + cordVel * dt));

    const follow = 1 - Math.exp(-18 * dt);
    displayBulb += (bulbAngle - displayBulb) * follow;
    displayCord += (cordAngle - displayCord) * follow;
    cordPull += (cordPullTarget - cordPull) * (1 - Math.exp(-14 * dt));

    if (lampWireBulb) {
      lampWireBulb.style.setProperty('--bulb-angle', `${displayBulb.toFixed(2)}deg`);
    }
    if (pullCordBtn) {
      pullCordBtn.style.setProperty('--cord-angle', `${displayCord.toFixed(2)}deg`);
      pullCordBtn.style.setProperty('--cord-pull', `${cordPull.toFixed(2)}px`);
    }

    const settled =
      Math.abs(bulbAngle) < 0.04 &&
      Math.abs(bulbVel) < 0.08 &&
      Math.abs(cordAngle) < 0.04 &&
      Math.abs(cordVel) < 0.08 &&
      Math.abs(cordPull - cordPullTarget) < 0.08;

    if (settled) {
      bulbAngle = 0;
      bulbVel = 0;
      displayBulb = 0;
      cordAngle = 0;
      cordVel = 0;
      displayCord = 0;
      lastLampTs = null;
      lampRaf = null;
      return;
    }
    lampRaf = requestAnimationFrame(stepLampPhysics);
  }

  function startLampRaf() {
    if (!lampRaf) {
      lastLampTs = null;
      lampRaf = requestAnimationFrame(stepLampPhysics);
    }
  }

  function kickLamp(impulseDegPerSec) {
    if (prefersReducedMotion) return;
    bulbVel = Math.max(-34, Math.min(34, bulbVel + impulseDegPerSec));
    cordVel = Math.max(-40, Math.min(40, cordVel + impulseDegPerSec * 1.15));
    startLampRaf();
  }

  if (!prefersReducedMotion && window.matchMedia('(pointer: fine)').matches && hangingLamp) {
    window.addEventListener(
      'pointermove',
      (e) => {
        const dx = lastPointerX === null ? 0 : e.clientX - lastPointerX;
        lastPointerX = e.clientX;
        smoothDx = smoothDx * 0.78 + dx * 0.22;

        const rect = hangingLamp.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dist = Math.hypot(e.clientX - cx, e.clientY - cy);

        if (dist < 220 && Math.abs(smoothDx) > 1.2) {
          const factor = 1 - dist / 220;
          kickLamp(Math.max(-9, Math.min(9, smoothDx * 0.65 * factor)));
        }
      },
      { passive: true }
    );

    pullCordBtn?.addEventListener('pointerenter', () => {
      cordPullTarget = 5;
      kickLamp(14);
    });

    pullCordBtn?.addEventListener('pointerleave', () => {
      cordPullTarget = 0;
      startLampRaf();
    });
  }

  pullCordBtn?.addEventListener('click', () => {
    if (!prefersReducedMotion) {
      cordPullTarget = 16;
      kickLamp(-18);
      window.setTimeout(() => {
        cordPullTarget = 0;
        startLampRaf();
      }, 180);
    }

    const nextTheme = rootEl.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    try {
      localStorage.setItem('tp-ref-theme', nextTheme);
    } catch {
      // Ignore restricted storage
    }

    const bulbTarget = lampBulb || pullCordBtn;
    const rect = bulbTarget.getBoundingClientRect();
    const ox = rect.left + rect.width / 2;
    const oy = rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(ox, window.innerWidth - ox),
      Math.max(oy, window.innerHeight - oy)
    );

    if (!document.startViewTransition || prefersReducedMotion) {
      applyTheme(nextTheme);
      showToast(nextTheme === 'light' ? 'Lights ON — Warm Paper Mode' : 'Lights OFF — Charcoal Mode');
      return;
    }

    rootEl.classList.add('is-vt');
    const transition = document.startViewTransition(() => {
      applyTheme(nextTheme);
    });

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${ox}px ${oy}px)`,
              `circle(${endRadius}px at ${ox}px ${oy}px)`
            ]
          },
          {
            duration: 680,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)'
          }
        );
      })
      .catch(() => {
        // Ignore aborted view transitions
      });

    transition.finished.finally(() => {
      rootEl.classList.remove('is-vt');
    });

    showToast(nextTheme === 'light' ? 'Lights ON — Warm Paper Mode' : 'Lights OFF — Charcoal Mode');
  });

  /* --------------------------------------------------------------------------
     2b. Portrait Cursor Paint-Trail Color Reveal (each spot stays colored 2s)
  -------------------------------------------------------------------------- */
  const portraitStage = document.getElementById('portrait-stage');
  const portraitImg = document.getElementById('hero-portrait-img');
  const portraitCanvas = document.getElementById('portrait-color-canvas');

  if (portraitStage && portraitImg && portraitCanvas && !prefersReducedMotion) {
    const ctx = portraitCanvas.getContext('2d');
    const maskCanvas = document.createElement('canvas');
    const maskCtx = maskCanvas.getContext('2d');

    if (ctx && maskCtx) {
      const TRAIL_DURATION_MS = 2000;
      const HOLD_MS = 1200;
      const stamps = [];
      let trailRaf = null;
      let lastPt = null;
      let cssW = 0;
      let cssH = 0;

      const sizeCanvases = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        cssW = portraitStage.clientWidth;
        cssH = portraitStage.clientHeight;
        if (!cssW || !cssH) return;
        const w = Math.round(cssW * dpr);
        const h = Math.round(cssH * dpr);
        if (portraitCanvas.width !== w || portraitCanvas.height !== h) {
          portraitCanvas.width = w;
          portraitCanvas.height = h;
          maskCanvas.width = w;
          maskCanvas.height = h;
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          maskCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      };

      sizeCanvases();
      window.addEventListener('resize', sizeCanvases, { passive: true });

      const addStamp = (x, y, r) => {
        const now = performance.now();
        stamps.push({ x, y, r, bornAt: now });
        if (stamps.length > 260) stamps.shift();
      };

      const addTrailTo = (x, y, r) => {
        if (!lastPt) {
          addStamp(x, y, r);
          lastPt = { x, y };
          return;
        }
        const dx = x - lastPt.x;
        const dy = y - lastPt.y;
        const dist = Math.hypot(dx, dy);
        const step = 14;
        if (dist > step) {
          const steps = Math.min(24, Math.floor(dist / step));
          for (let i = 1; i <= steps; i += 1) {
            const t = i / steps;
            addStamp(lastPt.x + dx * t, lastPt.y + dy * t, r);
          }
        } else {
          addStamp(x, y, r);
        }
        lastPt = { x, y };
      };

      const drawTrail = (now) => {
        if (!cssW || !cssH) sizeCanvases();

        while (stamps.length && now - stamps[0].bornAt >= TRAIL_DURATION_MS) {
          stamps.shift();
        }

        ctx.clearRect(0, 0, cssW, cssH);

        if (!stamps.length || !portraitImg.complete || !portraitImg.naturalWidth) {
          trailRaf = stamps.length ? requestAnimationFrame(drawTrail) : null;
          return;
        }

        maskCtx.clearRect(0, 0, cssW, cssH);

        for (let i = 0; i < stamps.length; i += 1) {
          const s = stamps[i];
          const age = now - s.bornAt;
          let alpha = 1;
          if (age > HOLD_MS) {
            const fadeT = (age - HOLD_MS) / (TRAIL_DURATION_MS - HOLD_MS);
            alpha = Math.max(0, 1 - fadeT * fadeT);
          }
          if (alpha <= 0.01) continue;

          const grad = maskCtx.createRadialGradient(s.x, s.y, s.r * 0.12, s.x, s.y, s.r);
          grad.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
          grad.addColorStop(0.55, `rgba(255, 255, 255, ${(alpha * 0.72).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          maskCtx.fillStyle = grad;
          maskCtx.beginPath();
          maskCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          maskCtx.fill();
        }

        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.drawImage(maskCanvas, 0, 0, cssW, cssH);
        ctx.globalCompositeOperation = 'source-in';

        const imgW = portraitImg.naturalWidth;
        const imgH = portraitImg.naturalHeight;
        const scale = Math.max(cssW / imgW, cssH / imgH);
        const drawW = imgW * scale;
        const drawH = imgH * scale;
        const dx = (cssW - drawW) * 0.5;
        const dy = (cssH - drawH) * 0.16;

        ctx.drawImage(portraitImg, dx, dy, drawW, drawH);
        ctx.restore();

        trailRaf = requestAnimationFrame(drawTrail);
      };

      const startTrailLoop = () => {
        if (!trailRaf) {
          trailRaf = requestAnimationFrame(drawTrail);
        }
      };

      const getLocalXY = (e) => {
        const rect = portraitStage.getBoundingClientRect();
        return {
          x: e.clientX - rect.left,
          y: e.clientY - rect.top
        };
      };

      portraitStage.addEventListener('pointerenter', (e) => {
        const pt = getLocalXY(e);
        lastPt = pt;
        addStamp(pt.x, pt.y, e.pointerType === 'mouse' ? 88 : 125);
        startTrailLoop();
      });

      portraitStage.addEventListener('pointerdown', (e) => {
        const pt = getLocalXY(e);
        lastPt = pt;
        addStamp(pt.x, pt.y, e.pointerType === 'mouse' ? 95 : 135);
        startTrailLoop();
      });

      portraitStage.addEventListener('pointermove', (e) => {
        const pt = getLocalXY(e);
        addTrailTo(pt.x, pt.y, e.pointerType === 'mouse' ? 85 : 120);
        startTrailLoop();
      });

      portraitStage.addEventListener('pointerleave', () => {
        lastPt = null;
      });
    }
  }

  /* --------------------------------------------------------------------------
     3. Mobile Navigation Drawer & Scroll Progress Fallback
  -------------------------------------------------------------------------- */
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const mobileDrawer = document.getElementById('mobile-nav-drawer');

  function setMobileMenu(open) {
    if (!mobileMenuBtn || !mobileDrawer) return;
    mobileMenuBtn.setAttribute('aria-expanded', String(open));
    mobileDrawer.hidden = !open;
  }

  mobileMenuBtn?.addEventListener('click', () => {
    const open = mobileMenuBtn.getAttribute('aria-expanded') === 'true';
    setMobileMenu(!open);
  });

  mobileDrawer?.querySelectorAll('a, button').forEach((el) => {
    el.addEventListener('click', () => setMobileMenu(false));
  });

  if (!CSS.supports('animation-timeline: scroll()')) {
    const updateScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      rootEl.style.setProperty('--scroll-ratio', ratio.toFixed(4));
    };
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
  }

  /* Active Nav Tracking */
  const navLinks = Array.from(document.querySelectorAll('.primary-nav a.nav-link'));
  const sections = Array.from(document.querySelectorAll('main > section[id]'));
  if (navLinks.length && sections.length) {
    const navObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = entry.target.getAttribute('id');
          navLinks.forEach((link) => {
            link.classList.toggle('active', link.getAttribute('href') === `#${id}`);
          });
        }
      },
      { rootMargin: '-35% 0px -55% 0px' }
    );
    sections.forEach((sec) => navObserver.observe(sec));
  }

  /* --------------------------------------------------------------------------
     4. Spiral Notebook Role Switcher
  -------------------------------------------------------------------------- */
  const notebookBtn = document.getElementById('notebook-cycle-btn');
  const notebookText = document.getElementById('notebook-role-text');
  const notebookRoles = [
    'AI / ML & Data Engineer',
    'Python & XGBoost Builder',
    'Computer Vision (YOLOv8)',
    'Power BI & SQL Analyst'
  ];
  let roleIdx = 0;

  function cycleNotebookRole() {
    if (!notebookText) return;
    notebookText.classList.add('is-swapping');
    window.setTimeout(() => {
      roleIdx = (roleIdx + 1) % notebookRoles.length;
      notebookText.textContent = notebookRoles[roleIdx];
      notebookText.classList.remove('is-swapping');
    }, 180);
  }

  notebookBtn?.addEventListener('click', cycleNotebookRole);

  /* --------------------------------------------------------------------------
     5. Systems Workbench (Interactive 4-Stage Pipeline + Telemetry Simulator)
  -------------------------------------------------------------------------- */
  const STAGES = {
    bi: {
      title: 'Power BI & Excel Analytics',
      subtitle: 'SALES KPIS · CROP BI · 250K+ DIABETES RECORDS',
      projectKey: 'sales-dashboard',
      steps: [
        'Data Cleaning & Wrangling (250K+ Healthcare & Sales Rows)',
        'Excel Pivot Tables, VLOOKUP & Stakeholder Charts',
        'Power BI Interactive Dashboards (10+ Business KPIs)',
        'Agricultural Crop Recommendation Environmental BI'
      ],
      metrics: [
        { val: '250K+', key: 'PATIENT RECORDS', accent: true },
        { val: '10+ KPIs', key: 'SALES TRACKED', accent: false },
        { val: '3 Suites', key: 'BI DASHBOARDS', accent: false }
      ],
      telTitle: 'BI TELEMETRY // POWER BI + EXCEL',
      telMeta: 'RETAIL · HEALTH · AGRI',
      scenarios: [
        {
          label: 'SALES · 10+ KPIS',
          input: 'Regional revenue · Category margin · YoY growth',
          verdict: '→ TRACKED (98%)',
          bars: [
            { name: 'KPI Coverage', pct: 95 },
            { name: 'Data Cleanliness', pct: 98 },
            { name: 'Regional Slice', pct: 88 },
            { name: 'Refresh Ready', pct: 94 }
          ]
        },
        {
          label: 'DIABETES · 250K+',
          input: '250,000+ patient records · Excel Pivot & Slicers',
          verdict: '→ RISK PROFILED',
          bars: [
            { name: 'Row Integrity', pct: 97 },
            { name: 'Pivot Accuracy', pct: 96 },
            { name: 'Risk Segments', pct: 89 },
            { name: 'Report Clarity', pct: 92 }
          ]
        },
        {
          label: 'CROP BI · SOIL',
          input: 'N-P-K soil levels · Rainfall · pH recommendations',
          verdict: '→ OPTIMAL CROP',
          bars: [
            { name: 'Soil Factors', pct: 91 },
            { name: 'Climate Match', pct: 87 },
            { name: 'Crop Fit Score', pct: 93 },
            { name: 'Decision Yield', pct: 90 }
          ]
        }
      ]
    },
    sql: {
      title: 'Relational SQL & Python EDA',
      subtitle: 'HOSPITAL MYSQL SCHEMA · AQI 9K+ · INDIA ECONOMY 12-YR',
      projectKey: 'hospital-sql',
      steps: [
        'Relational MySQL Schema Across 5+ Linked Clinical Tables',
        'Advanced Multi-Table SQL Joins, Subqueries & Aggregations',
        '9,000+ AQI Sensor Records Cleaned & Correlated (Python)',
        '12-Year India Economy EDA (2011–2023 GDP & Inflation)'
      ],
      metrics: [
        { val: '5+ Tables', key: 'MYSQL SCHEMA', accent: true },
        { val: '9,000+', key: 'AQI RECORDS', accent: false },
        { val: '12 Years', key: 'MACRO DATA', accent: false }
      ],
      telTitle: 'DATA & SQL ENGINE // MYSQL + PANDAS',
      telMeta: '3NF JOINS · STATISTICAL EDA',
      scenarios: [
        {
          label: 'HOSPITAL · SQL',
          input: 'Patients · Doctors · Visits · Billing (5+ tables)',
          verdict: '→ 3NF VERIFIED',
          bars: [
            { name: 'Join Coverage', pct: 96 },
            { name: 'Subquery Depth', pct: 91 },
            { name: 'Normalization', pct: 100 },
            { name: 'Query Speed', pct: 94 }
          ]
        },
        {
          label: 'AQI · 9K+ ROWS',
          input: '2004–2005 pollutants · PM2.5, PM10, NO2, CO',
          verdict: '→ SEASONAL TREND',
          bars: [
            { name: 'Cleaning Rate', pct: 97 },
            { name: 'Outlier Guard', pct: 89 },
            { name: 'Correlation R', pct: 86 },
            { name: 'Visual Clarity', pct: 93 }
          ]
        },
        {
          label: 'INDIA · 2011–23',
          input: '12-year GDP growth, inflation & sector variance',
          verdict: '→ MACRO KPI READY',
          bars: [
            { name: '12-Yr Coverage', pct: 100 },
            { name: 'Sector Split', pct: 90 },
            { name: 'Inflation Fit', pct: 85 },
            { name: 'Policy Insights', pct: 92 }
          ]
        }
      ]
    },
    ml: {
      title: 'Machine Learning & Early Warning',
      subtitle: 'NER LANDSLIDE FASTAPI · 8 NORTH EASTERN STATES',
      projectKey: 'ner-landslide',
      steps: [
        'Rainfall, Soil Moisture & Terrain Feature Engineering',
        'Supervised Classification (Scikit-learn & XGBoost)',
        'Interactive Leaflet GIS Risk Map Across 8 NE States',
        'Deployed on Vercel with Models Hosted on Hugging Face'
      ],
      metrics: [
        { val: '94.6%', key: 'MODEL ACCURACY', accent: true },
        { val: '8 NER', key: 'STATES MONITORED', accent: false },
        { val: '<3s', key: 'ALERT DISPATCH', accent: false }
      ],
      telTitle: 'LANDSLIDE RISK SCORING // XGBOOST + ML',
      telMeta: '8 STATES · LEAFLET GIS',
      scenarios: [
        {
          label: 'LOW · 18%',
          input: '42mm rain · Guwahati slope · stable moisture',
          verdict: '→ MONITOR (18%)',
          bars: [
            { name: 'Rainfall Load', pct: 24 },
            { name: 'Soil Moisture', pct: 31 },
            { name: 'Slope Gradient', pct: 38 },
            { name: 'Safety Score', pct: 88 }
          ]
        },
        {
          label: 'HIGH · 76%',
          input: '148mm rain · Meghalaya ridge · saturated soil',
          verdict: '→ WARN + SMS (76%)',
          bars: [
            { name: 'Rainfall Load', pct: 79 },
            { name: 'Soil Moisture', pct: 82 },
            { name: 'Slope Gradient', pct: 74 },
            { name: 'Alert Readiness', pct: 95 }
          ]
        },
        {
          label: 'CRITICAL · 94%',
          input: '220mm cloudburst · Sikkim corridor · debris detected',
          verdict: '→ EVACUATE (94%)',
          bars: [
            { name: 'Rainfall Load', pct: 96 },
            { name: 'Soil Moisture', pct: 93 },
            { name: 'Slope Gradient', pct: 91 },
            { name: 'Twilio Dispatch', pct: 99 }
          ]
        }
      ]
    },
    genai: {
      title: 'Computer Vision & GenAI Alerts',
      subtitle: 'YOLOV8 HAZARD VISION · GROQ LLM · TWILIO AUTOMATION',
      projectKey: 'ner-landslide',
      steps: [
        'YOLOv8 + OpenCV Real-Time Field Hazard Detection',
        'Live Weather Telemetry Fusion via FastAPI REST API',
        'Groq LLM & LangChain Multilingual Alert Generation',
        'Automated Email & Twilio SMS Alert Routing'
      ],
      metrics: [
        { val: 'YOLOv8', key: 'VISION MODEL', accent: true },
        { val: 'Groq', key: 'MULTILINGUAL LLM', accent: false },
        { val: 'Twilio', key: 'SMS & EMAIL', accent: false }
      ],
      telTitle: 'VISION & GENAI PIPELINE // YOLOV8 + GROQ',
      telMeta: 'OPENCV · FASTAPI · TWILIO',
      scenarios: [
        {
          label: 'CLEAR ROAD',
          input: 'Field camera frame · no crack/debris bbox',
          verdict: '→ CLEAR (0.04)',
          bars: [
            { name: 'YOLO Conf', pct: 12 },
            { name: 'Frame FPS', pct: 94 },
            { name: 'Groq Latency', pct: 96 },
            { name: 'System Ready', pct: 99 }
          ]
        },
        {
          label: 'CRACK DETECTED',
          input: 'YOLOv8 road fissure · moderate hazard advisory',
          verdict: '→ GROQ BRIEFING',
          bars: [
            { name: 'YOLO Conf', pct: 84 },
            { name: 'Geo Tagging', pct: 92 },
            { name: 'Groq Summary', pct: 95 },
            { name: 'Email Alert', pct: 97 }
          ]
        },
        {
          label: 'DEBRIS BLOCK',
          input: 'Slope slide on highway · multilingual SMS dispatched',
          verdict: '→ TWILIO SENT',
          bars: [
            { name: 'YOLO Conf', pct: 95 },
            { name: 'Risk Fusion', pct: 97 },
            { name: 'Multilingual', pct: 98 },
            { name: 'SMS Delivery', pct: 100 }
          ]
        }
      ]
    }
  };

  let activeStageKey = 'ml';
  let activeScenarioIdx = 0;

  const stageTabs = Array.from(document.querySelectorAll('.stage-tab'));
  const wbTitle = document.getElementById('wb-title');
  const wbSubtitle = document.getElementById('wb-subtitle');
  const wbSteps = document.getElementById('wb-steps');
  const wbMetrics = document.getElementById('wb-metrics');
  const wbRoomBtn = document.getElementById('wb-room-btn');
  const telTitle = document.getElementById('tel-title');
  const telMeta = document.getElementById('tel-meta');
  const scenarioTabs = document.getElementById('scenario-tabs');
  const telInput = document.getElementById('tel-status-input');
  const telVerdict = document.getElementById('tel-status-verdict');
  const telBars = document.getElementById('tel-bars');

  function renderScenario(stage, idx) {
    activeScenarioIdx = idx;
    const sc = stage.scenarios[idx] || stage.scenarios[0];

    scenarioTabs?.querySelectorAll('.scenario-btn').forEach((btn, i) => {
      btn.classList.toggle('is-active', i === idx);
    });

    if (telInput) telInput.textContent = sc.input;
    if (telVerdict) telVerdict.textContent = sc.verdict;

    if (telBars) {
      telBars.replaceChildren(
        ...sc.bars.map((bar) => {
          const row = document.createElement('div');
          row.className = 'tel-bar-row';

          const label = document.createElement('span');
          label.className = 'tel-bar-label';
          label.textContent = bar.name;

          const track = document.createElement('div');
          track.className = 'tel-bar-track';

          const fill = document.createElement('div');
          fill.className = 'tel-bar-fill';
          fill.style.setProperty('--w', `${bar.pct}%`);
          track.appendChild(fill);

          const pct = document.createElement('span');
          pct.className = 'tel-bar-pct';
          pct.textContent = `${bar.pct}%`;

          row.append(label, track, pct);
          return row;
        })
      );
    }
  }

  function renderStage(key) {
    const stage = STAGES[key];
    if (!stage) return;
    activeStageKey = key;

    stageTabs.forEach((tab) => {
      const isSelected = tab.getAttribute('data-stage') === key;
      tab.classList.toggle('is-active', isSelected);
      tab.setAttribute('aria-selected', String(isSelected));
    });

    if (wbTitle) wbTitle.textContent = stage.title;
    if (wbSubtitle) wbSubtitle.textContent = stage.subtitle;
    if (telTitle) telTitle.textContent = stage.telTitle;
    if (telMeta) telMeta.textContent = stage.telMeta;

    if (wbSteps) {
      wbSteps.replaceChildren(
        ...stage.steps.map((text, idx) => {
          const li = document.createElement('li');
          const num = document.createElement('span');
          num.className = 'step-num';
          num.textContent = `0${idx + 1}`;
          const span = document.createElement('span');
          span.textContent = text;
          li.append(num, span);
          return li;
        })
      );
    }

    if (wbMetrics) {
      wbMetrics.replaceChildren(
        ...stage.metrics.map((m) => {
          const box = document.createElement('div');
          box.className = `wb-metric-cell${m.accent ? ' is-accent' : ''}`;
          const val = document.createElement('span');
          val.className = 'wb-metric-val';
          val.textContent = m.val;
          const k = document.createElement('span');
          k.className = 'wb-metric-key';
          k.textContent = m.key;
          box.append(val, k);
          return box;
        })
      );
    }

    if (scenarioTabs) {
      scenarioTabs.replaceChildren(
        ...stage.scenarios.map((sc, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `scenario-btn${idx === 0 ? ' is-active' : ''}`;
          btn.textContent = sc.label;
          btn.addEventListener('click', () => renderScenario(stage, idx));
          return btn;
        })
      );
    }

    renderScenario(stage, 0);
  }

  stageTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      renderStage(tab.getAttribute('data-stage'));
    });
  });

  renderStage('ml');

  wbRoomBtn?.addEventListener('click', () => {
    const stage = STAGES[activeStageKey];
    if (stage) openProjectModal(stage.projectKey);
  });

  /* Run Pipeline Trace Sequence */
  const runTraceBtn = document.getElementById('run-trace-btn');
  let traceTimer = null;
  runTraceBtn?.addEventListener('click', () => {
    const order = ['bi', 'sql', 'ml', 'genai'];
    let step = 0;
    window.clearInterval(traceTimer);
    renderStage(order[0]);
    showToast('Running live pipeline trace...');
    traceTimer = window.setInterval(() => {
      step += 1;
      if (step >= order.length) {
        window.clearInterval(traceTimer);
        showToast('Pipeline trace complete (4/4 stages operational).');
        return;
      }
      renderStage(order[step]);
    }, 1050);
  });

  /* --------------------------------------------------------------------------
     6. My Story Scroll-Linked Sticky Year Indicator
  -------------------------------------------------------------------------- */
  const storyItems = Array.from(document.querySelectorAll('.story-item'));
  const storyYear = document.getElementById('story-year');
  const storyRange = document.getElementById('story-range');
  const storyIndex = document.getElementById('story-index');
  const storyLineFill = document.getElementById('story-line-fill');

  if (storyItems.length) {
    const storyObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target;
          storyItems.forEach((item) => item.classList.toggle('is-active', item === el));
          if (storyYear) storyYear.textContent = el.getAttribute('data-year') || '2026';
          if (storyRange) storyRange.textContent = el.getAttribute('data-range') || '';
          if (storyIndex) storyIndex.textContent = el.getAttribute('data-idx') || '01 / 04';
          if (storyLineFill) storyLineFill.style.inlineSize = el.getAttribute('data-pct') || '25%';
        }
      },
      { rootMargin: '-38% 0px -45% 0px', threshold: 0 }
    );
    storyItems.forEach((item) => storyObserver.observe(item));
  }

  /* --------------------------------------------------------------------------
     7. Scroll Reveal Fallback & Category Filters
  -------------------------------------------------------------------------- */
  const supportsViewTimeline = CSS.supports('(animation-timeline: view()) and (animation-range: entry)');
  const revealItems = Array.from(document.querySelectorAll('.reveal'));

  if (prefersReducedMotion || supportsViewTimeline) {
    revealItems.forEach((el) => el.classList.add('is-visible'));
  } else if (revealItems.length) {
    document.querySelectorAll('.cards-grid-4').forEach((grid) => {
      grid.querySelectorAll('.reveal').forEach((card, i) => {
        card.style.setProperty('--reveal-delay', `${Math.min(i * 60, 300)}ms`);
      });
    });

    const revealObs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          entry.target.classList.toggle('is-visible', entry.isIntersecting);
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -20px 0px' }
    );
    revealItems.forEach((el) => revealObs.observe(el));
  }

  function setupFilter(btnSelector, itemSelector, filterAttr, itemAttr) {
    const buttons = Array.from(document.querySelectorAll(btnSelector));
    const items = Array.from(document.querySelectorAll(itemSelector));
    if (!buttons.length || !items.length) return;

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute(filterAttr);
        buttons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', String(active));
        });

        items.forEach((item) => {
          const show = target === 'all' || item.getAttribute(itemAttr) === target;
          item.classList.toggle('is-filtered-out', !show);
          if (show && !prefersReducedMotion) {
            item.classList.remove('filter-pop');
            void item.offsetWidth;
            item.classList.add('filter-pop');
            item.addEventListener(
              'animationend',
              () => item.classList.remove('filter-pop'),
              { once: true }
            );
          }
        });
      });
    });
  }

  setupFilter('[data-project-filter]', '[data-project-cat]', 'data-project-filter', 'data-project-cat');
  setupFilter('[data-cred-filter]', '[data-cred-cat]', 'data-cred-filter', 'data-cred-cat');

  /* --------------------------------------------------------------------------
     8. Native Top-Layer Dialog Pop-Ups (Entry/Exit + Fallbacks)
  -------------------------------------------------------------------------- */
  let supportsDisplayTransition;
  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
      return false;
    }
    const probe = document.createElement('div');
    probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    supportsDisplayTransition = getComputedStyle(probe).display === 'block';
    probe.remove();
    return supportsDisplayTransition;
  }

  function supportsTopLayerExit() {
    return window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay();
  }

  async function closeTopLayer(dialog) {
    if (!dialog || !dialog.open) return;
    if (!supportsTopLayerExit() && !prefersReducedMotion) {
      dialog.setAttribute('data-closing', '');
      const animations = dialog.getAnimations({ subtree: true });
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((r) => setTimeout(r, 450))
        ]);
      }
      if (!dialog.hasAttribute('data-closing')) return;
      dialog.removeAttribute('data-closing');
    }
    dialog.close();
  }

  function wireDialog(dialog) {
    if (!dialog) return;

    dialog.addEventListener('close', () => {
      dialog.removeAttribute('data-closing');
      dialog.returnValue = '';
    });

    dialog.addEventListener('cancel', (e) => {
      if (!supportsTopLayerExit() && !prefersReducedMotion) {
        e.preventDefault();
        closeTopLayer(dialog);
      }
    });

    dialog.querySelectorAll('form[method="dialog"]').forEach((form) => {
      form.addEventListener('submit', (e) => {
        if (!supportsTopLayerExit() && !prefersReducedMotion) {
          e.preventDefault();
          closeTopLayer(dialog);
        }
      });
    });

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let downOutside = false;
      dialog.addEventListener('pointerdown', (e) => { downOutside = outside(e); });
      dialog.addEventListener('pointerup', (e) => {
        if (downOutside && outside(e)) closeTopLayer(dialog);
      });
    }
  }

  const projectDialog = document.getElementById('project-dialog');
  const abilityDialog = document.getElementById('ability-dialog');
  const conciergeDialog = document.getElementById('concierge-dialog');
  const contactDialog = document.getElementById('contact-dialog');
  const resumeDialog = document.getElementById('resume-dialog');

  [projectDialog, abilityDialog, conciergeDialog, contactDialog, resumeDialog].forEach(wireDialog);

  /* Resume triggers */
  ['nav-resume-btn', 'mobile-resume-btn', 'hero-resume-btn', 'cta-resume-btn', 'footer-resume-btn'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => resumeDialog?.showModal());
  });
  document.getElementById('print-resume-btn')?.addEventListener('click', () => window.print());

  /* Ability I-Card triggers, 3D Flip & Holographic Tilt */
  const icardStage = document.getElementById('icard-stage');
  const icardCard = document.getElementById('icard-card');
  const icardFront = document.getElementById('icard-front');
  const icardBack = document.getElementById('icard-back');
  const icardFlipBtn = document.getElementById('icard-flip-btn');

  function setIcardFlip(flipped) {
    if (!icardCard) return;
    icardCard.classList.toggle('is-flipped', flipped);
    icardFront?.setAttribute('aria-hidden', String(flipped));
    icardBack?.setAttribute('aria-hidden', String(!flipped));
    if (icardFlipBtn) {
      icardFlipBtn.setAttribute('aria-pressed', String(flipped));
      icardFlipBtn.textContent = flipped ? 'Flip to Front ↻' : 'Flip to Back ↻';
    }
  }

  icardFlipBtn?.addEventListener('click', () => {
    const isFlipped = icardCard?.classList.contains('is-flipped') ?? false;
    setIcardFlip(!isFlipped);
  });

  abilityDialog?.addEventListener('close', () => {
    setIcardFlip(false);
    if (icardStage) icardStage.style.transform = '';
  });

  if (icardStage && !prefersReducedMotion && window.matchMedia('(pointer: fine)').matches) {
    icardStage.addEventListener('pointermove', (e) => {
      const rect = icardStage.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      icardStage.style.setProperty('--hx', `${(px * 100).toFixed(1)}%`);
      icardStage.style.setProperty('--hy', `${(py * 100).toFixed(1)}%`);
      icardStage.style.transform = `perspective(1200px) rotateX(${((0.5 - py) * 7).toFixed(2)}deg) rotateY(${((px - 0.5) * 7).toFixed(2)}deg)`;
    });
    icardStage.addEventListener('pointerleave', () => {
      icardStage.style.transform = '';
    });
  }

  ['ability-card-btn', 'open-ability-from-stack', 'open-ability-from-bi'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => {
      setIcardFlip(false);
      abilityDialog?.showModal();
    });
  });
  document.getElementById('ability-to-resume-btn')?.addEventListener('click', () => {
    abilityDialog?.close();
    resumeDialog?.showModal();
  });

  /* About Tirth, Skills & Contact triggers */
  ['concierge-fab', 'cta-about-btn'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => conciergeDialog?.showModal());
  });
  document.getElementById('cta-skills-btn')?.addEventListener('click', () => {
    setIcardFlip(true);
    abilityDialog?.showModal();
  });
  document.getElementById('concierge-skills-btn')?.addEventListener('click', () => {
    conciergeDialog?.close();
    setIcardFlip(true);
    abilityDialog?.showModal();
  });
  document.getElementById('cta-contact-btn')?.addEventListener('click', () => contactDialog?.showModal());
  document.getElementById('concierge-contact-btn')?.addEventListener('click', () => {
    conciergeDialog?.close();
    contactDialog?.showModal();
  });

  /* --------------------------------------------------------------------------
     9. Project & Credential Case Study Pop-Up Data
  -------------------------------------------------------------------------- */
  const CASES = {
    'ner-landslide': {
      eyebrow: '01 / FEATURED DISASTER AI · SIH 2026',
      title: 'NER AI Landslide Early Warning System',
      summary:
        'AI early-warning platform predicting landslide risk across 8 North Eastern Indian states from rainfall, soil moisture, terrain, and land-cover features; served via FastAPI with interactive Leaflet GIS, YOLOv8 hazard detection, Groq LLM multilingual alerts, and Twilio SMS/Email automation.',
      metrics: [
        { val: '94.6%', key: 'XGBOOST ACCURACY', accent: true },
        { val: '8 NER', key: 'STATES COVERED', accent: false },
        { val: '< 3 sec', key: 'TWILIO DISPATCH', accent: false }
      ],
      pipeline: ['Rainfall & Terrain', 'Feature Engineering', 'XGBoost + YOLOv8', 'FastAPI + Leaflet', 'Groq & Twilio'],
      highlights: [
        'Predicts landslide risk across 8 North Eastern Indian states.',
        'Integrates YOLOv8 hazard detection on field images + live weather data.',
        'Sends multilingual Groq LLM advisories and automated Email/SMS alerts for HIGH/CRITICAL risk.',
        'Deployed on Vercel with ML models hosted on Hugging Face.'
      ],
      tags: ['Python', 'FastAPI', 'XGBoost', 'YOLOv8', 'Groq GenAI', 'Leaflet', 'Twilio'],
      github: 'https://github.com/Tirthdeveloper/NER-Landslide-Early-Warning-System'
    },
    'aqi-analysis': {
      eyebrow: '02 / ENVIRONMENTAL EDA',
      title: 'AQI Analysis',
      summary: 'Analysed 9,000+ air quality records (2004–2005) to uncover seasonal AQI patterns and pollutant correlations.',
      metrics: [
        { val: '9,000+', key: 'RECORDS', accent: true },
        { val: '2004–05', key: 'TIMEFRAME', accent: false },
        { val: 'Seaborn', key: 'CORRELATIONS', accent: false }
      ],
      pipeline: ['Sensor CSV', 'Pandas Cleaning', 'Outlier Check', 'Heatmaps', 'Insights'],
      highlights: [
        'Cleaned 9,000+ air quality logs and mapped seasonal pollution shifts.',
        'Visualized key pollutant correlations with Matplotlib and Seaborn.'
      ],
      tags: ['Python', 'Pandas', 'Matplotlib', 'Seaborn'],
      github: 'https://github.com/Tirthdeveloper/AQI_Analysis'
    },
    'india-economy': {
      eyebrow: '03 / MACROECONOMIC EDA',
      title: 'India Economy Analysis (2011–2023)',
      summary: 'Statistical analysis on 12 years of Indian economic data covering GDP growth, inflation, and sector-wise trends.',
      metrics: [
        { val: '12 Years', key: 'COVERAGE', accent: true },
        { val: 'GDP & CPI', key: 'METRICS', accent: false },
        { val: 'KPIs', key: 'POLICY VIEWS', accent: false }
      ],
      pipeline: ['Macro Data', 'Statistical EDA', 'Sector Trends', 'KPI Reporting'],
      highlights: [
        'Analyzed 12 years (2011–2023) of GDP, inflation, and sector performance.',
        'Built clear KPI summaries for business and policy decision-making.'
      ],
      tags: ['Python', 'EDA', 'Statistical Analysis'],
      github: 'https://github.com/Tirthdeveloper/India-economy_analysis_project'
    },
    'diabetes-trend': {
      eyebrow: '04 / HEALTHCARE EXCEL BI',
      title: 'Diabetes Trend Analysis',
      summary: 'Cleaned and analysed 250,000+ patient records in Excel to identify diabetes risk patterns with Pivot dashboards.',
      metrics: [
        { val: '250,000+', key: 'PATIENTS', accent: true },
        { val: 'Excel', key: 'PIVOT TABLES', accent: false },
        { val: 'Slicers', key: 'INTERACTIVE', accent: false }
      ],
      pipeline: ['250K+ Rows', 'Data Cleaning', 'Pivot Aggregation', 'Charts & Slicers'],
      highlights: [
        'Cleaned 250,000+ healthcare records and identified key risk trends.',
        'Created Pivot Table dashboards and charts for stakeholder health reporting.'
      ],
      tags: ['Excel', 'Pivot Tables', 'Dashboards'],
      github: 'https://github.com/Tirthdeveloper/diabetes_trend_analysis_excel'
    },
    'sales-dashboard': {
      eyebrow: '05 / POWER BI',
      title: 'Sales Analysis Dashboard',
      summary: 'End-to-end interactive Power BI dashboard tracking 10+ KPIs across categories, regions, and time periods.',
      metrics: [
        { val: '10+ KPIs', key: 'TRACKED', accent: true },
        { val: 'Power BI', key: 'INTERACTIVE', accent: false },
        { val: 'Regions', key: 'DRILLDOWNS', accent: false }
      ],
      pipeline: ['Raw Sales', 'Data Wrangling', 'Data Model', 'Power BI KPIs'],
      highlights: [
        'Applied data cleaning and wrangling before building 10+ executive KPI visuals.',
        'Enabled category, regional, and time-period filtering for stakeholders.'
      ],
      tags: ['Power BI', 'KPI Tracking', 'BI'],
      github: 'https://github.com/Tirthdeveloper/sales-project'
    },
    'crop-recommendation': {
      eyebrow: '06 / AGRICULTURAL POWER BI',
      title: 'Crop Recommendation Dashboard',
      summary: 'Data-driven Power BI dashboard recommending optimal crops based on environmental and soil variables.',
      metrics: [
        { val: 'Soil + Rain', key: 'VARIABLES', accent: true },
        { val: 'Power BI', key: 'DASHBOARD', accent: false },
        { val: 'Agri BI', key: 'DECISION SUPPORT', accent: false }
      ],
      pipeline: ['Soil & Weather', 'Modeling', 'Visual Profiling', 'Crop Advisory'],
      highlights: [
        'Visualized key soil nutrients and climate variables to support data-driven farming decisions.'
      ],
      tags: ['Power BI', 'Agricultural Data', 'BI'],
      github: 'https://github.com/Tirthdeveloper/crop_recommendation_powerbi'
    },
    'hospital-sql': {
      eyebrow: '07 / RELATIONAL MYSQL',
      title: 'Hospital Management System',
      summary: 'Extracted, aggregated, and analysed relational hospital data across 5+ linked tables using MySQL.',
      metrics: [
        { val: '5+ Tables', key: 'LINKED SCHEMA', accent: true },
        { val: 'MySQL', key: 'JOINS & SUBQUERIES', accent: false },
        { val: '3NF', key: 'NORMALIZED', accent: false }
      ],
      pipeline: ['5+ Tables', '3NF Schema', 'SQL Joins', 'Aggregations'],
      highlights: [
        'Connected patients, doctors, appointments, and clinical records across 5+ linked tables.',
        'Solved operational queries using SQL joins, subqueries, and aggregations.'
      ],
      tags: ['SQL', 'MySQL', 'Relational Databases'],
      github: 'https://github.com/Tirthdeveloper/SQL_FINAL_EXAM'
    },
    'world-happiness': {
      eyebrow: '08 / PYTHON EDA',
      title: 'World Happiness Analysis',
      summary: 'Exploratory analysis on how GDP, social support, life expectancy, freedom, and corruption drive happiness.',
      metrics: [
        { val: '6 Drivers', key: 'FACTORS ANALYZED', accent: true },
        { val: 'Jupyter', key: 'EDA NOTEBOOK', accent: false },
        { val: 'Visuals', key: 'INSIGHTS', accent: false }
      ],
      pipeline: ['Report Data', 'EDA Cleaning', 'Factor Analysis', 'Visual Storytelling'],
      highlights: [
        'Measured how economic and social indicators correlate with global happiness scores.'
      ],
      tags: ['Python', 'Jupyter', 'EDA', 'Visualization'],
      github: 'https://github.com/Tirthdeveloper/World-Happiness-Analysis'
    },
    'rw-training': {
      eyebrow: 'CREDENTIAL · JUL 2025 – SEP 2026',
      title: 'Advanced Training in Data Science & AI/ML',
      summary: 'Comprehensive hands-on program at Red & White Skill Education, Ahmedabad covering 20+ real-world projects.',
      metrics: [
        { val: '20+ Builds', key: 'HANDS-ON PROJECTS', accent: true },
        { val: 'Jul 2025', key: 'START', accent: false },
        { val: 'Sep 2026', key: 'COMPLETION', accent: false }
      ],
      pipeline: ['Python', 'SQL & MySQL', 'EDA & Stats', 'Power BI', 'Supervised ML'],
      highlights: [
        'Completed 20+ projects spanning Python, SQL, Exploratory Data Analysis, Statistical Analysis, Power BI, and Supervised ML.'
      ],
      tags: ['Python', 'SQL', 'EDA', 'Power BI', 'Scikit-learn'],
      github: 'https://github.com/Tirthdeveloper'
    },
    'iitd-cert': {
      eyebrow: 'CERTIFICATION · SEP – OCT 2025',
      title: 'Data Science Training Completion',
      summary: 'Certificate of Training Completion in Data Science with Acmegrade & IIT Delhi Rendezvous.',
      metrics: [
        { val: 'IIT Delhi', key: 'RENDEZVOUS', accent: true },
        { val: 'Acmegrade', key: 'TRAINING', accent: false },
        { val: 'Oct 2025', key: 'COMPLETED', accent: false }
      ],
      pipeline: ['Data Wrangling', 'EDA', 'Feature Engineering', 'ML Evaluation'],
      highlights: [
        'Completed intensive Data Science training program with Acmegrade & IIT Delhi Rendezvous.'
      ],
      tags: ['Data Science', 'Python', 'EDA', 'ML'],
      github: 'https://github.com/Tirthdeveloper'
    },
    'btech-edu': {
      eyebrow: 'EDUCATION · 2024 – 2028',
      title: 'B.Tech in Computer Science & Engineering',
      summary: 'Pursuing Bachelor of Technology in CSE at Gandhinagar Institute Of Technology, Gandhinagar, Gujarat.',
      metrics: [
        { val: '2024–2028', key: 'EXPECTED', accent: true },
        { val: 'B.Tech CSE', key: 'DEGREE', accent: false },
        { val: 'GIT', key: 'GANDHINAGAR', accent: false }
      ],
      pipeline: ['CS Core', 'Python & SQL', 'Data Analytics', 'AI & ML Systems'],
      highlights: [
        'Specializing in AI/ML, Data Science, Python, Relational Databases, and BI systems.'
      ],
      tags: ['B.Tech CSE', 'Gandhinagar', 'AI/ML'],
      github: 'https://github.com/Tirthdeveloper'
    },
    'hsc-edu': {
      eyebrow: 'EDUCATION · 2024',
      title: 'Higher Secondary Certificate — Science',
      summary: 'Completed Higher Secondary Certificate in Science stream at Narayan Vidhyalay in 2024.',
      metrics: [
        { val: '2024', key: 'COMPLETED', accent: true },
        { val: 'Science', key: 'STREAM', accent: false },
        { val: 'HSC', key: 'BOARD', accent: false }
      ],
      pipeline: ['Mathematics', 'Science', 'Analytical Reasoning'],
      highlights: [
        'Strong foundational background in Science and Mathematics leading into B.Tech CSE.'
      ],
      tags: ['HSC Science', 'Narayan Vidhyalay'],
      github: 'https://github.com/Tirthdeveloper'
    }
  };

  function openProjectModal(key) {
    const data = CASES[key];
    if (!data || !projectDialog) return;

    document.getElementById('project-dialog-eyebrow').textContent = data.eyebrow;
    document.getElementById('project-dialog-title').textContent = data.title;
    document.getElementById('project-dialog-summary').textContent = data.summary;

    const ghLink = document.getElementById('project-dialog-github');
    if (ghLink) {
      ghLink.setAttribute('href', data.github);
    }

    const metricsEl = document.getElementById('project-dialog-metrics');
    metricsEl?.replaceChildren(
      ...data.metrics.map((m) => {
        const box = document.createElement('div');
        box.className = `wb-metric-cell${m.accent ? ' is-accent' : ''}`;
        const v = document.createElement('span');
        v.className = 'wb-metric-val';
        v.textContent = m.val;
        const k = document.createElement('span');
        k.className = 'wb-metric-key';
        k.textContent = m.key;
        box.append(v, k);
        return box;
      })
    );

    const pipeEl = document.getElementById('project-dialog-pipeline');
    if (pipeEl) {
      const nodes = [];
      data.pipeline.forEach((step, idx) => {
        const chip = document.createElement('span');
        chip.className = 'pipeline-step';
        chip.style.animationDelay = `${80 + idx * 45}ms`;
        chip.textContent = step;
        nodes.push(chip);
        if (idx < data.pipeline.length - 1) {
          const arr = document.createElement('span');
          arr.className = 'pipeline-arrow';
          arr.setAttribute('aria-hidden', 'true');
          arr.textContent = '→';
          nodes.push(arr);
        }
      });
      pipeEl.replaceChildren(...nodes);
    }

    const hlEl = document.getElementById('project-dialog-highlights');
    hlEl?.replaceChildren(
      ...data.highlights.map((txt) => {
        const li = document.createElement('li');
        li.textContent = txt;
        return li;
      })
    );

    const tagsEl = document.getElementById('project-dialog-tags');
    tagsEl?.replaceChildren(
      ...data.tags.map((t) => {
        const li = document.createElement('li');
        li.textContent = t;
        return li;
      })
    );

    projectDialog.showModal();
  }

  document.querySelectorAll('[data-project-open], [data-cred-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-project-open') || btn.getAttribute('data-cred-open');
      if (key) openProjectModal(key);
    });
  });

  /* --------------------------------------------------------------------------
     10. About Tirth, Skills & Contact Quick Guide
  -------------------------------------------------------------------------- */
  const conciergeChat = document.getElementById('concierge-chat');
  const AI_ANSWERS = {
    about: {
      q: 'About Tirth Patel',
      a: 'Tirth Patel is a B.Tech Computer Science & Engineering student (2024–2028) at Gandhinagar Institute Of Technology specializing in AI/ML, Data Science, Python, SQL, and Power BI. He completed Data Science & AI/ML training at Red & White Skill Education (20+ projects) and Acmegrade & IIT Delhi Rendezvous.'
    },
    'top-project': {
      q: 'NER Landslide AI Project',
      a: 'Tirth built the NER AI Landslide Early Warning System predicting landslide risk across 8 North Eastern Indian states using rainfall, soil moisture, terrain, and land-cover features. It runs on FastAPI with an interactive Leaflet GIS map, YOLOv8 hazard detection, Groq LLM multilingual alerts, and Twilio Email/SMS dispatch (deployed on Vercel & Hugging Face).'
    },
    skills: {
      q: 'Tirth Skills & Tech Stack',
      a: 'Python, SQL (MySQL), Pandas, NumPy, EDA, Excel (Pivot Tables, VLOOKUP), Scikit-learn, XGBoost, YOLOv8, OpenCV, Groq LLM APIs, LangChain, Rasterio, Power BI, Matplotlib, Seaborn, Leaflet GIS, FastAPI, Docker, Vercel, Hugging Face, and Git/GitHub.'
    },
    'bi-sql': {
      q: 'Power BI, Excel & SQL Work',
      a: 'Built a 10+ KPI Sales Analysis Power BI dashboard, a Crop Recommendation Power BI dashboard, a 250,000+ record Diabetes Trend Excel Pivot dashboard, and a 5+ table MySQL Hospital Management System using advanced joins and subqueries.'
    },
    contact: {
      q: 'Email & Phone Details',
      a: 'Email: tirthpatel622@gmail.com | Phone: +91 96386 36364 | Location: Ahmedabad / Gandhinagar, Gujarat. Click "Open Contact Form →" below to send a message right away.'
    }
  };

  document.querySelectorAll('[data-ask]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-ask');
      const item = AI_ANSWERS[key];
      if (!item || !conciergeChat) return;

      const u = document.createElement('div');
      u.className = 'chat-msg user';
      u.textContent = item.q;
      conciergeChat.append(u);
      conciergeChat.scrollTop = conciergeChat.scrollHeight;

      window.setTimeout(() => {
        const b = document.createElement('div');
        b.className = 'chat-msg bot';
        b.textContent = item.a;
        conciergeChat.append(b);
        conciergeChat.scrollTop = conciergeChat.scrollHeight;
      }, prefersReducedMotion ? 0 : 180);
    });
  });

  /* --------------------------------------------------------------------------
     11. Copy Buttons & Accessible Contact Form
  -------------------------------------------------------------------------- */
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const val = btn.getAttribute('data-copy');
      if (!val) return;
      try {
        await navigator.clipboard.writeText(val);
        showToast(`Copied ${val}`);
      } catch {
        showToast(`Copy manually: ${val}`);
      }
    });
  });

  const contactForm = document.getElementById('contact-form');
  const formStatus = document.getElementById('form-status');
  const errMap = new Map([
    ['contact-name', 'name-error'],
    ['contact-email', 'email-error'],
    ['contact-subject', 'subject-error'],
    ['contact-message', 'message-error']
  ]);

  function validateField(input) {
    const errEl = document.getElementById(errMap.get(input.id) || '');
    const ok = input.checkValidity();
    if (ok) {
      input.removeAttribute('aria-invalid');
      if (errEl) errEl.textContent = '';
    } else {
      input.setAttribute('aria-invalid', 'true');
      if (errEl) {
        if (input.validity.valueMissing) errEl.textContent = 'This field is required.';
        else if (input.validity.typeMismatch) errEl.textContent = 'Enter a valid email address.';
        else if (input.validity.tooShort) errEl.textContent = `Enter at least ${input.minLength} characters.`;
        else errEl.textContent = input.validationMessage;
      }
    }
    return ok;
  }

  if (contactForm) {
    const inputs = Array.from(contactForm.querySelectorAll('input, textarea'));
    const touched = new WeakSet();

    inputs.forEach((input) => {
      input.addEventListener('blur', () => {
        if (input.value.trim() || touched.has(input)) {
          touched.add(input);
          validateField(input);
        }
      });
      input.addEventListener('input', () => {
        touched.add(input);
        if (input.getAttribute('aria-invalid') === 'true' && input.checkValidity()) {
          validateField(input);
        }
      });
    });

    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      let firstBad = null;
      for (const input of inputs) {
        touched.add(input);
        if (!validateField(input) && !firstBad) firstBad = input;
      }
      if (firstBad) {
        firstBad.focus();
        return;
      }

      const name = document.getElementById('contact-name').value.trim();
      const email = document.getElementById('contact-email').value.trim();
      const subject = document.getElementById('contact-subject').value.trim();
      const message = document.getElementById('contact-message').value.trim();
      const body = `Hi Tirth,\n\n${message}\n\n—\n${name} (${email})`;
      const href = `mailto:tirthpatel622@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

      if (formStatus) formStatus.textContent = 'Opening your email client...';
      showToast('Opening pre-filled email draft.');
      window.location.href = href;
    });
  }
})();
