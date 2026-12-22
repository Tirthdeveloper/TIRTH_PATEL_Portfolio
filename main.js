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
    'AI/ML & Deep Learning Engineer',
    'GenAI & Agentic RAG Builder',
    'Transformers, CNN & RNN Engineer',
    'XGBoost, FastAPI & Analytics'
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
    ml: {
      title: 'Classical ML & Stacking Pipelines',
      subtitle: 'CALIFORNIA HOUSING · 23 FEATURES · STACKING R² 0.8613',
      projectKey: 'california-ml',
      steps: [
        'CaliforniaFeatureEngineer: Haversine Distances & K-Means Spatial Clusters',
        'Fold-Safe Outlier Clipping Across 20,640 Housing Records',
        '7-Model RandomizedSearchCV Benchmark (HistGB, RF, ExtraTrees, RidgeCV)',
        'Permutation Importance, PDP Explanations & Live Streamlit Predictor'
      ],
      metrics: [
        { val: '0.8613', key: 'STACKING R²', accent: true },
        { val: '0.4252', key: 'TEST RMSE', accent: false },
        { val: '23', key: 'ENGINEERED FEATS', accent: false }
      ],
      telTitle: 'TABULAR ML PIPELINE // SCIKIT-LEARN',
      telMeta: '20,640 ROWS · 7 MODELS BENCHMARKED',
      scenarios: [
        {
          label: 'COASTAL BAY · $4.12',
          input: 'San Francisco Haversine 12km · MedianInc 8.32 · K-Means C-04',
          verdict: '→ PRED: $412,400',
          bars: [
            { name: 'Spatial Cluster', pct: 94 },
            { name: 'Income Weight', pct: 91 },
            { name: 'Fold-Safe Clip', pct: 98 },
            { name: 'Stacking Fit', pct: 96 }
          ]
        },
        {
          label: 'INLAND VALLEY · $1.68',
          input: 'Central Valley · 6.1 avg rooms · 0.21 bedroom ratio',
          verdict: '→ PRED: $168,200',
          bars: [
            { name: 'Structural Ratio', pct: 86 },
            { name: 'Geo Proximity', pct: 78 },
            { name: 'HGB Contribution', pct: 90 },
            { name: 'MAE Confidence', pct: 92 }
          ]
        },
        {
          label: '7-MODEL · STACK',
          input: 'HGB + RandomForest + ExtraTrees -> RidgeCV Meta-Learner',
          verdict: '→ R² 0.8613 · MAE 0.28',
          bars: [
            { name: 'HistGB Regressor', pct: 95 },
            { name: 'Random Forest', pct: 91 },
            { name: 'Extra Trees', pct: 89 },
            { name: 'RidgeCV Stack', pct: 97 }
          ]
        }
      ]
    },
    rag: {
      title: 'Agentic Hybrid RAG & CRAG',
      subtitle: 'VERITASRAG · BM25 + 3072D CHROMADB · LANGGRAPH CRAG',
      projectKey: 'veritas-rag',
      steps: [
        'SHA-256 Deduplicated Section-Aware PDF/Markdown/TXT Ingestion',
        'Hybrid Retrieval: Okapi BM25 + 3072-d Gemini Vectors via RRF Fusion',
        'LangGraph CRAG: Multi-Query Expansion, Grading & Reformulation Retries',
        'Self-RAG Faithfulness Auditing, FastAPI + SQLite & Ablation Suite'
      ],
      metrics: [
        { val: '3072-d', key: 'GEMINI EMBEDDINGS', accent: true },
        { val: 'RRF', key: 'BM25 + VECTOR', accent: false },
        { val: 'CRAG', key: 'FAITHFULNESS AUDIT', accent: false }
      ],
      telTitle: 'RAG TELEMETRY // VERITASRAG ENGINE',
      telMeta: 'RECALL@K · MRR · P95 LATENCY',
      scenarios: [
        {
          label: 'HYBRID · RRF',
          input: 'Query: "Compare CRAG fallback and BM25 lexical fusion weights"',
          verdict: '→ GROUNDED (96%)',
          bars: [
            { name: 'Okapi BM25 Hit', pct: 91 },
            { name: '3072d Cosine Sim', pct: 94 },
            { name: 'RRF Rank Fusion', pct: 97 },
            { name: 'Self-RAG Audit', pct: 96 }
          ]
        },
        {
          label: 'CRAG · RETRY',
          input: 'Low initial doc grade → LangGraph query reformulation loop',
          verdict: '→ RECOVERED (+24%)',
          bars: [
            { name: 'Multi-Query Exp', pct: 89 },
            { name: 'Relevance Grade', pct: 92 },
            { name: 'Hallucination Guard', pct: 98 },
            { name: 'P95 Latency Budget', pct: 90 }
          ]
        },
        {
          label: 'ABLATION · EVAL',
          input: 'FastAPI SQLite trace log · Recall@K + MRR benchmark suite',
          verdict: '→ BENCHMARK PASS',
          bars: [
            { name: 'Recall@5 Score', pct: 94 },
            { name: 'MRR Precision', pct: 91 },
            { name: 'SHA-256 Dedup', pct: 100 },
            { name: 'Citation Strictness', pct: 97 }
          ]
        }
      ]
    },
    dl: {
      title: 'Deep Learning, NLP & Vision',
      subtitle: 'TRANSFORMER NUMPY · IMDB GRU 89.70% · CIFAR-10 MOBILENETV2',
      projectKey: 'transformer-nlp',
      steps: [
        'Self-Attention, Causal Masking & LayerNorm in Pure NumPy (2.52e-8 diff)',
        'DistilBERT Zero-Shot (87.0% Acc) & GPT-2 KV-Cache (1.73x Speedup)',
        '50,000 IMDB Reviews Benchmarked Across 5 RNNs (GRU 89.70%, 0.9603 AUC)',
        '60,000 CIFAR-10 Images: Custom CNN (80.12%) & MobileNetV2 (87.24%)'
      ],
      metrics: [
        { val: '89.70%', key: 'IMDB GRU ACC', accent: true },
        { val: '87.24%', key: 'CIFAR MOBILENETV2', accent: false },
        { val: '1.73x', key: 'GPT-2 KV-CACHE', accent: false }
      ],
      telTitle: 'NEURAL BENCHMARK // PYTORCH + TF/KERAS',
      telMeta: 'TRANSFORMERS · RNN · CNN',
      scenarios: [
        {
          label: 'NUMPY · ATTN',
          input: 'Scaled Dot-Product Attention vs DistilBERT Layer-0 Head-0',
          verdict: '→ Δ 2.52e-8 VERIFIED',
          bars: [
            { name: 'Attention Parity', pct: 99 },
            { name: 'Zero-Shot DistilBERT', pct: 87 },
            { name: 'Zero-Shot F1', pct: 86 },
            { name: 'KV-Cache Speedup', pct: 93 }
          ]
        },
        {
          label: 'IMDB · 50K RNN',
          input: 'MAXLEN=450 leakage-free split · GRU vs LSTM vs Bi-RNN',
          verdict: '→ GRU 89.70% ACC',
          bars: [
            { name: 'GRU Test Acc', pct: 90 },
            { name: 'GRU ROC-AUC', pct: 96 },
            { name: 'LSTM Test Acc', pct: 89 },
            { name: 'BPTT Grad Health', pct: 94 }
          ]
        },
        {
          label: 'CIFAR-10 · CNN',
          input: '60,000 images · LeNet-5 → 3-Block CNN → MobileNetV2 (1e-5 LR)',
          verdict: '→ MOBILENETV2 87.24%',
          bars: [
            { name: 'LeNet-5 Baseline', pct: 52 },
            { name: '3-Block Scratch CNN', pct: 76 },
            { name: 'Augmented CNN', pct: 80 },
            { name: 'MobileNetV2 Fine-Tune', pct: 87 }
          ]
        }
      ]
    },
    risk: {
      title: 'Disaster Risk AI & Early Warning',
      subtitle: 'NER LANDSLIDE FASTAPI · XGBOOST + YOLOV8 + GROQ + TWILIO',
      projectKey: 'ner-landslide',
      steps: [
        'Rainfall, Soil Moisture, Terrain & Land-Cover Risk Feature Pipeline',
        'XGBoost Classifier + YOLOv8 Real-Time Field Hazard Detection',
        'Interactive Leaflet GIS Dashboard Across 8 North Eastern States',
        'Live Weather Fusion, Groq LLM Multilingual & Twilio Email/SMS Alerts'
      ],
      metrics: [
        { val: '8 NER', key: 'STATES MONITORED', accent: true },
        { val: 'YOLOv8', key: 'HAZARD VISION', accent: false },
        { val: '<3s', key: 'TWILIO DISPATCH', accent: false }
      ],
      telTitle: 'EARLY WARNING ENGINE // FASTAPI + GROQ',
      telMeta: '8 NE STATES · LEAFLET GIS · TWILIO',
      scenarios: [
        {
          label: 'LOW · MONITOR',
          input: '42mm rain · Guwahati slope · stable soil moisture · clear YOLOv8',
          verdict: '→ MONITOR (18%)',
          bars: [
            { name: 'Rainfall Load', pct: 24 },
            { name: 'Soil Moisture', pct: 31 },
            { name: 'Slope Hazard', pct: 38 },
            { name: 'System Safety', pct: 90 }
          ]
        },
        {
          label: 'HIGH · WARN',
          input: '148mm rain · Meghalaya ridge · saturated soil + road crack bbox',
          verdict: '→ WARN + GROQ (78%)',
          bars: [
            { name: 'Rainfall Load', pct: 80 },
            { name: 'YOLO Conf', pct: 86 },
            { name: 'Groq Multilingual', pct: 95 },
            { name: 'Email Dispatch', pct: 97 }
          ]
        },
        {
          label: 'CRITICAL · SMS',
          input: '220mm cloudburst · Sikkim corridor · highway debris detected',
          verdict: '→ TWILIO EVACUATE (94%)',
          bars: [
            { name: 'Rainfall Load', pct: 96 },
            { name: 'YOLO Debris Conf', pct: 95 },
            { name: 'Groq Advisory', pct: 98 },
            { name: 'Twilio SMS Sent', pct: 100 }
          ]
        }
      ]
    }
  };

  let activeStageKey = 'rag';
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

  renderStage('rag');

  wbRoomBtn?.addEventListener('click', () => {
    const stage = STAGES[activeStageKey];
    if (stage) openProjectModal(stage.projectKey);
  });

  /* Run Pipeline Trace Sequence */
  const runTraceBtn = document.getElementById('run-trace-btn');
  let traceTimer = null;
  runTraceBtn?.addEventListener('click', () => {
    const order = ['ml', 'rag', 'dl', 'risk'];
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

  /* Resume triggers & Formatted CV / PDF Preview switch */
  const resumeModeSheetBtn = document.getElementById('resume-mode-sheet');
  const resumeModePdfBtn = document.getElementById('resume-mode-pdf');
  const resumeSheetView = document.getElementById('resume-sheet-view');
  const resumePdfView = document.getElementById('resume-pdf-view');

  function setResumeMode(mode) {
    const showPdf = mode === 'pdf';
    resumeModeSheetBtn?.classList.toggle('is-active', !showPdf);
    resumeModePdfBtn?.classList.toggle('is-active', showPdf);
    resumeModeSheetBtn?.setAttribute('aria-pressed', String(!showPdf));
    resumeModePdfBtn?.setAttribute('aria-pressed', String(showPdf));
    if (resumeSheetView) resumeSheetView.hidden = showPdf;
    if (resumePdfView) resumePdfView.hidden = !showPdf;
  }

  resumeModeSheetBtn?.addEventListener('click', () => setResumeMode('sheet'));
  resumeModePdfBtn?.addEventListener('click', () => setResumeMode('pdf'));
  resumeDialog?.addEventListener('close', () => setResumeMode('sheet'));

  ['nav-resume-btn', 'mobile-resume-btn', 'hero-resume-btn', 'cta-resume-btn', 'footer-resume-btn'].forEach((id) => {
    document.getElementById(id)?.addEventListener('click', () => {
      setResumeMode('sheet');
      resumeDialog?.showModal();
    });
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
    'veritas-rag': {
      eyebrow: '01 / AGENTIC HYBRID RAG · LANGGRAPH CRAG',
      title: 'VeritasRAG — Agentic Hybrid RAG Assistant',
      summary:
        'Modular Hybrid RAG system fusing Okapi BM25 lexical search and 3072-d Gemini vector embeddings in ChromaDB via Reciprocal Rank Fusion (RRF), backed by SHA-256 deduplicated section-aware ingestion, a LangGraph CRAG state machine, Self-RAG faithfulness auditing, and a FastAPI + SQLite telemetry layer.',
      metrics: [
        { val: '3072-d', key: 'GEMINI VECTORS', accent: true },
        { val: 'RRF', key: 'BM25 + CHROMADB', accent: false },
        { val: 'CRAG', key: 'SELF-RAG AUDIT', accent: false }
      ],
      pipeline: ['SHA-256 Dedup', 'BM25 + 3072d RRF', 'LangGraph CRAG', 'Self-RAG Audit', 'FastAPI + SQLite'],
      highlights: [
        'Combines Okapi BM25 lexical retrieval and 3072-d Gemini vector search in ChromaDB via Reciprocal Rank Fusion.',
        'Implements SHA-256 deduplicated section-aware ingestion across PDF, Markdown, and TXT documents.',
        'Runs a LangGraph CRAG state machine for multi-query expansion, relevance grading, reformulation retries, and Self-RAG faithfulness auditing.',
        'Built FastAPI + SQLite observability and a comparative ablation suite reporting Recall@K, MRR, and P95 latency.'
      ],
      tags: ['Python', 'LangGraph', 'ChromaDB', 'BM25', 'Gemini', 'FastAPI', 'SQLite'],
      github: 'https://github.com/Tirthdeveloper/VeritasRAG-Agentic-Hybrid-RAG'
    },
    'california-ml': {
      eyebrow: '02 / END-TO-END ML · STACKING ENSEMBLE',
      title: 'California House Price Prediction',
      summary:
        'Production-grade Scikit-learn pipeline across 20,640 housing records creating 23 domain features via CaliforniaFeatureEngineer, benchmarking 7 models with RandomizedSearchCV, stacking HistGradientBoosting, Random Forest, and Extra Trees into RidgeCV (0.8613 R²), and serving explanations in Streamlit.',
      metrics: [
        { val: '0.8613', key: 'STACKING R²', accent: true },
        { val: '0.4252', key: 'TEST RMSE', accent: false },
        { val: '0.2801', key: 'TEST MAE', accent: false }
      ],
      pipeline: ['20,640 Records', '23 Domain Feats', '7-Model SearchCV', 'RidgeCV Stack', 'Streamlit + PDP'],
      highlights: [
        'Engineered 23 features via CaliforniaFeatureEngineer: Haversine city distances, K-Means spatial clustering, structural ratios, and fold-safe clipping.',
        'Benchmarked 7 models using RandomizedSearchCV, achieving 0.8613 Test R² (0.4252 RMSE, 0.2801 MAE) with HGB + RF + ET -> RidgeCV stacking.',
        'Built Permutation Importance and Partial Dependence Plot diagnostics paired with a live Streamlit prediction app.'
      ],
      tags: ['Python', 'Scikit-learn', 'Stacking Ensemble', 'RandomizedSearchCV', 'Streamlit'],
      github: 'https://github.com/Tirthdeveloper/ML-PROJECT'
    },
    'ner-landslide': {
      eyebrow: '03 / DISASTER AI · MULTIMODAL EARLY WARNING',
      title: 'NER AI Landslide Early Warning System',
      summary:
        'End-to-end disaster risk platform predicting landslide hazard across 8 North Eastern Indian states from rainfall, soil moisture, terrain, and land-cover features; served via FastAPI + Leaflet GIS with YOLOv8 hazard detection, live weather fusion, Groq LLM multilingual advisories, and Twilio Email/SMS alerts.',
      metrics: [
        { val: '8 NER', key: 'STATES MONITORED', accent: true },
        { val: 'YOLOv8', key: 'HAZARD VISION', accent: false },
        { val: 'FastAPI', key: 'LEAFLET + TWILIO', accent: false }
      ],
      pipeline: ['Rainfall & Terrain', 'XGBoost + YOLOv8', 'FastAPI + Leaflet', 'Groq Multilingual', 'Twilio SMS/Email'],
      highlights: [
        'Predicts landslide risk across 8 North Eastern Indian states on an interactive Leaflet GIS dashboard.',
        'Integrates YOLOv8 field hazard detection, live weather telemetry, and XGBoost risk classification.',
        'Generates multilingual Groq LLM advisories and automated Email/Twilio SMS dispatches (deployed on Vercel & Hugging Face).'
      ],
      tags: ['Python', 'FastAPI', 'XGBoost', 'YOLOv8', 'Groq LLM', 'Leaflet', 'Twilio'],
      github: 'https://github.com/Tirthdeveloper/NER-Landslide-Early-Warning-System'
    },
    'transformer-nlp': {
      eyebrow: '04 / TRANSFORMERS FROM SCRATCH · HUGGING FACE',
      title: 'Transformer Architecture & Multi-Model NLP Toolkit',
      summary:
        'Implemented scaled dot-product attention, causal masking, sinusoidal positional encoding, and LayerNorm from scratch in NumPy (verified against DistilBERT Layer-0 Head-0 at 2.52e-8 max difference), alongside DistilBERT zero-shot evaluation, GPT-2 KV-cache benchmarking, and a unified text_toolkit().',
      metrics: [
        { val: '2.52e-8', key: 'DISTILBERT PARITY', accent: true },
        { val: '87.0%', key: 'ZERO-SHOT ACC (0.8602 F1)', accent: false },
        { val: '1.73x', key: 'GPT-2 KV-CACHE', accent: false }
      ],
      pipeline: ['NumPy Attention', 'Layer-0 Parity', 'DistilBERT Eval', 'GPT-2 KV-Cache', 'text_toolkit()'],
      highlights: [
        'Implemented scaled dot-product attention, causal masking, sinusoidal positional encoding, and LayerNorm in NumPy with 2.52e-8 max diff vs DistilBERT Layer-0 Head-0.',
        'Evaluated DistilBERT zero-shot sentiment on 200 IMDB reviews achieving 87.0% accuracy (0.8602 F1).',
        'Measured 1.73x GPT-2 KV-cache inference speedup and shipped a multi-task Hugging Face pipeline text_toolkit().'
      ],
      tags: ['Python', 'NumPy', 'Transformers', 'DistilBERT', 'GPT-2', 'Hugging Face'],
      github: 'https://github.com/Tirthdeveloper/Deep_Learning_Projects/tree/main/PR-6'
    },
    'imdb-rnn': {
      eyebrow: '05 / SEQUENCE MODELS · DEEP LEARNING',
      title: 'IMDB Sentiment Classification (LSTM / GRU)',
      summary:
        'Leakage-free NLP pipeline across 50,000 IMDB reviews (MAXLEN=450) with vanishing-gradient BPTT analysis, comparing 5 neural architectures where GRU led at 89.70% test accuracy (0.8946 F1, 0.9603 ROC-AUC) over LSTM (88.61%).',
      metrics: [
        { val: '89.70%', key: 'GRU TEST ACCURACY', accent: true },
        { val: '0.9603', key: 'GRU ROC-AUC', accent: false },
        { val: '50,000', key: 'IMDB REVIEWS', accent: false }
      ],
      pipeline: ['50K Reviews', 'MAXLEN=450 Clean', 'BPTT Analysis', '5-Model Benchmark', 'GRU 0.8946 F1'],
      highlights: [
        'Built a leakage-free NLP pipeline on 50,000 IMDB reviews (MAXLEN=450) with vanishing-gradient BPTT diagnostics.',
        'Benchmarked 5 neural architectures; GRU achieved 89.70% test accuracy (0.8946 F1, 0.9603 ROC-AUC), outperforming LSTM (88.61%).'
      ],
      tags: ['Python', 'PyTorch', 'TensorFlow', 'GRU', 'LSTM', 'NLP'],
      github: 'https://github.com/Tirthdeveloper/Deep_Learning_Projects/tree/main/PR-5'
    },
    'cifar-cnn': {
      eyebrow: '06 / COMPUTER VISION · CNN & TRANSFER LEARNING',
      title: 'CIFAR-10 Image Classification (CNN & MobileNetV2)',
      summary:
        'Evaluated progressive CNN architectures across 60,000 CIFAR-10 images from LeNet-5 (52.18%) to a 3-block scratch CNN (76.40% baseline, 80.12% with Keras augmentation), culminating in fine-tuned MobileNetV2 (top 30 layers, 1e-5 LR) reaching 87.24% test accuracy.',
      metrics: [
        { val: '87.24%', key: 'MOBILENETV2 ACC', accent: true },
        { val: '80.12%', key: 'AUGMENTED 3-BLK CNN', accent: false },
        { val: '60,000', key: 'CIFAR-10 IMAGES', accent: false }
      ],
      pipeline: ['60K CIFAR-10', 'LeNet-5 (52.2%)', '3-Block CNN (76.4%)', 'Keras Aug (80.1%)', 'MobileNetV2 (87.2%)'],
      highlights: [
        'Evaluated LeNet-5 (52.18%) and a 3-block CNN from scratch (76.40% baseline, boosted to 80.12% via Keras augmentation) across 60,000 images.',
        'Fine-tuned the top 30 layers of MobileNetV2 at 1e-5 LR to reach 87.24% test accuracy.'
      ],
      tags: ['Python', 'TensorFlow/Keras', 'CNN', 'MobileNetV2', 'Computer Vision'],
      github: 'https://github.com/Tirthdeveloper/Deep_Learning_Projects/tree/main/PR-4'
    },
    'eda-analytics': {
      eyebrow: '07 / PYTHON EDA · ENVIRONMENTAL & MACRO',
      title: 'AQI & India Economy Exploratory Analytics',
      summary:
        'Clean statistical EDA workflows across 9,000+ air quality records (2004–2005 pollutant correlations) and 12 years of India macroeconomic indicators (2011–2023 GDP growth, inflation, and sector dynamics) in Python, Pandas, Matplotlib, and Seaborn.',
      metrics: [
        { val: '9,000+', key: 'AQI SENSOR ROWS', accent: true },
        { val: '12 Years', key: 'INDIA MACRO (2011–23)', accent: false },
        { val: 'Pandas', key: 'SEABORN + MATPLOTLIB', accent: false }
      ],
      pipeline: ['Raw Logs & GDP', 'Outlier & Null Guard', 'Statistical EDA', 'Correlation Heatmaps'],
      highlights: [
        'Cleaned 9,000+ AQI records to map seasonal patterns and pollutant correlations (AQI_Analysis).',
        'Analyzed 12 years of India GDP growth, inflation, and sector trends from 2011–2023 (India-economy_analysis_project).'
      ],
      tags: ['Python', 'Pandas', 'Matplotlib', 'Seaborn', 'EDA'],
      github: 'https://github.com/Tirthdeveloper/AQI_Analysis'
    },
    'bi-sql-suite': {
      eyebrow: '08 / POWER BI, EXCEL & MYSQL ANALYTICS',
      title: 'BI Dashboards & Relational SQL Analytics',
      summary:
        'End-to-end decision-support suite spanning a 250,000+ patient Diabetes Trend Excel Pivot workbook, interactive Power BI dashboards tracking 10+ sales and crop KPIs, and a 5+ linked-table MySQL Hospital Management System built with advanced joins and subqueries.',
      metrics: [
        { val: '250,000+', key: 'EXCEL DIABETES ROWS', accent: true },
        { val: '10+ KPIs', key: 'POWER BI SUITE', accent: false },
        { val: '5+ Tables', key: 'MYSQL HOSPITAL DB', accent: false }
      ],
      pipeline: ['250K+ Excel Rows', 'Pivot & Slicers', 'Power BI 10+ KPIs', 'MySQL 3NF Joins'],
      highlights: [
        'Cleaned 250,000+ patient records in Excel with Pivot Tables and risk trend charts (diabetes_trend_analysis_excel).',
        'Delivered Power BI dashboards tracking 10+ KPIs across sales categories and regions (power_bi_final_project) plus crop recommendations.',
        'Analyzed relational clinical operations across 5+ MySQL tables using joins and subqueries (SQL_FINAL_EXAM).'
      ],
      tags: ['Power BI', 'Excel', 'MySQL', 'SQL', 'KPI Dashboards'],
      github: 'https://github.com/Tirthdeveloper/power_bi_final_project'
    },
    'rw-training': {
      eyebrow: 'CREDENTIAL · JUL 2025 – DEC 2026',
      title: 'Advanced Training in Data Science & AI/ML',
      summary: 'Comprehensive hands-on program at Red & White Skill Education, Ahmedabad covering 20+ real-world projects across ML, GenAI & Deep Learning.',
      metrics: [
        { val: '20+ Builds', key: 'HANDS-ON PROJECTS', accent: true },
        { val: 'Jul 2025', key: 'START', accent: false },
        { val: 'Dec 2026', key: 'COMPLETION', accent: false }
      ],
      pipeline: ['Python & SQL', 'Supervised ML', 'CNNs & RNNs', 'Transformers & RAG', 'FastAPI & BI'],
      highlights: [
        'Completed 20+ projects spanning Python, SQL, Supervised ML, Deep Learning (CNNs, RNNs/GRU, Transformers), Agentic RAG, FastAPI, and Power BI.'
      ],
      tags: ['Python', 'Deep Learning', 'Transformers', 'LangGraph RAG', 'Scikit-learn'],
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
      a: 'Tirth Patel is an AI/ML & Deep Learning Engineer (B.Tech CSE 2024–2028 at Gandhinagar Institute Of Technology) specializing in PyTorch, TensorFlow/Keras, Transformers, CNNs/RNNs, LangGraph Agentic RAG, FastAPI, and Scikit-learn, with 20+ completed projects at Red & White Skill Education.'
    },
    'top-project': {
      q: 'Flagship AI Projects',
      a: 'VeritasRAG combines Okapi BM25 + 3072-d Gemini ChromaDB via RRF and a LangGraph CRAG faithfulness loop. Alongside it, California House Price Prediction hits 0.8613 R² via RidgeCV stacking, and the NER AI Landslide Early Warning System monitors 8 NE states with XGBoost, YOLOv8, Groq LLM, and Twilio.'
    },
    skills: {
      q: 'Tirth Skills & Tech Stack',
      a: 'Python, SQL (MySQL), PyTorch, TensorFlow/Keras, Hugging Face, Transformers (DistilBERT/GPT-2, Self-Attention, KV-Cache), CNNs/MobileNetV2, RNNs/LSTM/GRU, LangGraph, LangChain, ChromaDB, BM25, Scikit-learn, XGBoost, YOLOv8, OpenCV, Groq API, FastAPI, Streamlit, Docker, Power BI, and Excel.'
    },
    'bi-sql': {
      q: 'Deep Learning, EDA & BI Work',
      a: 'Built Transformers from scratch in NumPy (2.52e-8 parity vs DistilBERT), IMDB GRU sentiment (89.70% Acc, 0.9603 AUC), CIFAR-10 MobileNetV2 (87.24% Acc), 9K+ AQI & 12-yr India Economy EDA, a 250K+ Excel Diabetes suite, Power BI dashboards (10+ KPIs), and a 5+ table MySQL Hospital DB.'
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
