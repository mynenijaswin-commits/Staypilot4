/* =========================================================================
   StayPilot Enhancement Layer — Non-destructive Motion & Paid Tier Value UI
   Safely augments the existing compiled React bundle without rebuilding it.
   ========================================================================= */
(function () {
  'use strict';

  // ---------- Saved Display Mode (Auto / Mobile / Computer) ----------
  const VIEW_MODE_KEY = 'staypilot_view_mode_v1';
  const VALID_MODES = ['auto', 'mobile', 'computer'];

  function readViewMode() {
    try {
      const saved = localStorage.getItem(VIEW_MODE_KEY);
      if (saved && VALID_MODES.includes(saved)) return saved;
    } catch {}
    return 'auto';
  }

  function applyViewModeAttr(mode) {
    const html = document.documentElement;
    if (mode === 'mobile' || mode === 'computer') {
      html.setAttribute('data-sp-layout', mode);
    } else {
      html.removeAttribute('data-sp-layout');
    }
  }

  applyViewModeAttr(readViewMode());

  // ---------- Handle Supabase Email Confirmation / Recovery Callback ----------
  let pendingToast = null;
  (function handleAuthCallback() {
    try {
      const rawHash = window.location.hash || '';
      if (rawHash.includes('access_token=') || rawHash.includes('error_description=')) {
        const queryPart = rawHash.startsWith('#') ? rawHash.slice(1) : rawHash;
        const params = new URLSearchParams(queryPart);
        const accessToken = params.get('access_token');
        const refreshToken = params.get('refresh_token');
        const type = params.get('type') || '';
        const errDesc = params.get('error_description');

        if (accessToken) {
          localStorage.setItem('staypilot_token', accessToken);
          if (refreshToken) {
            localStorage.setItem('staypilot_refresh_token', refreshToken);
          }
          const nextHash = type === 'recovery' ? '#/reset-password' : '#/dashboard';
          window.history.replaceState(
            null,
            '',
            window.location.pathname + window.location.search + nextHash
          );
          pendingToast =
            type === 'recovery'
              ? 'Verification complete. You can now set a new password.'
              : 'Email confirmed! Welcome to StayPilot.';
        } else if (errDesc) {
          window.history.replaceState(
            null,
            '',
            window.location.pathname + window.location.search + '#/login'
          );
          pendingToast = decodeURIComponent(errDesc.replace(/\+/g, ' '));
        }
      }
    } catch {}
  })();

  function showPendingToast() {
    if (!pendingToast) return;
    const msg = pendingToast;
    pendingToast = null;
    const toast = document.createElement('div');
    toast.setAttribute('role', 'status');
    toast.textContent = msg;
    toast.style.cssText =
      'position:fixed;bottom:24px;right:24px;z-index:10001;padding:12px 18px;border-radius:10px;background:#0b192c;color:#ffffff;border:1px solid rgba(45,212,191,0.55);font-size:13px;font-weight:600;box-shadow:0 16px 36px -12px rgba(0,0,0,0.45);transition:opacity 300ms ease,transform 300ms ease;';
    document.body.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      setTimeout(() => toast.remove(), 320);
    }, 5000);
  }

  const prefersReducedMotion =
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Global Progress Bars ----------
  let scrollBar = null;
  let routeBar = null;

  function ensureBars() {
    if (!scrollBar) {
      scrollBar = document.createElement('div');
      scrollBar.id = 'sp-scroll-bar';
      document.body.appendChild(scrollBar);
    }
    if (!routeBar) {
      routeBar = document.createElement('div');
      routeBar.id = 'sp-route-progress';
      document.body.appendChild(routeBar);
    }
  }

  function updateScrollBar() {
    if (!scrollBar) return;
    const doc = document.documentElement;
    const max = Math.max(1, doc.scrollHeight - window.innerHeight);
    const ratio = Math.min(1, Math.max(0, window.scrollY / max));
    scrollBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
  }

  function pulseRouteBar() {
    if (!routeBar || prefersReducedMotion) return;
    routeBar.classList.remove('is-active');
    void routeBar.offsetWidth;
    routeBar.classList.add('is-active');
  }

  // ---------- Scroll Reveal Observer ----------
  const revealed = new WeakSet();
  let revealObserver = null;

  function getRevealObserver() {
    if (revealObserver) return revealObserver;
    if (typeof IntersectionObserver === 'undefined' || prefersReducedMotion) {
      return null;
    }
    revealObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -32px 0px' }
    );
    return revealObserver;
  }

  function markReveal(el, delayMs) {
    if (!el || revealed.has(el)) return;
    revealed.add(el);
    el.classList.add('sp-reveal');
    if (delayMs > 0) {
      el.style.setProperty('--sp-delay', `${Math.min(delayMs, 420)}ms`);
    }
    const obs = getRevealObserver();
    if (!obs) {
      el.classList.add('is-visible');
      return;
    }
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96) {
      requestAnimationFrame(() => el.classList.add('is-visible'));
    } else {
      obs.observe(el);
    }
    // Safety fallback so nothing can ever remain hidden
    setTimeout(() => el.classList.add('is-visible'), 900);
  }

  // ---------- Spotlight Mouse Tracking ----------
  const spotlightBound = new WeakSet();
  function bindSpotlight(el) {
    if (!el || spotlightBound.has(el)) return;
    spotlightBound.add(el);
    el.classList.add('sp-spotlight');
    el.addEventListener(
      'pointermove',
      (ev) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--sp-mx', `${ev.clientX - r.left}px`);
        el.style.setProperty('--sp-my', `${ev.clientY - r.top}px`);
      },
      { passive: true }
    );
  }

  // ---------- Button Shine Sweep ----------
  function enhanceButtons(root) {
    const btns = root.querySelectorAll('a, button');
    for (const btn of btns) {
      if (btn.dataset.spShine) continue;
      const cls = btn.className || '';
      if (
        typeof cls === 'string' &&
        (cls.includes('bg-teal-600') ||
          cls.includes('bg-teal-500') ||
          cls.includes('bg-[#0b192c]'))
      ) {
        btn.classList.add('sp-btn-shine');
        btn.dataset.spShine = '1';
      }
    }
  }

  // ---------- Hero Ambient Overlay ----------
  let lastHeroNode = null;
  function enhanceHero() {
    const hero = document.querySelector('#root section.relative.overflow-hidden');
    if (!hero || hero.dataset.spHero) return;
    hero.dataset.spHero = '1';
    hero.classList.add('sp-hero-enhanced');
    lastHeroNode = hero;

    const grid = document.createElement('div');
    grid.className = 'sp-hero-grid-overlay';
    grid.dataset.spInjected = '1';

    const orb1 = document.createElement('div');
    orb1.className = 'sp-hero-orb sp-hero-orb--one';
    orb1.dataset.spInjected = '1';

    const orb2 = document.createElement('div');
    orb2.className = 'sp-hero-orb sp-hero-orb--two';
    orb2.dataset.spInjected = '1';

    hero.insertBefore(orb2, hero.firstChild);
    hero.insertBefore(orb1, hero.firstChild);
    hero.insertBefore(grid, hero.firstChild);
  }

  function updateHeroParallax() {
    if (!lastHeroNode || !document.contains(lastHeroNode) || prefersReducedMotion) {
      return;
    }
    const y = window.scrollY;
    if (y > 900) return;
    const orb1 = lastHeroNode.querySelector('.sp-hero-orb--one');
    const orb2 = lastHeroNode.querySelector('.sp-hero-orb--two');
    if (orb1) orb1.style.transform = `translate3d(0, ${(y * 0.16).toFixed(1)}px, 0)`;
    if (orb2) orb2.style.transform = `translate3d(0, ${(-y * 0.1).toFixed(1)}px, 0)`;
  }

  // ---------- Paid Tier Highlight Copy ----------
  const HIGHLIGHT_RE =
    /(\b500 monthly AI|\b5,000 monthly AI|0%-?commission|2[×x] capacity|unlimited rooms|two-way ota|99\.95%|15-min|4-hr|4-hour|sso|white-label|rate-parity|night audit|smart-lock)/i;

  function addRibbon(card, type, text) {
    if (card.querySelector('.sp-tier-ribbon')) return;
    const ribbon = document.createElement('div');
    ribbon.className = `sp-tier-ribbon sp-tier-ribbon--${type}`;
    ribbon.dataset.spInjected = '1';
    ribbon.textContent = text;
    card.appendChild(ribbon);
  }

  function classifyPricingCard(card) {
    const text = (card.textContent || '').trim();
    if (!text) return null;
    if (/\bEnterprise\b/.test(text) && /\$101|₹8,499|₹6,799|\$81/.test(text)) {
      return 'enterprise';
    }
    if (/\bProfessional\b/.test(text) && /\$19|₹999|₹799|\$15/.test(text)) {
      return 'professional';
    }
    if (/\bStarter\b/.test(text) && /\bFree\b/.test(text)) {
      return 'starter';
    }
    return null;
  }

  // ---------- Interactive ROI & Comparison Drawer ----------
  const COMPARE_ROWS = [
    ['Properties & Staff', '1 prop / 4 staff', '10 props / 100 staff (2×)', 'Unlimited', 'Unlimited + group P&L', 'Unlimited + multi-entity'],
    ['Rooms & Beds', 'Up to 10 rooms', 'Unlimited (0 fees)', 'Unlimited', 'Unlimited', 'Unlimited'],
    ['Monthly AI Credits', '—', '500 credits / mo', '5,000 credits / mo', '25,000 credits / mo', '100,000 credits / mo'],
    ['AI Copilot Engine', 'Locked', 'Fast (3 core tools)', 'Deep (6 tools + reports)', 'Deep Priority + Cohorts', 'Boardroom Governance'],
    ['Executive Statistics', 'Basic summary', 'Core ADR/RevPAR/Mix', '+ GOPPAR, Ops & Bench', '+ 30/60/90d Forecast', '+ Health Index & Anomalies'],
    ['OTA Channel Sync', 'Manual only', 'Two-way (5 major OTAs)', 'Two-way + rate parity', 'Auto parity auditor', 'Custom global channels'],
    ['Direct Booking Engine', 'Basic page', '0% commission + upsells', 'White-label & domain', 'Multi-brand engine', 'Native white-label app'],
    ['Reports & Exports', 'Basic view', 'Executive CSV/PDF', 'Night audit & CSV', 'Group P&L + cohorts', 'Boardroom .md + .csv packs'],
    ['API & Integrations', '—', 'Webhooks ready', 'Full REST API & PMS', 'ERP sync + cluster', 'Private isolated tenant'],
    ['Security & Compliance', 'Standard', 'Role controls', 'SSO/SAML 2.0 & SOC-2', 'Multi-region RBAC', 'SOC-2 packs + residency'],
    ['Support SLA', 'Community', '4-hr email & live chat', '24/7 (15-min SLA)', 'Dedicated mgr (10-min)', 'War-room (5-min 24/7)'],
  ];

  function buildRoiDrawer(isBilling) {
    const shell = document.createElement('div');
    shell.className = `sp-roi-shell${isBilling ? ' sp-roi-shell--billing' : ''}`;
    shell.dataset.spInjected = '1';
    shell.dataset.spRoi = isBilling ? 'billing' : 'landing';

    const rowsHtml = COMPARE_ROWS.map(
      ([label, free, pro, ent, scale, sov]) =>
        `<tr>
          <td><strong>${label}</strong></td>
          <td>${free}</td>
          <td class="is-pro-col">${pro}</td>
          <td class="is-ent-col">${ent}</td>
          <td class="is-pro-col">${scale}</td>
          <td class="is-ent-col">${sov}</td>
        </tr>`
    ).join('');

    shell.innerHTML = `
      <div class="sp-roi-bar">
        <div class="sp-roi-meta">
          <span class="sp-roi-dot" aria-hidden="true"></span>
          <div>
            <div class="sp-roi-title">5 plans from Free up to Global Sovereign ($1,999/mo) with scaling AI &amp; Executive Statistics</div>
            <div class="sp-roi-sub">Compare Professional, Enterprise, Chain Scale &amp; Global Sovereign capabilities side-by-side.</div>
          </div>
        </div>
        <button type="button" class="sp-roi-toggle" aria-expanded="false">
          <span>ROI Estimator &amp; Full Comparison</span>
          <span class="sp-roi-toggle-arrow" aria-hidden="true">▾</span>
        </button>
      </div>
      <div class="sp-roi-panel" aria-hidden="true">
        <div class="sp-roi-panel-inner">
          <div class="sp-roi-content">
            <div class="sp-roi-calc">
              <div>
                <div class="sp-roi-label">
                  <span>Your room / unit count</span>
                  <strong data-sp-rooms-val>16 rooms</strong>
                </div>
                <input class="sp-roi-slider" data-sp-rooms type="range" min="5" max="100" step="1" value="16" />
              </div>
              <div>
                <div class="sp-roi-label">
                  <span>Avg. nightly rate (USD)</span>
                  <strong data-sp-rate-val>$85 / night</strong>
                </div>
                <input class="sp-roi-slider" data-sp-rate type="range" min="35" max="350" step="5" value="85" />
              </div>
              <div class="sp-roi-result">
                <div class="sp-roi-result-kicker">Est. Monthly Uplift</div>
                <div class="sp-roi-result-num" data-sp-uplift>+$2,140/mo</div>
                <div class="sp-roi-result-note" data-sp-roi-note>~112× Professional plan ($19/mo)</div>
              </div>
            </div>
            <div class="sp-compare-wrap">
              <table class="sp-compare-table">
                <thead>
                  <tr>
                    <th>Capability</th>
                    <th>Starter (Free)</th>
                    <th class="is-pro-col">Professional ($19/mo)</th>
                    <th class="is-ent-col">Enterprise ($101/mo)</th>
                    <th class="is-pro-col">Chain Scale ($599/mo)</th>
                    <th class="is-ent-col">Global Sovereign ($1,999/mo)</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </div>
            <div class="sp-roi-disclaimer">
              Illustrative estimate assuming ~60% occupancy, +5% smart-pricing lift, and 15% of bookings shifted from 15%-commission OTAs to your 0%-commission direct booking engine. Actual results vary by property and market.
            </div>
          </div>
        </div>
      </div>
    `;

    const toggleBtn = shell.querySelector('.sp-roi-toggle');
    const panel = shell.querySelector('.sp-roi-panel');
    const roomsInput = shell.querySelector('[data-sp-rooms]');
    const rateInput = shell.querySelector('[data-sp-rate]');
    const roomsVal = shell.querySelector('[data-sp-rooms-val]');
    const rateVal = shell.querySelector('[data-sp-rate-val]');
    const upliftEl = shell.querySelector('[data-sp-uplift]');
    const noteEl = shell.querySelector('[data-sp-roi-note]');

    function recalc() {
      const rooms = Number(roomsInput.value);
      const rate = Number(rateInput.value);
      roomsVal.textContent = `${rooms} rooms`;
      rateVal.textContent = `$${rate} / night`;

      const monthlyGross = rooms * rate * 30 * 0.6;
      const pricingLift = monthlyGross * 0.05;
      const otaSavings = monthlyGross * 0.15 * 0.15;
      const total = Math.round(pricingLift + otaSavings);
      const fmt = total.toLocaleString('en-US');

      upliftEl.textContent = `+$${fmt}/mo`;
      if (rooms >= 35) {
        const mult = Math.max(1, Math.round(total / 101));
        noteEl.textContent = `~${mult}× Enterprise plan ($101/mo) · ideal for portfolios`;
      } else {
        const mult = Math.max(1, Math.round(total / 19));
        noteEl.textContent = `~${mult}× Professional plan ($19/mo)`;
      }
    }

    recalc();
    roomsInput.addEventListener('input', recalc);
    rateInput.addEventListener('input', recalc);

    toggleBtn.addEventListener('click', () => {
      const open = shell.classList.toggle('is-open');
      toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      panel.setAttribute('aria-hidden', open ? 'false' : 'true');
    });

    return shell;
  }

  function enhancePricingGrids() {
    const grids = document.querySelectorAll('#root .grid.md\\:grid-cols-3');
    grids.forEach((grid) => {
      const cards = Array.from(grid.children).filter((c) => c.nodeType === 1);
      if (cards.length < 3) return;

      let matched = 0;
      cards.forEach((card, idx) => {
        const tier = classifyPricingCard(card);
        if (!tier) return;
        matched++;
        card.classList.add('sp-tier-card');
        bindSpotlight(card);
        markReveal(card, idx * 90);

        if (tier === 'professional') {
          card.classList.add('sp-tier-pro');
          addRibbon(card, 'pro', '★ Most Popular · Best Value');
        } else if (tier === 'enterprise') {
          card.classList.add('sp-tier-ent');
          addRibbon(card, 'ent', '◆ All-Inclusive · Unlimited');
        } else {
          card.classList.add('sp-tier-free');
          addRibbon(card, 'free', 'Free Forever');
        }

        const items = card.querySelectorAll('li span');
        items.forEach((span) => {
          if (HIGHLIGHT_RE.test(span.textContent || '')) {
            span.classList.add('sp-feat-highlight');
          }
        });
      });

      if (matched >= 2) {
        const isBilling = (window.location.hash || '').includes('/billing');
        const key = isBilling ? 'billing' : 'landing';
        const existingPrem = grid.parentElement
          ? grid.parentElement.querySelector(`[data-sp-premium="${key}"]`)
          : null;
        if (!existingPrem && grid.parentElement) {
          const prem = buildPremiumPlansSection(isBilling);
          grid.insertAdjacentElement('afterend', prem);
          markReveal(prem, 140);
        }
        const existing = grid.parentElement
          ? grid.parentElement.querySelector(`[data-sp-roi="${key}"]`)
          : null;
        if (!existing && grid.parentElement) {
          const anchor = grid.parentElement.querySelector(`[data-sp-premium="${key}"]`) || grid;
          const drawer = buildRoiDrawer(isBilling);
          anchor.insertAdjacentElement('afterend', drawer);
          markReveal(drawer, 190);
        }
      }
    });
  }

  // ---------- Reveal Sections & Cards Across the App ----------
  function enhanceGeneralCards() {
    const sections = document.querySelectorAll('#root section');
    sections.forEach((sec, idx) => {
      if (idx === 0) return;
      const headings = sec.querySelectorAll('h2, h3');
      headings.forEach((h, hi) => markReveal(h, hi * 50));
    });

    const cardGrids = document.querySelectorAll('#root .grid');
    cardGrids.forEach((grid) => {
      const children = Array.from(grid.children).filter((c) => c.nodeType === 1);
      if (children.length < 2 || children.length > 12) return;
      children.forEach((card, i) => {
        const cls = typeof card.className === 'string' ? card.className : '';
        if (cls.includes('rounded-') && (cls.includes('border') || cls.includes('shadow'))) {
          bindSpotlight(card);
          markReveal(card, i * 65);
        }
      });
    });
  }

  // ---------- Cleanup Injected Nodes on Route Change ----------
  function cleanupInjected() {
    document.querySelectorAll('[data-sp-injected="1"]').forEach((node) => {
      node.remove();
    });
    document.querySelectorAll('[data-sp-hero]').forEach((node) => {
      delete node.dataset.spHero;
    });
  }

  let routeEnterTimer = null;
  function applyRouteEntrance() {
    pulseRouteBar();
    const target =
      document.querySelector('#root main') ||
      document.querySelector('#root > div');
    if (target && !prefersReducedMotion) {
      if (routeEnterTimer) clearTimeout(routeEnterTimer);
      target.classList.remove('sp-route-enter');
      void target.offsetWidth;
      target.classList.add('sp-route-enter');
      const cleanup = () => {
        target.classList.remove('sp-route-enter');
        target.removeEventListener('animationend', cleanup);
        if (routeEnterTimer) {
          clearTimeout(routeEnterTimer);
          routeEnterTimer = null;
        }
      };
      target.addEventListener('animationend', cleanup, { once: true });
      routeEnterTimer = setTimeout(cleanup, 520);
    }
  }

  function closeTopModal() {
    const modals = document.querySelectorAll('#root .fixed.inset-0.z-50.items-center.justify-center');
    if (!modals.length) return false;
    const top = modals[modals.length - 1];
    const closeBtn = top.querySelector(':scope > div > div:first-child button');
    if (closeBtn) {
      closeBtn.click();
      return true;
    }
    return false;
  }

  function bindModalDismiss() {
    document.addEventListener('click', (ev) => {
      const target = ev.target;
      if (
        target &&
        target.nodeType === 1 &&
        target.matches('#root .fixed.inset-0.z-50.items-center.justify-center')
      ) {
        const closeBtn = target.querySelector(':scope > div > div:first-child button');
        if (closeBtn) closeBtn.click();
      }
    });
    document.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Escape') return;
      const aiDrawer = document.querySelector('.sp-ai-backdrop');
      if (aiDrawer) {
        aiDrawer.remove();
        return;
      }
      const overlay = document.querySelector('.sp-cam-backdrop, .sp-lightbox-backdrop');
      if (overlay) {
        const btn = overlay.querySelector('[data-sp-cam-close], [data-sp-lb-close]');
        if (btn) btn.click();
        return;
      }
      closeTopModal();
    });
  }

  // ---------- Guest ID Document Store (Upload + Live Camera Capture) ----------
  const DOCS_KEY = 'staypilot_guest_docs_v1';
  const MAX_PDF_BYTES = 1.5 * 1024 * 1024;
  let pendingGuestDoc = null;

  function loadAllGuestDocs() {
    try {
      const raw = localStorage.getItem(DOCS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveAllGuestDocs(map) {
    try {
      localStorage.setItem(DOCS_KEY, JSON.stringify(map));
      return true;
    } catch {
      return false;
    }
  }

  window.__spGuestDocs = {
    getPending() {
      return pendingGuestDoc;
    },
    clearPending() {
      pendingGuestDoc = null;
    },
    commitPending(guestId) {
      if (!guestId || !pendingGuestDoc) return false;
      const hasContent =
        pendingGuestDoc.dataUrl || pendingGuestDoc.idType || pendingGuestDoc.idNumber;
      if (!hasContent) {
        pendingGuestDoc = null;
        return false;
      }
      const all = loadAllGuestDocs();
      all[guestId] = { ...pendingGuestDoc, updatedAt: new Date().toISOString() };
      const ok = saveAllGuestDocs(all);
      pendingGuestDoc = null;
      return ok;
    },
    get(guestId) {
      if (!guestId) return null;
      const all = loadAllGuestDocs();
      return all[guestId] || null;
    },
    set(guestId, doc) {
      if (!guestId) return false;
      const all = loadAllGuestDocs();
      if (!doc || (!doc.dataUrl && !doc.idType && !doc.idNumber)) {
        delete all[guestId];
      } else {
        all[guestId] = { ...doc, updatedAt: new Date().toISOString() };
      }
      return saveAllGuestDocs(all);
    },
  };

  function compressImageToDataUrl(fileOrCanvas, fileName) {
    return new Promise((resolve, reject) => {
      const finishFromCanvas = (canvas) => {
        try {
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          resolve({
            dataUrl,
            mimeType: 'image/jpeg',
            fileName: fileName || 'id-photo.jpg',
          });
        } catch (err) {
          reject(err);
        }
      };

      if (fileOrCanvas instanceof HTMLCanvasElement) {
        finishFromCanvas(fileOrCanvas);
        return;
      }

      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Could not decode image file.'));
        img.onload = () => {
          const maxDim = 1280;
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          finishFromCanvas(canvas);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(fileOrCanvas);
    });
  }

  function processUploadedFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error('No file selected.'));
        return;
      }
      if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
        if (file.size > MAX_PDF_BYTES) {
          reject(new Error('PDF must be 1.5 MB or smaller.'));
          return;
        }
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Could not read PDF file.'));
        reader.onload = () =>
          resolve({
            dataUrl: String(reader.result),
            mimeType: 'application/pdf',
            fileName: file.name || 'id-document.pdf',
          });
        reader.readAsDataURL(file);
        return;
      }
      if (file.type.startsWith('image/')) {
        compressImageToDataUrl(file, file.name || 'id-document.jpg')
          .then(resolve)
          .catch(reject);
        return;
      }
      reject(new Error('Please choose an image (JPG, PNG, WebP) or a PDF file.'));
    });
  }

  function openLightbox(doc) {
    if (!doc || !doc.dataUrl) return;
    const backdrop = document.createElement('div');
    backdrop.className = 'sp-lightbox-backdrop';
    backdrop.innerHTML = `
      <div class="sp-lightbox-inner" role="dialog" aria-modal="true" aria-label="Identification document preview">
        <img src="${doc.dataUrl}" alt="${doc.fileName || 'ID document'}" />
        <div class="sp-lightbox-bar">
          <span>${doc.fileName || 'Identification document'}</span>
          <div style="display:flex;gap:0.5rem;">
            <a class="sp-id-btn sp-id-btn--primary" href="${doc.dataUrl}" download="${doc.fileName || 'id-document.jpg'}">Download</a>
            <button type="button" class="sp-id-btn" data-sp-lb-close>Close</button>
          </div>
        </div>
      </div>
    `;
    const close = () => backdrop.remove();
    backdrop.querySelector('[data-sp-lb-close]').addEventListener('click', close);
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) close();
    });
    document.body.appendChild(backdrop);
  }

  function openCameraCapture(onCapture, onFallbackFile) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onFallbackFile();
      return;
    }

    let stream = null;
    let facingMode = 'environment';
    let capturedData = null;

    const backdrop = document.createElement('div');
    backdrop.className = 'sp-cam-backdrop';
    backdrop.innerHTML = `
      <div class="sp-cam-card" role="dialog" aria-modal="true" aria-label="Take ID photo">
        <div class="sp-cam-head">
          <span>Capture Identification Photo</span>
          <button type="button" class="sp-id-btn" data-sp-cam-close>Close</button>
        </div>
        <div class="sp-cam-stage">
          <video autoplay playsinline muted></video>
          <img hidden alt="Captured ID preview" />
          <div class="sp-cam-frame" data-sp-cam-frame></div>
        </div>
        <div class="sp-cam-controls">
          <button type="button" class="sp-id-btn" data-sp-cam-flip>Flip Camera</button>
          <button type="button" class="sp-id-btn sp-id-btn--primary" data-sp-cam-snap>Capture Photo</button>
          <button type="button" class="sp-id-btn" data-sp-cam-retake hidden>Retake</button>
          <button type="button" class="sp-id-btn sp-id-btn--primary" data-sp-cam-use hidden>Use Photo</button>
        </div>
        <div class="sp-cam-hint">Align the ID card or passport inside the dashed frame.</div>
      </div>
    `;

    const video = backdrop.querySelector('video');
    const previewImg = backdrop.querySelector('img');
    const frame = backdrop.querySelector('[data-sp-cam-frame]');
    const flipBtn = backdrop.querySelector('[data-sp-cam-flip]');
    const snapBtn = backdrop.querySelector('[data-sp-cam-snap]');
    const retakeBtn = backdrop.querySelector('[data-sp-cam-retake]');
    const useBtn = backdrop.querySelector('[data-sp-cam-use]');
    const closeBtn = backdrop.querySelector('[data-sp-cam-close]');
    const hint = backdrop.querySelector('.sp-cam-hint');

    function stopStream() {
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
      }
    }

    function closeAll() {
      stopStream();
      backdrop.remove();
    }

    async function startStream() {
      stopStream();
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        video.srcObject = stream;
        hint.textContent = 'Align the ID card or passport inside the dashed frame.';
      } catch {
        closeAll();
        onFallbackFile('Camera access unavailable or denied — please choose a photo from your device.');
      }
    }

    flipBtn.addEventListener('click', () => {
      facingMode = facingMode === 'environment' ? 'user' : 'environment';
      startStream();
    });

    snapBtn.addEventListener('click', () => {
      if (!video.videoWidth || !video.videoHeight) return;
      const maxDim = 1280;
      let w = video.videoWidth;
      let h = video.videoHeight;
      if (w > maxDim || h > maxDim) {
        if (w >= h) {
          h = Math.round((h * maxDim) / w);
          w = maxDim;
        } else {
          w = Math.round((w * maxDim) / h);
          h = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(video, 0, 0, w, h);
      capturedData = {
        dataUrl: canvas.toDataURL('image/jpeg', 0.84),
        mimeType: 'image/jpeg',
        fileName: `id-photo-${new Date().toISOString().slice(0, 10)}.jpg`,
      };
      previewImg.src = capturedData.dataUrl;
      previewImg.hidden = false;
      video.hidden = true;
      frame.hidden = true;
      snapBtn.hidden = true;
      flipBtn.hidden = true;
      retakeBtn.hidden = false;
      useBtn.hidden = false;
      hint.textContent = 'Looks clear and readable? Click Use Photo to attach.';
    });

    retakeBtn.addEventListener('click', () => {
      capturedData = null;
      previewImg.hidden = true;
      video.hidden = false;
      frame.hidden = false;
      snapBtn.hidden = false;
      flipBtn.hidden = false;
      retakeBtn.hidden = true;
      useBtn.hidden = true;
      hint.textContent = 'Align the ID card or passport inside the dashed frame.';
    });

    useBtn.addEventListener('click', () => {
      if (capturedData) onCapture(capturedData);
      closeAll();
    });

    closeBtn.addEventListener('click', closeAll);
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) closeAll();
    });

    document.body.appendChild(backdrop);
    startStream();
  }

  function createIdDocWidget({ initialDoc, onChange, mode }) {
    let current = initialDoc ? { ...initialDoc } : { idType: '', idNumber: '', dataUrl: '', mimeType: '', fileName: '' };

    const box = document.createElement('div');
    box.className = 'sp-id-box';
    box.dataset.spIdWidget = mode;

    box.innerHTML = `
      <div class="sp-id-head">
        <span class="sp-id-title">Identification Document</span>
        <span class="sp-id-opt">Optional</span>
      </div>
      <div class="sp-id-fields">
        <select class="sp-id-input" data-sp-id-type aria-label="ID document type">
          <option value="">ID Type (optional)</option>
          <option value="Passport">Passport</option>
          <option value="Driver's License">Driver's License</option>
          <option value="National ID">National ID</option>
          <option value="Visa">Visa</option>
          <option value="Other">Other</option>
        </select>
        <input type="text" class="sp-id-input" data-sp-id-num placeholder="Document # (optional)" aria-label="Document number" />
      </div>
      <div class="sp-id-actions">
        <input type="file" accept="image/*,.pdf" hidden data-sp-file-upload />
        <input type="file" accept="image/*" capture="environment" hidden data-sp-file-cam />
        <button type="button" class="sp-id-btn" data-sp-btn-upload>Upload Document</button>
        <button type="button" class="sp-id-btn sp-id-btn--primary" data-sp-btn-cam>Take Photo</button>
      </div>
      <div data-sp-preview-slot></div>
      <div class="sp-id-err" hidden data-sp-id-err></div>
      <div class="sp-id-note">Stored securely on this browser/device for quick desk check-in. Supports JPG, PNG, WebP, or PDF (max 1.5 MB).</div>
    `;

    const typeEl = box.querySelector('[data-sp-id-type]');
    const numEl = box.querySelector('[data-sp-id-num]');
    const fileInput = box.querySelector('[data-sp-file-upload]');
    const camInput = box.querySelector('[data-sp-file-cam]');
    const uploadBtn = box.querySelector('[data-sp-btn-upload]');
    const camBtn = box.querySelector('[data-sp-btn-cam]');
    const previewSlot = box.querySelector('[data-sp-preview-slot]');
    const errEl = box.querySelector('[data-sp-id-err]');

    typeEl.value = current.idType || '';
    numEl.value = current.idNumber || '';

    function showErr(text) {
      if (!text) {
        errEl.hidden = true;
        errEl.textContent = '';
      } else {
        errEl.hidden = false;
        errEl.textContent = text;
      }
    }

    function emit() {
      current.idType = typeEl.value;
      current.idNumber = numEl.value.trim();
      const ok = onChange(
        current.dataUrl || current.idType || current.idNumber ? { ...current } : null
      );
      if (ok === false) {
        showErr('Browser storage is full. Try removing an old document or using a smaller photo.');
      }
    }

    function renderPreview() {
      previewSlot.innerHTML = '';
      if (!current.dataUrl) return;
      const wrap = document.createElement('div');
      wrap.className = 'sp-id-preview';
      const isPdf =
        current.mimeType === 'application/pdf' || /\.pdf$/i.test(current.fileName || '');

      if (isPdf) {
        const badge = document.createElement('div');
        badge.className = 'sp-id-pdf-badge';
        badge.textContent = 'PDF';
        wrap.appendChild(badge);
      } else {
        const thumb = document.createElement('img');
        thumb.className = 'sp-id-thumb';
        thumb.src = current.dataUrl;
        thumb.alt = current.fileName || 'ID preview';
        thumb.title = 'Click to enlarge';
        thumb.addEventListener('click', () => openLightbox(current));
        wrap.appendChild(thumb);
      }

      const meta = document.createElement('div');
      meta.className = 'sp-id-preview-meta';
      const nameDiv = document.createElement('div');
      nameDiv.className = 'sp-id-preview-name';
      nameDiv.textContent = current.fileName || (isPdf ? 'id-document.pdf' : 'id-photo.jpg');
      meta.appendChild(nameDiv);
      const subDiv = document.createElement('div');
      subDiv.textContent = isPdf ? 'PDF document attached' : 'Photo attached (click to zoom)';
      meta.appendChild(subDiv);
      wrap.appendChild(meta);

      const actionWrap = document.createElement('div');
      actionWrap.style.cssText = 'display:flex;gap:0.35rem;flex-shrink:0;';

      const dl = document.createElement('a');
      dl.className = 'sp-id-btn';
      dl.href = current.dataUrl;
      dl.download = current.fileName || (isPdf ? 'id-document.pdf' : 'id-photo.jpg');
      dl.textContent = isPdf ? 'Save' : 'View';
      if (!isPdf) {
        dl.addEventListener('click', (ev) => {
          ev.preventDefault();
          openLightbox(current);
        });
      }
      actionWrap.appendChild(dl);

      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'sp-id-btn sp-id-btn--danger';
      rm.textContent = 'Remove';
      rm.addEventListener('click', () => {
        current.dataUrl = '';
        current.mimeType = '';
        current.fileName = '';
        showErr('');
        renderPreview();
        emit();
      });
      actionWrap.appendChild(rm);

      wrap.appendChild(actionWrap);
      previewSlot.appendChild(wrap);
    }

    async function handleFileSelection(file) {
      if (!file) return;
      showErr('');
      try {
        const processed = await processUploadedFile(file);
        current.dataUrl = processed.dataUrl;
        current.mimeType = processed.mimeType;
        current.fileName = processed.fileName;
        renderPreview();
        emit();
      } catch (err) {
        showErr(err instanceof Error ? err.message : 'Could not attach document.');
      }
    }

    typeEl.addEventListener('change', emit);
    numEl.addEventListener('input', emit);
    uploadBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', () => {
      const f = fileInput.files && fileInput.files[0];
      fileInput.value = '';
      handleFileSelection(f);
    });
    camInput.addEventListener('change', () => {
      const f = camInput.files && camInput.files[0];
      camInput.value = '';
      handleFileSelection(f);
    });
    camBtn.addEventListener('click', () => {
      showErr('');
      openCameraCapture(
        (captured) => {
          current.dataUrl = captured.dataUrl;
          current.mimeType = captured.mimeType;
          current.fileName = captured.fileName;
          renderPreview();
          emit();
        },
        (fallbackMsg) => {
          if (fallbackMsg) showErr(fallbackMsg);
          camInput.click();
        }
      );
    });

    renderPreview();
    return box;
  }

  function enhanceGuestModals() {
    if (!(window.location.hash || '').includes('/guests')) return;

    // 1. Add Guest Profile modal -> insert optional ID Upload / Camera box
    const headings = document.querySelectorAll('h2, h3');
    for (const h of headings) {
      const titleText = (h.textContent || '').trim();
      if (titleText === 'Add Guest Profile') {
        const modal =
          h.closest('.rounded-2xl') ||
          h.closest('[role="dialog"]') ||
          h.parentElement?.parentElement?.parentElement;
        if (!modal) continue;
        const form = modal.querySelector('form');
        if (!form || form.querySelector('[data-sp-id-widget="add"]')) continue;
        pendingGuestDoc = null;
        const widget = createIdDocWidget({
          mode: 'add',
          initialDoc: null,
          onChange(doc) {
            pendingGuestDoc = doc;
            return true;
          },
        });
        const submitRow = form.querySelector('.flex.justify-end');
        if (submitRow) {
          form.insertBefore(widget, submitRow);
        } else {
          form.appendChild(widget);
        }
      }
    }

    // 2. Existing Guest Profile modal -> show & edit attached ID document
    const paras = document.querySelectorAll('p');
    for (const p of paras) {
      if ((p.textContent || '').trim() !== 'Reservation & payment history') continue;
      const modal =
        p.closest('.rounded-2xl') ||
        p.closest('[role="dialog"]') ||
        p.parentElement?.parentElement?.parentElement;
      if (!modal) continue;
      const guestId = window.__spLastViewedGuestId;
      if (!guestId) continue;
      const existing = modal.querySelector('[data-sp-id-widget="view"]');
      if (existing && existing.dataset.spGuestId === guestId) continue;
      if (existing) existing.remove();

      const body = modal.querySelector('.space-y-4');
      if (!body) continue;
      const savedDoc = window.__spGuestDocs.get(guestId);
      const sbMeta =
        window.__spLastViewedGuest && window.__spLastViewedGuest.id === guestId
          ? window.__spLastViewedGuest
          : null;
      const mergedDoc = savedDoc
        ? {
            ...savedDoc,
            idType: savedDoc.idType || (sbMeta ? sbMeta.idType : ''),
            idNumber: savedDoc.idNumber || (sbMeta ? sbMeta.idNumber : ''),
          }
        : sbMeta && (sbMeta.idType || sbMeta.idNumber)
          ? { idType: sbMeta.idType, idNumber: sbMeta.idNumber, dataUrl: '', mimeType: '', fileName: '' }
          : null;
      const widget = createIdDocWidget({
        mode: 'view',
        initialDoc: mergedDoc,
        onChange(doc) {
          return window.__spGuestDocs.set(guestId, doc);
        },
      });
      widget.dataset.spGuestId = guestId;
      const firstBlock = body.firstElementChild;
      if (firstBlock) {
        firstBlock.insertAdjacentElement('afterend', widget);
      } else {
        body.appendChild(widget);
      }
    }
  }

  // ---------- Display Mode Switcher (Auto / Mobile / Computer) ----------
  let modeToastEl = null;
  let modeToastTimer = null;

  function showModeToast(mode) {
    if (!modeToastEl) {
      modeToastEl = document.createElement('div');
      modeToastEl.id = 'sp-mode-toast';
      modeToastEl.setAttribute('role', 'status');
      modeToastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(modeToastEl);
    }
    const labels = {
      auto: 'Display set to Auto (responsive)',
      mobile: 'Optimized for Mobile view',
      computer: 'Optimized for Computer view',
    };
    modeToastEl.textContent = labels[mode] || labels.auto;
    modeToastEl.classList.add('is-show');
    if (modeToastTimer) clearTimeout(modeToastTimer);
    modeToastTimer = setTimeout(() => {
      modeToastEl.classList.remove('is-show');
    }, 2200);
  }

  function setViewMode(mode, notify) {
    const next = VALID_MODES.includes(mode) ? mode : 'auto';
    try {
      localStorage.setItem(VIEW_MODE_KEY, next);
    } catch {}
    applyViewModeAttr(next);
    document.querySelectorAll('.sp-view-switcher .sp-view-btn').forEach((btn) => {
      const active = btn.dataset.spMode === next;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    updateScrollBar();
    if (notify) showModeToast(next);
  }

  function buildViewSwitcher(isFloating) {
    const wrap = document.createElement('div');
    wrap.className = `sp-view-switcher${isFloating ? ' sp-view-switcher--floating' : ''}`;
    wrap.dataset.spViewSwitcher = isFloating ? 'floating' : 'header';
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', 'Display optimization');

    const options = [
      {
        mode: 'auto',
        label: 'Auto',
        title: 'Auto (adapt to screen size)',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 3v9l6-3"/></svg>',
      },
      {
        mode: 'mobile',
        label: 'Mobile',
        title: 'Optimize for Mobile',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/></svg>',
      },
      {
        mode: 'computer',
        label: 'Computer',
        title: 'Optimize for Computer',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
      },
    ];

    const current = readViewMode();
    for (const opt of options) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `sp-view-btn${opt.mode === current ? ' is-active' : ''}`;
      btn.dataset.spMode = opt.mode;
      btn.title = opt.title;
      btn.setAttribute('aria-label', opt.title);
      btn.setAttribute('aria-pressed', opt.mode === current ? 'true' : 'false');
      btn.innerHTML = `${opt.icon}<span class="sp-view-label">${opt.label}</span>`;
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        setViewMode(opt.mode, true);
      });
      wrap.appendChild(btn);
    }

    return wrap;
  }

  function ensureViewSwitcher() {
    const dashTourBtn = document.querySelector('#root header.h-16 button[title="Start interactive tutorial"]');
    const dashActions = dashTourBtn ? dashTourBtn.parentElement : null;
    const landingActions = !dashActions
      ? document.querySelector('#root header.sticky.top-0.z-40 .max-w-7xl > div:last-child')
      : null;
    const target = dashActions || landingActions;

    const existingFloating = document.querySelector('.sp-view-switcher--floating');
    if (target) {
      if (existingFloating) existingFloating.remove();
      if (!target.querySelector('[data-sp-view-switcher="header"]')) {
        const switcher = buildViewSwitcher(false);
        target.insertBefore(switcher, target.firstChild);
      } else {
        const current = readViewMode();
        target.querySelectorAll('.sp-view-btn').forEach((btn) => {
          const active = btn.dataset.spMode === current;
          btn.classList.toggle('is-active', active);
          btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
      }
    } else if (!existingFloating) {
      document.body.appendChild(buildViewSwitcher(true));
    }
  }

  // ---------- StayPilot AI Copilot (Paid Plans, Deeper on Enterprise) ----------
  const DEFAULT_AI_TOOLS = [
    { id: 'guest_message', name: 'Guest Message Writer', minPlan: 'professional', creditCost: 1, description: 'Draft check-in instructions, review replies, upsells, and guest recovery messages.', placeholder: 'e.g. Write a warm reply to a 4-star review praising breakfast but noting slow Wi-Fi on floor 3.' },
    { id: 'pricing_tip', name: 'Smart Rate Quick-Tip', minPlan: 'professional', creditCost: 1, description: 'Get fast nightly rate recommendations based on occupancy, season, and demand.', placeholder: 'e.g. Weekend coming up at 72% occupancy with a local concert nearby, current ADR $95.' },
    { id: 'ops_digest', name: 'Daily Ops Digest', minPlan: 'professional', creditCost: 1, description: 'Generate a prioritized shift checklist for front desk, housekeeping, and maintenance.', placeholder: 'e.g. 6 check-ins after 3pm, 2 early checkouts, Room 204 AC inspection pending.' },
    { id: 'revenue_forecast', name: 'Portfolio Revenue Forecast', minPlan: 'enterprise', creditCost: 2, description: 'Multi-property ADR, RevPAR, occupancy & scenario forecasting with strategic levers.', placeholder: 'e.g. Project next 90 days across our properties assuming +8% direct booking shift.' },
    { id: 'night_audit', name: 'Executive Night-Audit Brief', minPlan: 'enterprise', creditCost: 2, description: 'Deep operational & financial briefing with risk flags and investor-ready summary.', placeholder: 'e.g. Summarize portfolio readiness, cancellation risks, and draft an owner briefing.' },
    { id: 'sop_builder', name: 'Policy & SOP Builder', minPlan: 'enterprise', creditCost: 2, description: 'Build complete staff SOPs, SLA escalation matrices, and crisis-response playbooks.', placeholder: 'e.g. Create an SOP for overbooking recovery, VIP arrivals, and after-hours lockouts.' },
  ];

  let aiState = {
    status: null,
    selectedTool: 'guest_message',
    tone: 'professional',
    prompt: '',
    customInstructions: '',
    lastOutput: null,
    error: '',
    loading: false,
    loadingStatus: false,
    lastBadgePlan: null,
  };

  function getAuthToken() {
    try {
      return localStorage.getItem('staypilot_token') || '';
    } catch {
      return '';
    }
  }

  function getActivePropertyLabel() {
    const switcher = document.querySelector('#root header.h-16 button');
    if (!switcher) return '';
    const line = switcher.querySelector('.font-semibold, div');
    const txt = (line ? line.textContent : switcher.textContent || '').trim();
    return txt.length <= 80 ? txt : '';
  }

  function renderSafeFormattedText(container, rawText) {
    container.textContent = '';
    const lines = String(rawText || '').split(/\r?\n/);
    let currentList = null;

    const appendInline = (parent, lineText) => {
      const parts = lineText.split(/(\*\*[^*]+\*\*)/g);
      for (const part of parts) {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          const strong = document.createElement('strong');
          strong.textContent = part.slice(2, -2);
          parent.appendChild(strong);
        } else if (part) {
          parent.appendChild(document.createTextNode(part));
        }
      }
    };

    for (const raw of lines) {
      const line = raw.trim();
      if (!line) {
        currentList = null;
        continue;
      }
      if (/^#{1,4}\s+/.test(line)) {
        currentList = null;
        const h = document.createElement('h4');
        h.textContent = line.replace(/^#{1,4}\s+/, '').replace(/\*\*/g, '');
        container.appendChild(h);
        continue;
      }
      if (/^[-*•]\s+/.test(line) || /^\d+[.)]\s+/.test(line)) {
        if (!currentList) {
          currentList = document.createElement('ul');
          container.appendChild(currentList);
        }
        const li = document.createElement('li');
        appendInline(li, line.replace(/^([-*•]|\d+[.)])\s+/, ''));
        currentList.appendChild(li);
        continue;
      }
      currentList = null;
      const p = document.createElement('p');
      p.style.margin = '0';
      appendInline(p, line);
      container.appendChild(p);
    }
  }

  function updateAiTriggerBadge(planKey) {
    aiState.lastBadgePlan = planKey || null;
    const badge = document.querySelector('.sp-ai-trigger-badge');
    if (!badge) return;
    badge.className = 'sp-ai-trigger-badge';
    if (planKey === 'sovereign') {
      badge.classList.add('sp-ai-trigger-badge--sovereign');
      badge.textContent = 'SOV';
    } else if (planKey === 'scale') {
      badge.classList.add('sp-ai-trigger-badge--scale');
      badge.textContent = 'SCALE';
    } else if (planKey === 'enterprise') {
      badge.classList.add('sp-ai-trigger-badge--ent');
      badge.textContent = 'ENT';
    } else if (planKey === 'professional') {
      badge.textContent = 'PRO';
    } else {
      badge.classList.add('sp-ai-trigger-badge--lock');
      badge.textContent = 'PAID';
    }
  }

  async function fetchAiStatus() {
    const token = getAuthToken();
    if (!token) {
      aiState.status = { authenticated: false, planKey: 'starter', planName: 'Starter', creditsLimit: 0, creditsUsed: 0, creditsRemaining: 0, tools: DEFAULT_AI_TOOLS };
      updateAiTriggerBadge(null);
      return aiState.status;
    }
    aiState.loadingStatus = true;
    try {
      const res = await fetch('/api/ai/status', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.authenticated) {
        aiState.status = data;
        updateAiTriggerBadge(data.planKey);
        if (['enterprise', 'scale', 'sovereign'].includes(data.planKey) && aiState.tone === 'professional') {
          aiState.tone = 'executive';
        }
        syncPremiumPlanCards(data.planKey);
      } else {
        aiState.status = {
          authenticated: false,
          planKey: 'starter',
          planName: 'Starter',
          creditsLimit: 0,
          creditsUsed: 0,
          creditsRemaining: 0,
          error: data.error || 'Please sign in to access AI Copilot.',
          tools: data.tools || DEFAULT_AI_TOOLS,
        };
        updateAiTriggerBadge('starter');
      }
    } catch {
      aiState.status = {
        authenticated: false,
        planKey: 'starter',
        planName: 'Starter',
        creditsLimit: 0,
        creditsUsed: 0,
        creditsRemaining: 0,
        error: 'Could not reach the AI service right now.',
        tools: DEFAULT_AI_TOOLS,
      };
    } finally {
      aiState.loadingStatus = false;
    }
    return aiState.status;
  }

  function downloadAiReport(toolName, text) {
    const slug = String(toolName || 'report').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const stamp = new Date().toISOString().slice(0, 10);
    const blob = new Blob([`# StayPilot AI Copilot — ${toolName}\nGenerated: ${stamp}\n\n${text}\n`], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `staypilot-${slug}-${stamp}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function renderAiDrawerBody(bodyEl, closeDrawer) {
    bodyEl.textContent = '';
    const status = aiState.status;
    const planKey = status?.planKey || 'starter';
    const isEnt = planKey === 'enterprise' || planKey === 'scale' || planKey === 'sovereign';
    const isPro = planKey === 'professional';
    const isPaid = isEnt || isPro;
    const tools = status?.tools || DEFAULT_AI_TOOLS;
    const activeTool = tools.find((t) => t.id === aiState.selectedTool) || tools[0];
    aiState.selectedTool = activeTool.id;
    const toolLockedForTier = !isPaid || (activeTool.minPlan === 'enterprise' && !isEnt);

    // 1. Plan & Credit Status Bar
    const statusBar = document.createElement('div');
    statusBar.className = 'sp-ai-status-bar';
    const row1 = document.createElement('div');
    row1.className = 'sp-ai-status-row';

    const pill = document.createElement('span');
    pill.className = `sp-ai-tier-pill sp-ai-tier-pill--${planKey}`;
    pill.textContent = planKey === 'sovereign'
      ? '♛ Global Sovereign · Boardroom AI'
      : planKey === 'scale'
        ? '▲ Chain Scale · Deep Priority'
        : isEnt
          ? '◆ Enterprise · Deep Reasoning'
          : isPro
            ? '★ Professional · Fast AI'
            : 'Starter · AI Locked';
    row1.appendChild(pill);

    const creditText = document.createElement('span');
    creditText.style.fontWeight = '700';
    creditText.textContent = aiState.loadingStatus
      ? 'Checking plan…'
      : isPaid
        ? `${Number(status.creditsRemaining || 0).toLocaleString()} / ${Number(status.creditsLimit || 0).toLocaleString()} credits left`
        : 'Paid plans only';
    row1.appendChild(creditText);
    statusBar.appendChild(row1);

    if (isPaid && status?.creditsLimit > 0) {
      const meter = document.createElement('div');
      meter.className = 'sp-ai-meter';
      const fill = document.createElement('div');
      fill.className = `sp-ai-meter-fill${isEnt ? ' sp-ai-meter-fill--ent' : ''}`;
      const pct = Math.min(100, Math.round(((status.creditsUsed || 0) / status.creditsLimit) * 100));
      fill.style.width = `${Math.max(2, pct)}%`;
      meter.appendChild(fill);
      statusBar.appendChild(meter);

      const meta = document.createElement('div');
      meta.style.cssText = 'font-size:11px;color:#64748b;';
      meta.textContent = isEnt
        ? `Connected to full portfolio context (${status.propertyCount || 0} properties) · Deep multi-property analysis enabled.`
        : `Connected to single-property context · Upgrade to Enterprise for deep reasoning, 10× credits & 3 exclusive tools.`;
      statusBar.appendChild(meta);
    }
    bodyEl.appendChild(statusBar);

    if (status && status.aiConfigured === false && isPaid) {
      const warn = document.createElement('div');
      warn.className = 'sp-ai-error';
      warn.textContent = 'AI service is waiting for GEMINI_API_KEY in Settings > Secrets.';
      bodyEl.appendChild(warn);
    }

    // 2. Tool Selector Grid
    const toolsLabel = document.createElement('div');
    toolsLabel.className = 'sp-ai-section-label';
    toolsLabel.textContent = 'Choose AI Capability';
    bodyEl.appendChild(toolsLabel);

    const grid = document.createElement('div');
    grid.className = 'sp-ai-tools';
    for (const tool of tools) {
      const locked = !isPaid || (tool.minPlan === 'enterprise' && !isEnt);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `sp-ai-tool-card${tool.id === activeTool.id ? ' is-selected' : ''}${locked ? ' is-locked' : ''}`;

      const head = document.createElement('div');
      head.className = 'sp-ai-tool-head';
      const title = document.createElement('span');
      title.textContent = tool.name;
      head.appendChild(title);

      const tag = document.createElement('span');
      tag.className = `sp-ai-mini-tag ${tool.minPlan === 'enterprise' ? 'sp-ai-mini-tag--ent' : 'sp-ai-mini-tag--pro'}`;
      tag.textContent = locked ? (tool.minPlan === 'enterprise' ? 'ENT 🔒' : 'PRO 🔒') : `${tool.creditCost} cr`;
      head.appendChild(tag);
      card.appendChild(head);

      const desc = document.createElement('div');
      desc.className = 'sp-ai-tool-desc';
      desc.textContent = tool.description;
      card.appendChild(desc);

      card.addEventListener('click', () => {
        aiState.selectedTool = tool.id;
        aiState.error = '';
        renderAiDrawerBody(bodyEl, closeDrawer);
      });
      grid.appendChild(card);
    }
    bodyEl.appendChild(grid);

    // 3. Upgrade Gate (Starter users OR Pro user viewing Enterprise tool)
    if (toolLockedForTier) {
      const box = document.createElement('div');
      box.className = 'sp-ai-upgrade-box';
      const ut = document.createElement('div');
      ut.className = 'sp-ai-upgrade-title';
      ut.textContent = !isPaid
        ? 'Unlock StayPilot AI Copilot on Paid Plans'
        : `Unlock ${activeTool.name} with Enterprise`;
      box.appendChild(ut);

      const ux = document.createElement('div');
      ux.className = 'sp-ai-upgrade-text';
      ux.textContent = !isPaid
        ? 'Upgrade to Professional ($19/mo) for 500 AI credits/mo across Guest Message Writer, Smart Rate Quick-Tip, and Daily Ops Digest — or Enterprise ($101/mo) for 5,000 credits/mo, deep reasoning, multi-property forecasting, night-audit briefs, and SOP builders.'
        : 'Enterprise unlocks deep-reasoning Gemini Helium analysis, full multi-property portfolio context, custom brand/policy instructions, downloadable reports, and 5,000 monthly credits (10× Professional).';
      box.appendChild(ux);

      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'sp-ai-submit sp-ai-submit--upgrade';
      upBtn.textContent = !isPaid ? 'View Paid Plans in Billing →' : 'Upgrade to Enterprise in Billing →';
      upBtn.addEventListener('click', () => {
        closeDrawer();
        window.location.hash = '#/billing';
      });
      box.appendChild(upBtn);
      bodyEl.appendChild(box);
      return;
    }

    // 4. Interactive Prompt Form (for unlocked tools)
    const form = document.createElement('form');
    form.style.cssText = 'display:flex;flex-direction:column;gap:12px;';

    const toneField = document.createElement('div');
    toneField.className = 'sp-ai-field';
    const toneLbl = document.createElement('label');
    toneLbl.className = 'sp-ai-label';
    toneLbl.textContent = 'Response Tone';
    toneField.appendChild(toneLbl);
    const toneSel = document.createElement('select');
    toneSel.className = 'sp-ai-select';
    const tones = [
      ['professional', 'Professional'],
      ['warm', 'Warm & Hospitality'],
      ['concise', 'Concise & Actionable'],
      ['executive', 'Executive & Analytical'],
      ['luxurious', 'Boutique / Luxury'],
    ];
    for (const [val, label] of tones) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = label;
      toneSel.appendChild(opt);
    }
    toneSel.value = aiState.tone;
    toneSel.addEventListener('change', () => {
      aiState.tone = toneSel.value;
    });
    toneField.appendChild(toneSel);
    form.appendChild(toneField);

    const reqField = document.createElement('div');
    reqField.className = 'sp-ai-field';
    const reqLbl = document.createElement('label');
    reqLbl.className = 'sp-ai-label';
    reqLbl.textContent = `${activeTool.name} — Scenario or Goal`;
    reqField.appendChild(reqLbl);
    const textarea = document.createElement('textarea');
    textarea.className = 'sp-ai-textarea';
    textarea.maxLength = 3000;
    textarea.placeholder = activeTool.placeholder || 'Describe what you need help with...';
    textarea.value = aiState.prompt;
    textarea.addEventListener('input', () => {
      aiState.prompt = textarea.value;
    });
    reqField.appendChild(textarea);
    form.appendChild(reqField);

    if (isEnt) {
      const customField = document.createElement('div');
      customField.className = 'sp-ai-field';
      const cLbl = document.createElement('label');
      cLbl.className = 'sp-ai-label';
      cLbl.textContent = 'Brand / Policy Instructions (Enterprise Exclusive · Optional)';
      customField.appendChild(cLbl);
      const cInput = document.createElement('input');
      cInput.type = 'text';
      cInput.className = 'sp-ai-input';
      cInput.maxLength = 1000;
      cInput.placeholder = 'e.g. Always prioritize direct-booking perks; maintain 15-min VIP escalation SLA.';
      cInput.value = aiState.customInstructions;
      cInput.addEventListener('input', () => {
        aiState.customInstructions = cInput.value;
      });
      customField.appendChild(cInput);
      form.appendChild(customField);
    }

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className = 'sp-ai-submit';
    submitBtn.disabled = aiState.loading;
    submitBtn.textContent = aiState.loading
      ? (isEnt ? 'Running deep analysis…' : 'Generating…')
      : `Run ${activeTool.name} (${activeTool.creditCost} credit${activeTool.creditCost > 1 ? 's' : ''})`;
    form.appendChild(submitBtn);

    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const prompt = aiState.prompt.trim();
      if (!prompt) {
        aiState.error = 'Please describe your scenario or request first.';
        renderAiDrawerBody(bodyEl, closeDrawer);
        return;
      }
      const token = getAuthToken();
      if (!token) {
        aiState.error = 'Please sign in to run AI Copilot.';
        renderAiDrawerBody(bodyEl, closeDrawer);
        return;
      }
      aiState.loading = true;
      aiState.error = '';
      renderAiDrawerBody(bodyEl, closeDrawer);

      try {
        const res = await fetch('/api/ai/copilot', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            tool: activeTool.id,
            prompt,
            tone: aiState.tone,
            propertyName: getActivePropertyLabel(),
            customInstructions: isEnt ? aiState.customInstructions : '',
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          aiState.error = data.error || `Request failed (${res.status}).`;
        } else {
          aiState.lastOutput = data;
          if (aiState.status) {
            aiState.status.creditsUsed = data.creditsUsed;
            aiState.status.creditsRemaining = data.creditsRemaining;
            aiState.status.creditsLimit = data.creditsLimit;
          }
        }
      } catch {
        aiState.error = 'Network error while contacting AI Copilot. Please try again.';
      } finally {
        aiState.loading = false;
        renderAiDrawerBody(bodyEl, closeDrawer);
      }
    });

    bodyEl.appendChild(form);

    if (aiState.error) {
      const errBox = document.createElement('div');
      errBox.className = 'sp-ai-error';
      errBox.textContent = aiState.error;
      bodyEl.appendChild(errBox);
    }

    if (aiState.lastOutput && aiState.lastOutput.output) {
      const out = aiState.lastOutput;
      const card = document.createElement('div');
      card.className = 'sp-ai-output';

      const head = document.createElement('div');
      head.className = 'sp-ai-output-head';
      const label = document.createElement('span');
      label.textContent = `${out.toolName} · ${out.planName}${out.reasoningDepth === 'high' ? ' Deep' : ' Fast'}`;
      head.appendChild(label);

      const actions = document.createElement('div');
      actions.className = 'sp-ai-output-actions';
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'sp-id-btn';
      copyBtn.textContent = 'Copy';
      copyBtn.addEventListener('click', () => {
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(out.output).catch(() => {});
        }
        copyBtn.textContent = 'Copied!';
        setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1500);
      });
      actions.appendChild(copyBtn);

      if (isEnt) {
        const dlBtn = document.createElement('button');
        dlBtn.type = 'button';
        dlBtn.className = 'sp-id-btn sp-id-btn--primary';
        dlBtn.textContent = 'Download .md';
        dlBtn.addEventListener('click', () => downloadAiReport(out.toolName, out.output));
        actions.appendChild(dlBtn);
      }
      head.appendChild(actions);
      card.appendChild(head);

      const content = document.createElement('div');
      content.className = 'sp-ai-output-body';
      renderSafeFormattedText(content, out.output);
      card.appendChild(content);
      bodyEl.appendChild(card);
    }
  }

  function openAiCopilot() {
    const existing = document.querySelector('.sp-ai-backdrop');
    if (existing) existing.remove();

    const backdrop = document.createElement('div');
    backdrop.className = 'sp-ai-backdrop';

    const panel = document.createElement('div');
    panel.className = 'sp-ai-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'StayPilot AI Copilot');

    const head = document.createElement('div');
    head.className = 'sp-ai-head';
    const headLeft = document.createElement('div');
    const headTitle = document.createElement('div');
    headTitle.className = 'sp-ai-head-title';
    headTitle.textContent = '✦ StayPilot AI Copilot';
    const headSub = document.createElement('div');
    headSub.className = 'sp-ai-head-sub';
    headSub.textContent = 'Free-tier Gemini Helium · Paid plans unlocked, deeper on Enterprise';
    headLeft.appendChild(headTitle);
    headLeft.appendChild(headSub);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sp-ai-close';
    closeBtn.setAttribute('aria-label', 'Close AI Copilot');
    closeBtn.textContent = '×';
    head.appendChild(headLeft);
    head.appendChild(closeBtn);

    const bodyEl = document.createElement('div');
    bodyEl.className = 'sp-ai-body';

    panel.appendChild(head);
    panel.appendChild(bodyEl);
    backdrop.appendChild(panel);
    document.body.appendChild(backdrop);

    const closeDrawer = () => backdrop.remove();
    closeBtn.addEventListener('click', closeDrawer);
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) closeDrawer();
    });

    aiState.error = '';
    renderAiDrawerBody(bodyEl, closeDrawer);
    fetchAiStatus().then(() => {
      if (document.body.contains(backdrop)) {
        renderAiDrawerBody(bodyEl, closeDrawer);
      }
    });
  }

  window.__spOpenAiCopilot = openAiCopilot;

  // ---------- Ultra-Premium Plans ($599 Chain Scale & $1,999 Global Sovereign) ----------
  const PREMIUM_PLANS_CLIENT = [
    {
      key: 'scale',
      name: 'Chain Scale',
      ribbon: '▲ Regional Chains · 5× AI',
      price: '$599',
      period: '/ month · $479/mo annual',
      meta: '25,000 AI credits/mo · Forecasting & Cohort Stats',
      desc: 'High-volume revenue & operations command center for hotel chains, resort groups & 25–100+ property operators.',
      features: [
        'Everything in Enterprise (unlimited properties, rooms & staff)',
        '25,000 monthly AI credits with Deep Reasoning priority',
        '30/60/90-day revenue scenarios (Conservative / Base / Upside)',
        'Booking lead-time cohorts & OTA commission savings calculator',
        'Multi-property performance ranking & efficiency scoring',
        'Automated OTA rate-parity monitoring & consolidated group P&L',
        'Bi-directional ERP / accounting sync & 10-minute priority SLA',
      ],
    },
    {
      key: 'sovereign',
      name: 'Global Sovereign',
      ribbon: '♛ Flagship · Boardroom Suite',
      price: '$1,999',
      period: '/ month · $1,599/mo annual',
      meta: '100,000 AI credits/mo · Anomaly & Health Index',
      desc: 'Institutional global hospitality suite with automated anomaly detection, boardroom reporting & dedicated war-room SLA.',
      features: [
        'Everything in Chain Scale (25× Enterprise AI headroom)',
        '100,000 monthly AI credits + custom prompt & policy governance',
        'Automated Risk & Anomaly Detection Engine (AR, costs, cancellations)',
        'Executive Portfolio Health Index (0–100 score) & concentration risk',
        'One-click Owner & Investor Boardroom report exports (.md & .csv)',
        'White-label native guest app & multi-entity treasury payouts',
        'SOC-2 audit log packs, data residency & 5-min 24/7 war-room SLA',
      ],
    },
  ];

  function showToastMessage(msg) {
    const toast = document.createElement('div');
    toast.setAttribute('role', 'status');
    toast.textContent = msg;
    toast.style.cssText =
      'position:fixed;bottom:24px;right:24px;z-index:10035;padding:11px 16px;border-radius:10px;background:#0b192c;color:#f8fafc;border:1px solid rgba(45,212,191,0.55);font-size:12.5px;font-weight:600;box-shadow:0 16px 36px -12px rgba(0,0,0,0.45);';
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3600);
  }

  function syncPremiumPlanCards(activePlanKey) {
    const banner = document.querySelector('.sp-active-tier-banner');
    if (banner) {
      if (activePlanKey === 'scale' || activePlanKey === 'sovereign') {
        banner.hidden = false;
        const plan = PREMIUM_PLANS_CLIENT.find((p) => p.key === activePlanKey);
        const text = banner.querySelector('[data-sp-banner-text]');
        if (text && plan) {
          text.textContent = `Active Plan: ${plan.name} (${plan.price}/mo) — ${plan.meta}.`;
        }
      } else {
        banner.hidden = true;
      }
    }
    document.querySelectorAll('.sp-premium-card').forEach((card) => {
      const key = card.dataset.spPlanKey;
      const btn = card.querySelector('.sp-premium-cta');
      if (!btn) return;
      const isActive = key === activePlanKey;
      btn.disabled = isActive;
      btn.textContent = isActive
        ? 'Active Plan ✓'
        : card.dataset.spIsBilling === '1'
          ? `Switch to ${card.dataset.spPlanName}`
          : `Choose ${card.dataset.spPlanName} →`;
    });
  }

  async function switchPlan(planKey, btn) {
    const token = getAuthToken();
    if (!token) {
      window.location.hash = '#/signup';
      return;
    }
    const prevText = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Switching plan…';
    try {
      const res = await fetch('/api/plans/switch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ planKey }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToastMessage(data.error || 'Could not switch plan.');
        btn.disabled = false;
        btn.textContent = prevText;
        return;
      }
      if (aiState.status) {
        aiState.status.planKey = data.planKey;
        aiState.status.planName = data.planName;
        aiState.status.creditsLimit = data.creditsLimit;
        aiState.status.creditsRemaining = Math.max(0, data.creditsLimit - (aiState.status.creditsUsed || 0));
      }
      updateAiTriggerBadge(data.planKey);
      syncPremiumPlanCards(data.planKey);
      showToastMessage(data.message || `Switched to ${data.planName}!`);
      fetchAiStatus();
    } catch {
      showToastMessage('Network error while switching plan.');
      btn.disabled = false;
      btn.textContent = prevText;
    }
  }

  function buildPremiumPlansSection(isBilling) {
    const section = document.createElement('div');
    section.className = `sp-premium-section${isBilling ? ' sp-premium-section--billing' : ''}`;
    section.dataset.spInjected = '1';
    section.dataset.spPremium = isBilling ? 'billing' : 'landing';

    if (isBilling) {
      const banner = document.createElement('div');
      banner.className = 'sp-active-tier-banner';
      banner.hidden = !(aiState.lastBadgePlan === 'scale' || aiState.lastBadgePlan === 'sovereign');
      const bt = document.createElement('strong');
      bt.dataset.spBannerText = '1';
      bt.textContent = '';
      banner.appendChild(bt);
      const bActions = document.createElement('div');
      bActions.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
      const sBtn = document.createElement('button');
      sBtn.type = 'button';
      sBtn.className = 'sp-id-btn sp-id-btn--primary';
      sBtn.textContent = 'Open Exec Stats';
      sBtn.addEventListener('click', openExecStats);
      const aBtn = document.createElement('button');
      aBtn.type = 'button';
      aBtn.className = 'sp-id-btn';
      aBtn.textContent = 'Open AI Copilot';
      aBtn.addEventListener('click', openAiCopilot);
      bActions.appendChild(sBtn);
      bActions.appendChild(aBtn);
      banner.appendChild(bActions);
      section.appendChild(banner);
    }

    const head = document.createElement('div');
    head.className = 'sp-premium-header';
    const hl = document.createElement('div');
    const ht = document.createElement('div');
    ht.className = 'sp-premium-title';
    ht.textContent = 'Scale & Institutional Plans (Up to $1,999/mo)';
    const hs = document.createElement('div');
    hs.className = 'sp-premium-sub';
    hs.textContent = 'Built for multi-city chains, luxury groups & portfolio owners needing forecasting, anomaly detection & massive AI headroom.';
    hl.appendChild(ht);
    hl.appendChild(hs);
    head.appendChild(hl);
    section.appendChild(head);

    const grid = document.createElement('div');
    grid.className = 'sp-premium-grid';

    for (const plan of PREMIUM_PLANS_CLIENT) {
      const card = document.createElement('div');
      card.className = `sp-premium-card sp-premium-card--${plan.key}`;
      card.dataset.spPlanKey = plan.key;
      card.dataset.spPlanName = plan.name;
      card.dataset.spIsBilling = isBilling ? '1' : '0';

      const ribbon = document.createElement('div');
      ribbon.className = `sp-premium-ribbon sp-premium-ribbon--${plan.key}`;
      ribbon.textContent = plan.ribbon;
      card.appendChild(ribbon);

      const top = document.createElement('div');
      const name = document.createElement('div');
      name.className = 'sp-premium-name';
      name.textContent = plan.name;
      top.appendChild(name);

      const desc = document.createElement('div');
      desc.className = 'sp-premium-desc';
      desc.textContent = plan.desc;
      top.appendChild(desc);

      const prow = document.createElement('div');
      prow.className = 'sp-premium-price-row';
      const price = document.createElement('span');
      price.className = 'sp-premium-price';
      price.textContent = plan.price;
      const per = document.createElement('span');
      per.className = 'sp-premium-period';
      per.textContent = plan.period;
      prow.appendChild(price);
      prow.appendChild(per);
      top.appendChild(prow);

      const meta = document.createElement('div');
      meta.className = 'sp-premium-meta';
      meta.textContent = plan.meta;
      top.appendChild(meta);

      const ul = document.createElement('ul');
      ul.className = 'sp-premium-list';
      for (const feat of plan.features) {
        const li = document.createElement('li');
        const ck = document.createElement('span');
        ck.className = 'sp-premium-check';
        ck.textContent = '✓';
        const tx = document.createElement('span');
        tx.textContent = feat;
        li.appendChild(ck);
        li.appendChild(tx);
        ul.appendChild(li);
      }
      top.appendChild(ul);
      card.appendChild(top);

      const cta = document.createElement('button');
      cta.type = 'button';
      cta.className = `sp-premium-cta sp-premium-cta--${plan.key}`;
      const isActive = aiState.lastBadgePlan === plan.key;
      cta.disabled = isActive;
      cta.textContent = isActive
        ? 'Active Plan ✓'
        : isBilling
          ? `Switch to ${plan.name}`
          : `Choose ${plan.name} →`;
      cta.addEventListener('click', () => {
        if (isBilling) {
          switchPlan(plan.key, cta);
        } else {
          window.location.hash = getAuthToken() ? '#/billing' : '#/signup';
        }
      });
      card.appendChild(cta);
      grid.appendChild(card);
    }

    section.appendChild(grid);
    if (aiState.lastBadgePlan) {
      setTimeout(() => syncPremiumPlanCards(aiState.lastBadgePlan), 0);
    }
    return section;
  }

  // ---------- Advanced Statistics & Executive Analytics Suite ----------
  function fmtMoney(currency, val) {
    const num = Number(val) || 0;
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency || 'USD',
        maximumFractionDigits: num >= 1000 ? 0 : 2,
      }).format(num);
    } catch {
      return `${currency || 'USD'} ${num.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
    }
  }

  function addKpi(grid, label, value, sub, gold) {
    const c = document.createElement('div');
    c.className = `sp-kpi-card${gold ? ' sp-kpi-card--gold' : ''}`;
    const l = document.createElement('div');
    l.className = 'sp-kpi-label';
    l.textContent = label;
    const v = document.createElement('div');
    v.className = 'sp-kpi-value';
    v.textContent = value;
    c.appendChild(l);
    c.appendChild(v);
    if (sub) {
      const s = document.createElement('div');
      s.className = 'sp-kpi-sub';
      s.textContent = sub;
      c.appendChild(s);
    }
    grid.appendChild(c);
  }

  function addBarList(container, items, fillClass, labelFn, valueFn) {
    if (!items || !items.length) {
      const empty = document.createElement('div');
      empty.style.cssText = 'font-size:11.5px;color:#64748b;';
      empty.textContent = 'No records yet — add bookings or expenses to populate live stats.';
      container.appendChild(empty);
      return;
    }
    for (const item of items) {
      const row = document.createElement('div');
      row.className = 'sp-bar-row';
      const meta = document.createElement('div');
      meta.className = 'sp-bar-meta';
      const left = document.createElement('span');
      left.style.fontWeight = '600';
      left.textContent = labelFn(item);
      const right = document.createElement('span');
      right.textContent = valueFn(item);
      meta.appendChild(left);
      meta.appendChild(right);
      const track = document.createElement('div');
      track.className = 'sp-bar-track';
      const fill = document.createElement('div');
      fill.className = `sp-bar-fill${fillClass ? ` ${fillClass}` : ''}`;
      fill.style.width = `${Math.max(2, Math.min(100, Number(item.sharePct || 0)))}%`;
      track.appendChild(fill);
      row.appendChild(meta);
      row.appendChild(track);
      container.appendChild(row);
    }
  }

  function makeLockedTeaser(text, targetPlanLabel, closeDrawer) {
    const box = document.createElement('div');
    box.className = 'sp-locked-preview';
    const msg = document.createElement('span');
    msg.textContent = text;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sp-id-btn sp-id-btn--primary';
    btn.textContent = `Unlock on ${targetPlanLabel} →`;
    btn.addEventListener('click', () => {
      closeDrawer();
      window.location.hash = '#/billing';
    });
    box.appendChild(msg);
    box.appendChild(btn);
    return box;
  }

  function exportStatsCsv(data) {
    const rows = [
      ['Metric', 'Value'],
      ['Organization', data.orgName || ''],
      ['Plan Tier', data.planName || ''],
      ['Scope', data.scopeLabel || ''],
      ['Currency', data.currency || 'USD'],
      ['Gross Revenue', data.core?.grossRevenue ?? 0],
      ['Collected Revenue', data.core?.collectedRevenue ?? 0],
      ['Balance Due', data.core?.balanceDue ?? 0],
      ['Expenses', data.core?.totalExpenses ?? 0],
      ['Net Profit', data.core?.netProfit ?? 0],
      ['Net Margin %', data.core?.netMargin ?? 0],
      ['ADR', data.core?.adr ?? 0],
      ['RevPAR', data.core?.revpar ?? 0],
      ['Occupancy %', data.core?.occupancyRate ?? 0],
    ];
    if (data.enterprise) {
      rows.push(
        ['GOPPAR', data.enterprise.goppar],
        ['Cancellation Rate %', data.enterprise.cancellationRate],
        ['Avg Length of Stay', data.enterprise.alos],
        ['Repeat Guest Rate %', data.enterprise.repeatGuestRate],
        ['Task Completion %', data.enterprise.taskCompletionRate]
      );
    }
    if (data.sovereign) {
      rows.push(
        ['Executive Health Index', `${data.sovereign.healthIndex}/100`],
        ['Channel Concentration Risk', data.sovereign.concentrationRisk]
      );
    }
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `staypilot-executive-stats-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportBoardroomMd(data) {
    const lines = [
      `# StayPilot Executive Boardroom Report — ${data.orgName || ''}`,
      `Date: ${new Date().toISOString().slice(0, 10)}`,
      `Plan Tier: ${data.planName}`,
      `Scope: ${data.scopeLabel}`,
      '',
      '## Executive Summary',
      data.sovereign?.boardroomNarrative || '',
      '',
      '## Core Financial KPIs',
      `- Gross Revenue: ${fmtMoney(data.currency, data.core?.grossRevenue)}`,
      `- Net Profit: ${fmtMoney(data.currency, data.core?.netProfit)} (${data.core?.netMargin}% margin)`,
      `- Occupancy Rate: ${data.core?.occupancyRate}% | ADR: ${fmtMoney(data.currency, data.core?.adr)} | RevPAR: ${fmtMoney(data.currency, data.core?.revpar)}`,
      `- GOPPAR: ${fmtMoney(data.currency, data.enterprise?.goppar)} | Cancellation Rate: ${data.enterprise?.cancellationRate}%`,
      '',
      '## Risk & Anomaly Flags',
      ...(data.sovereign?.anomalies || []).map((a) => `- [${a.severity.toUpperCase()}] ${a.title}: ${a.detail}`),
    ];
    downloadAiReport('boardroom-report', lines.join('\n'));
  }

  function renderExecStatsBody(bodyEl, payload, errorMsg, closeDrawer) {
    bodyEl.textContent = '';

    if (errorMsg) {
      const box = document.createElement('div');
      box.className = 'sp-ai-upgrade-box';
      const t = document.createElement('div');
      t.className = 'sp-ai-upgrade-title';
      t.textContent = 'Unlock Advanced Statistics & Executive Analytics';
      const p = document.createElement('div');
      p.className = 'sp-ai-upgrade-text';
      p.textContent = `${errorMsg} Upgrade progressively across Professional (ADR/RevPAR/Mix), Enterprise (Portfolio Benchmarking & GOPPAR), Chain Scale (30/60/90d Forecasting & Cohorts), and Global Sovereign (Health Index & Anomaly Detection).`;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sp-ai-submit sp-ai-submit--upgrade';
      b.textContent = 'View Plans in Billing →';
      b.addEventListener('click', () => {
        closeDrawer();
        window.location.hash = '#/billing';
      });
      box.appendChild(t);
      box.appendChild(p);
      box.appendChild(b);
      bodyEl.appendChild(box);
      return;
    }

    if (!payload) {
      const ld = document.createElement('div');
      ld.style.cssText = 'font-size:13px;color:#64748b;padding:24px 0;text-align:center;';
      ld.textContent = 'Calculating live statistics from your properties…';
      bodyEl.appendChild(ld);
      return;
    }

    const tier = payload.statsTier || 0;
    const cur = payload.currency || 'USD';

    // Header status bar
    const topBar = document.createElement('div');
    topBar.className = 'sp-ai-status-bar';
    const r = document.createElement('div');
    r.className = 'sp-ai-status-row';
    const pill = document.createElement('span');
    pill.className = `sp-ai-tier-pill sp-ai-tier-pill--${payload.planKey}`;
    pill.textContent = `${payload.planName} · Tier ${tier}/4 Analytics`;
    const scope = document.createElement('span');
    scope.style.cssText = 'font-size:11.5px;font-weight:600;color:#64748b;';
    scope.textContent = payload.scopeLabel || '';
    r.appendChild(pill);
    r.appendChild(scope);

    if (tier >= 2) {
      const acts = document.createElement('div');
      acts.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
      const csvBtn = document.createElement('button');
      csvBtn.type = 'button';
      csvBtn.className = 'sp-id-btn';
      csvBtn.textContent = 'Export CSV';
      csvBtn.addEventListener('click', () => exportStatsCsv(payload));
      acts.appendChild(csvBtn);
      if (tier >= 4) {
        const mdBtn = document.createElement('button');
        mdBtn.type = 'button';
        mdBtn.className = 'sp-id-btn sp-id-btn--primary';
        mdBtn.textContent = 'Boardroom .md';
        mdBtn.addEventListener('click', () => exportBoardroomMd(payload));
        acts.appendChild(mdBtn);
      }
      r.appendChild(acts);
    }
    topBar.appendChild(r);
    bodyEl.appendChild(topBar);

    // Tier 4 Banner: Executive Health Index (Global Sovereign)
    if (payload.sovereign) {
      const g = document.createElement('div');
      g.className = 'sp-health-gauge';
      const ring = document.createElement('div');
      ring.className = 'sp-health-ring';
      ring.textContent = String(payload.sovereign.healthIndex);
      const info = document.createElement('div');
      const gt = document.createElement('div');
      gt.style.cssText = 'font-size:14px;font-weight:800;color:#fde047;';
      gt.textContent = `Executive Portfolio Health Index · ${payload.sovereign.healthBand}`;
      const gs = document.createElement('div');
      gs.style.cssText = 'font-size:12px;color:#cbd5e1;margin-top:3px;line-height:1.4;';
      gs.textContent = payload.sovereign.boardroomNarrative;
      info.appendChild(gt);
      info.appendChild(gs);
      g.appendChild(ring);
      g.appendChild(info);
      bodyEl.appendChild(g);
    }

    // TIER 1: Core Financial & Yield KPIs (Professional+)
    const core = payload.core;
    const sec1 = document.createElement('div');
    sec1.className = 'sp-stat-section';
    const sh1 = document.createElement('div');
    sh1.className = 'sp-stat-section-title';
    sh1.textContent = 'Tier 1 · Core Revenue, Yield & Cash Flow (Professional+)';
    sec1.appendChild(sh1);

    const kpi1 = document.createElement('div');
    kpi1.className = 'sp-kpi-grid';
    addKpi(kpi1, 'Gross Revenue', fmtMoney(cur, core.grossRevenue), `${core.activeBookings} active bookings`);
    addKpi(kpi1, 'Net Profit', fmtMoney(cur, core.netProfit), `${core.netMargin}% net margin`);
    addKpi(kpi1, 'Collection Rate', `${core.collectionRate}%`, `${fmtMoney(cur, core.balanceDue)} balance due`);
    addKpi(kpi1, 'ADR', fmtMoney(cur, core.adr), 'Avg daily rate');
    addKpi(kpi1, 'RevPAR', fmtMoney(cur, core.revpar), 'Revenue per avail room');
    addKpi(kpi1, 'Occupancy (30d)', `${core.occupancyRate}%`, `${core.totalRoomNights} nights / ${core.totalRooms} rooms`);
    sec1.appendChild(kpi1);

    const chTitle = document.createElement('div');
    chTitle.className = 'sp-ai-section-label';
    chTitle.textContent = 'Booking Channel Mix';
    sec1.appendChild(chTitle);
    addBarList(sec1, core.channelMix, '', (c) => `${c.channel.toUpperCase()} (${c.bookings})`, (c) => `${fmtMoney(cur, c.revenue)} · ${c.sharePct}%`);

    const exTitle = document.createElement('div');
    exTitle.className = 'sp-ai-section-label';
    exTitle.textContent = 'Operating Expense Breakdown';
    sec1.appendChild(exTitle);
    addBarList(sec1, core.expenseBreakdown, 'sp-bar-fill--indigo', (e) => e.category, (e) => `${fmtMoney(cur, e.amount)} · ${e.sharePct}%`);
    bodyEl.appendChild(sec1);

    // TIER 2: Enterprise Portfolio, Loyalty & Operations
    if (payload.enterprise) {
      const ent = payload.enterprise;
      const sec2 = document.createElement('div');
      sec2.className = 'sp-stat-section';
      const sh2 = document.createElement('div');
      sh2.className = 'sp-stat-section-title';
      sh2.textContent = 'Tier 2 · Portfolio Benchmarking, Loyalty & Ops SLAs (Enterprise+)';
      sec2.appendChild(sh2);

      const kpi2 = document.createElement('div');
      kpi2.className = 'sp-kpi-grid';
      addKpi(kpi2, 'GOPPAR', fmtMoney(cur, ent.goppar), 'Profit per avail room');
      addKpi(kpi2, 'Cancellation Rate', `${ent.cancellationRate}%`, 'Incl. no-shows');
      addKpi(kpi2, 'Avg Length of Stay', `${ent.alos} nts`, 'Per active booking');
      addKpi(kpi2, 'Repeat Guest Rate', `${ent.repeatGuestRate}%`, `${ent.repeatGuests} repeat / ${ent.totalGuests} total`);
      addKpi(kpi2, 'Task Completion', `${ent.taskCompletionRate}%`, `${ent.tasksCompleted}/${ent.tasksTotal} done`);
      addKpi(kpi2, 'Open Maintenance', String(ent.openMaintenance), `${ent.urgentMaintenance} high/critical`);
      sec2.appendChild(kpi2);

      if (ent.propertyBenchmark?.length) {
        const wrap = document.createElement('div');
        wrap.className = 'sp-stat-table-wrap';
        const tbl = document.createElement('table');
        tbl.className = 'sp-stat-table';
        const thead = document.createElement('thead');
        const trH = document.createElement('tr');
        for (const h of ['Property', 'Rooms', 'Occ %', 'ADR', 'RevPAR', 'Revenue', 'Cancel %']) {
          const th = document.createElement('th');
          th.textContent = h;
          trH.appendChild(th);
        }
        thead.appendChild(trH);
        tbl.appendChild(thead);
        const tbody = document.createElement('tbody');
        for (const p of ent.propertyBenchmark) {
          const tr = document.createElement('tr');
          for (const val of [p.name, String(p.rooms), `${p.occupancyRate}%`, fmtMoney(cur, p.adr), fmtMoney(cur, p.revpar), fmtMoney(cur, p.revenue), `${p.cancellationRate}%`]) {
            const td = document.createElement('td');
            td.textContent = val;
            tr.appendChild(td);
          }
          tbody.appendChild(tr);
        }
        tbl.appendChild(tbody);
        wrap.appendChild(tbl);
        sec2.appendChild(wrap);
      }
      bodyEl.appendChild(sec2);
    } else {
      bodyEl.appendChild(makeLockedTeaser('🔒 GOPPAR, Cancellation & Repeat Guest Rates, Ops SLAs, CSV Export & Multi-Property Benchmarking.', 'Enterprise ($101/mo)', closeDrawer));
    }

    // TIER 3: Chain Scale Forecasting, Lead-Time Cohorts & Commission Savings
    if (payload.scale) {
      const sc = payload.scale;
      const sec3 = document.createElement('div');
      sec3.className = 'sp-stat-section';
      const sh3 = document.createElement('div');
      sh3.className = 'sp-stat-section-title';
      sh3.textContent = 'Tier 3 · 30/60/90-Day Forecast, Cohorts & Commission Savings (Chain Scale+)';
      sec3.appendChild(sh3);

      const kpi3 = document.createElement('div');
      kpi3.className = 'sp-kpi-grid';
      addKpi(kpi3, 'Direct Revenue', fmtMoney(cur, sc.directRevenue), '0% commission');
      addKpi(kpi3, 'Est. OTA Commission', fmtMoney(cur, sc.estimatedOtaCommissionPaid), 'At 15% benchmark');
      addKpi(kpi3, '20% Shift Upside', fmtMoney(cur, sc.potentialSavingsAt20PctShift), 'Annualized savings lever', true);
      sec3.appendChild(kpi3);

      const fWrap = document.createElement('div');
      fWrap.className = 'sp-stat-table-wrap';
      const fTbl = document.createElement('table');
      fTbl.className = 'sp-stat-table';
      const fHead = document.createElement('thead');
      const fHr = document.createElement('tr');
      for (const h of ['Horizon', 'Conservative (-10%)', 'Base Run-Rate', 'Upside (+18%)', 'Est. Net (Base)']) {
        const th = document.createElement('th');
        th.textContent = h;
        fHr.appendChild(th);
      }
      fHead.appendChild(fHr);
      fTbl.appendChild(fHead);
      const fBody = document.createElement('tbody');
      for (const f of sc.forecasts) {
        const tr = document.createElement('tr');
        for (const v of [`${f.horizonDays} Days`, fmtMoney(cur, f.conservative), fmtMoney(cur, f.base), fmtMoney(cur, f.upside), fmtMoney(cur, f.expectedNetBase)]) {
          const td = document.createElement('td');
          td.textContent = v;
          tr.appendChild(td);
        }
        fBody.appendChild(tr);
      }
      fTbl.appendChild(fBody);
      fWrap.appendChild(fTbl);
      sec3.appendChild(fWrap);

      const lb = sc.leadTimeBuckets || {};
      const lbTotal = Math.max(1, (lb.sameDay || 0) + (lb.days1to7 || 0) + (lb.days8to30 || 0) + (lb.days31Plus || 0));
      const lbItems = [
        { label: 'Same-day', count: lb.sameDay || 0, sharePct: Math.round(((lb.sameDay || 0) / lbTotal) * 100) },
        { label: '1–7 days', count: lb.days1to7 || 0, sharePct: Math.round(((lb.days1to7 || 0) / lbTotal) * 100) },
        { label: '8–30 days', count: lb.days8to30 || 0, sharePct: Math.round(((lb.days8to30 || 0) / lbTotal) * 100) },
        { label: '31+ days', count: lb.days31Plus || 0, sharePct: Math.round(((lb.days31Plus || 0) / lbTotal) * 100) },
      ];
      const lbTitle = document.createElement('div');
      lbTitle.className = 'sp-ai-section-label';
      lbTitle.textContent = 'Booking Lead-Time Cohort';
      sec3.appendChild(lbTitle);
      addBarList(sec3, lbItems, 'sp-bar-fill--gold', (x) => x.label, (x) => `${x.count} bookings (${x.sharePct}%)`);

      if (Array.isArray(sc.propertyRanking) && sc.propertyRanking.length > 0) {
        const rTitle = document.createElement('div');
        rTitle.className = 'sp-ai-section-label';
        rTitle.textContent = 'Multi-Property Efficiency Ranking';
        sec3.appendChild(rTitle);

        const rWrap = document.createElement('div');
        rWrap.className = 'sp-stat-table-wrap';
        const rTbl = document.createElement('table');
        rTbl.className = 'sp-stat-table';
        const rHead = document.createElement('thead');
        const rHr = document.createElement('tr');
        for (const h of ['Rank', 'Property', 'Score', 'Occupancy', 'Net Profit', 'Cancel %']) {
          const th = document.createElement('th');
          th.textContent = h;
          rHr.appendChild(th);
        }
        rHead.appendChild(rHr);
        rTbl.appendChild(rHead);
        const rBody = document.createElement('tbody');
        sc.propertyRanking.forEach((p, idx) => {
          const tr = document.createElement('tr');
          for (const v of [
            `#${idx + 1}`,
            p.name,
            `${p.efficiencyScore}/100`,
            `${p.occupancyRate}%`,
            fmtMoney(cur, p.netProfit),
            `${p.cancellationRate}%`,
          ]) {
            const td = document.createElement('td');
            td.textContent = v;
            tr.appendChild(td);
          }
          rBody.appendChild(tr);
        });
        rTbl.appendChild(rBody);
        rWrap.appendChild(rTbl);
        sec3.appendChild(rWrap);
      }

      bodyEl.appendChild(sec3);
    } else {
      bodyEl.appendChild(makeLockedTeaser('🔒 30/60/90-Day Revenue Forecasts, Lead-Time Cohorts, OTA Commission Savings & Efficiency Ranking.', 'Chain Scale ($599/mo)', closeDrawer));
    }

    // TIER 4: Global Sovereign Anomaly Detection & Concentration Risk
    if (payload.sovereign) {
      const sv = payload.sovereign;
      const sec4 = document.createElement('div');
      sec4.className = 'sp-stat-section';
      const sh4 = document.createElement('div');
      sh4.className = 'sp-stat-section-title';
      sh4.textContent = `Tier 4 · Risk & Anomaly Detection Engine (Concentration: ${sv.concentrationRisk} · ${sv.channelConcentrationIndex})`;
      sec4.appendChild(sh4);
      for (const a of sv.anomalies || []) {
        const card = document.createElement('div');
        card.className = `sp-anomaly-card sp-anomaly-card--${a.severity}`;
        const st = document.createElement('strong');
        st.textContent = `[${a.severity.toUpperCase()}] ${a.title}: `;
        card.appendChild(st);
        card.appendChild(document.createTextNode(a.detail));
        sec4.appendChild(card);
      }
      bodyEl.appendChild(sec4);
    } else {
      bodyEl.appendChild(makeLockedTeaser('🔒 Executive Health Index (0–100), Channel Concentration Risk, Automated Anomaly Detection & Boardroom .md Exports.', 'Global Sovereign ($1,999/mo)', closeDrawer));
    }
  }

  function openExecStats() {
    const existing = document.querySelector('.sp-ai-backdrop');
    if (existing) existing.remove();

    const backdrop = document.createElement('div');
    backdrop.className = 'sp-ai-backdrop sp-stats-backdrop';

    const panel = document.createElement('div');
    panel.className = 'sp-ai-panel sp-stats-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'StayPilot Executive Statistics');

    const head = document.createElement('div');
    head.className = 'sp-ai-head';
    const hl = document.createElement('div');
    const ht = document.createElement('div');
    ht.className = 'sp-ai-head-title';
    ht.textContent = '📊 Executive Statistics Suite';
    const hs = document.createElement('div');
    hs.className = 'sp-ai-head-sub';
    hs.textContent = 'Live Supabase analytics scaling from Professional to Global Sovereign';
    hl.appendChild(ht);
    hl.appendChild(hs);
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'sp-ai-close';
    closeBtn.setAttribute('aria-label', 'Close Executive Statistics');
    closeBtn.textContent = '×';
    head.appendChild(hl);
    head.appendChild(closeBtn);

    const bodyEl = document.createElement('div');
    bodyEl.className = 'sp-ai-body';

    panel.appendChild(head);
    panel.appendChild(bodyEl);
    backdrop.appendChild(panel);
    document.body.appendChild(backdrop);

    const closeDrawer = () => backdrop.remove();
    closeBtn.addEventListener('click', closeDrawer);
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) closeDrawer();
    });

    const token = getAuthToken();
    if (!token) {
      renderExecStatsBody(bodyEl, null, 'Please sign in to access Executive Statistics.', closeDrawer);
      return;
    }

    renderExecStatsBody(bodyEl, null, '', closeDrawer);
    fetch('/api/analytics/executive', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!document.body.contains(backdrop)) return;
        if (!res.ok) {
          renderExecStatsBody(bodyEl, null, data.error || 'Upgrade required to unlock Executive Statistics.', closeDrawer);
        } else {
          renderExecStatsBody(bodyEl, data, '', closeDrawer);
          if (data.planKey) {
            updateAiTriggerBadge(data.planKey);
            syncPremiumPlanCards(data.planKey);
          }
        }
      })
      .catch(() => {
        if (document.body.contains(backdrop)) {
          renderExecStatsBody(bodyEl, null, 'Could not load Executive Statistics right now.', closeDrawer);
        }
      });
  }

  window.__spOpenExecStats = openExecStats;

  function ensureAiTrigger() {
    const dashTourBtn = document.querySelector('#root header.h-16 button[title="Start interactive tutorial"]');
    if (!dashTourBtn || !dashTourBtn.parentElement) return;
    const actions = dashTourBtn.parentElement;

    if (!actions.querySelector('.sp-stats-trigger')) {
      const sBtn = document.createElement('button');
      sBtn.type = 'button';
      sBtn.className = 'sp-stats-trigger';
      sBtn.title = 'Open Executive Statistics Suite (Paid Plans)';
      sBtn.setAttribute('aria-label', 'Open Executive Statistics Suite');
      sBtn.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M7 14l4-4 4 3 5-6"/></svg>' +
        '<span class="sp-stats-trigger-label">Exec Stats</span>';
      sBtn.addEventListener('click', openExecStats);
      actions.insertBefore(sBtn, dashTourBtn);
    }

    if (actions.querySelector('.sp-ai-trigger')) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sp-ai-trigger';
    btn.title = 'Open StayPilot AI Copilot (Paid Plans)';
    btn.setAttribute('aria-label', 'Open StayPilot AI Copilot');
    btn.innerHTML =
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z"/></svg>' +
      '<span class="sp-ai-trigger-label">AI Copilot</span>' +
      '<span class="sp-ai-trigger-badge sp-ai-trigger-badge--lock">PAID</span>';
    btn.addEventListener('click', openAiCopilot);
    actions.insertBefore(btn, dashTourBtn);

    if (aiState.lastBadgePlan) {
      updateAiTriggerBadge(aiState.lastBadgePlan);
    } else if (getAuthToken()) {
      fetchAiStatus();
    }
  }

  // ---------- Orchestrator ----------
  let scanTimer = null;
  function runScan() {
    const root = document.getElementById('root');
    if (!root) return;
    ensureBars();
    ensureViewSwitcher();
    ensureAiTrigger();
    updateScrollBar();
    enhanceHero();
    enhancePricingGrids();
    enhanceGeneralCards();
    enhanceGuestModals();
    enhanceButtons(root);
  }

  function scheduleScan() {
    if (scanTimer) clearTimeout(scanTimer);
    scanTimer = setTimeout(runScan, 60);
  }

  function init() {
    ensureBars();
    bindModalDismiss();
    runScan();
    showPendingToast();
    window.addEventListener(
      'scroll',
      () => {
        updateScrollBar();
        updateHeroParallax();
      },
      { passive: true }
    );
    window.addEventListener('hashchange', () => {
      cleanupInjected();
      setTimeout(() => {
        applyRouteEntrance();
        runScan();
      }, 90);
    });

    const root = document.getElementById('root');
    if (root && typeof MutationObserver !== 'undefined') {
      const mo = new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.addedNodes && m.addedNodes.length > 0) {
            scheduleScan();
            return;
          }
        }
      });
      mo.observe(root, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
