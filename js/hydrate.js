(function (g) {
    'use strict';

    function loadLineaScript(num, cb) {
        g.LINEA_TEMPLATES = g.LINEA_TEMPLATES || {};
        if (g.LINEA_TEMPLATES[num]) { cb(); return; }
        const s = document.createElement('script');
        s.src = `content/linea-${num}.js`;
        s.onload = () => cb();
        s.onerror = () => {
            const host = document.getElementById('linesContainer');
            if (host) host.innerHTML = `<div class="tema"><p>No se pudo cargar la Línea ${num}.</p></div>`;
        };
        document.head.appendChild(s);
    }

    function buildSectionTabs(tema, introNode, guideNode) {
        const h3 = tema.querySelector('h3');
        if (!h3) return;
        const exampleNodes = [];
        let cur = h3.nextSibling;
        while (cur) {
            const nxt = cur.nextSibling;
            exampleNodes.push(cur);
            cur = nxt;
        }
        const teoriaNodes = [];
        const caseNodes = [];
        exampleNodes.forEach(n => {
            if (n.nodeType === 1 && n.classList.contains('teoria')) teoriaNodes.push(n);
            else caseNodes.push(n);
        });

        const wrap = document.createElement('div');
        wrap.className = 'sec-tabs';

        const bar = document.createElement('div');
        bar.className = 'sec-tab-bar';
        bar.innerHTML =
            `<button type="button" class="sec-tab-btn active" data-sec-tab="ejemplo">💡 Ejemplo del caso</button>` +
            `<button type="button" class="sec-tab-btn" data-sec-tab="teoria">📖 Teoría y fundamento</button>` +
            `<button type="button" class="sec-tab-btn" data-sec-tab="guia">🧭 Guía y plantilla</button>`;

        const pEj = document.createElement('div');
        pEj.className = 'sec-tab-panel active';
        pEj.dataset.secPanel = 'ejemplo';
        caseNodes.forEach(n => pEj.appendChild(n));

        const pTeo = document.createElement('div');
        pTeo.className = 'sec-tab-panel';
        pTeo.dataset.secPanel = 'teoria';
        if (introNode) pTeo.appendChild(introNode);
        teoriaNodes.forEach(n => pTeo.appendChild(n));

        const pGuia = document.createElement('div');
        pGuia.className = 'sec-tab-panel';
        pGuia.dataset.secPanel = 'guia';
        if (guideNode) {
            guideNode.classList.add('open');
            pGuia.appendChild(guideNode);
        }

        wrap.append(bar, pEj, pTeo, pGuia);
        h3.after(wrap);
    }

    function buildQuickPhaseBar(container, ln) {
        const header = container.querySelector('.linea-header');
        if (!header) return;
        const bar = document.createElement('nav');
        bar.className = 'quick-phase-bar';
        bar.setAttribute('aria-label', 'Navegación rápida de fases');
        bar.innerHTML = g.GuiaData.FASES.map((name, i) =>
            `<button type="button" class="qp-pill" id="qpPill_L${ln}_F${i + 1}" data-jump-linea="${ln}" data-jump-fase="${i + 1}">` +
            `<span>F${i + 1}</span><span>${name}</span><span id="qpPct_L${ln}_F${i + 1}">0%</span></button>`
        ).join('');
        header.after(bar);
    }

    function hydrateLinea(container, ln) {
        const { getState, K_ONBOARD, getActiveScenario, escapeHTML } = g.GuiaStore;
        const { SECTION_INTROS, getChecklistItems } = g.GuiaData;
        const { getContextualGuide, applyScenarioAdaptation, applyTextScenarioRewrite } = g.GuiaScenario;

        const esc = getActiveScenario(ln);
        const onbd = getState(K_ONBOARD, null);
        const customEnt = (onbd && onbd.completado && !onbd.skipped && Number(onbd.linea) === Number(ln) && onbd.entidad) ? onbd.entidad : '';
        const customLoc = (onbd && onbd.completado && !onbd.skipped && Number(onbd.linea) === Number(ln) && onbd.ubicacion) ? onbd.ubicacion : '';

        applyScenarioAdaptation(container, ln, esc, customEnt, customLoc);
        buildQuickPhaseBar(container, ln);

        container.querySelectorAll('.tema[id]').forEach(tema => {
            const sk = tema.id.replace(/^L\d+_/, '');
            const intro = SECTION_INTROS[sk];
            const guide = getContextualGuide(sk, esc);

            let introNode = null;
            if (intro) {
                introNode = document.createElement('div');
                introNode.className = 'sec-intro';
                introNode.innerHTML = `<div class="sec-intro-head"><span class="sec-intro-author">${intro.autor}</span></div><p>${intro.texto}</p>`;
            }
            let guideNode = null;
            if (guide) {
                guideNode = document.createElement('div');
                guideNode.className = 'guide-drawer';
                const pasos = guide.pasos.map(p => `<li>${p}</li>`).join('');
                guideNode.innerHTML =
                    `<button type="button" class="guide-toggle"><span>🧭 Cómo construir esta sección + Plantilla adaptable</span><span class="g-arrow">▾</span></button>` +
                    `<div class="guide-content"><div class="guide-cols">` +
                    `<div class="guide-steps"><strong>Paso a paso para tu proyecto:</strong><ol>${pasos}</ol><p class="guide-warn">${guide.warn}</p></div>` +
                    `<div class="guide-tpl"><div class="tpl-head"><strong>📝 Plantilla de redacción</strong><button type="button" class="btn-copy">📋 Copiar plantilla</button></div><pre class="tpl-pre">${escapeHTML(guide.tpl)}</pre></div>` +
                    `</div></div>`;
            }
            buildSectionTabs(tema, introNode, guideNode);
        });

        applyTextScenarioRewrite(container, ln, esc, customEnt);

        container.querySelectorAll('.phase-checklist[data-chk-fase]').forEach(box => {
            const fnum = Number(box.dataset.chkFase);
            const items = getChecklistItems(ln, fnum, esc);
            const f1Badge = (fnum === 1)
                ? ` · ${esc === 'Institucional' ? '🏫 Institucional (con identidad organizacional)' : '🏘️ Comunitario (sin identidad organizacional)'}`
                : '';
            box.innerHTML =
                `<div class="chk-header"><strong>✅ Lista de verificación — Fase ${fnum}${f1Badge}</strong>` +
                `<span class="chk-counter" id="chkCount_L${ln}_F${fnum}">0/${items.length} completados</span></div>` +
                `<div class="chk-list">${items.map((txt, idx) => `<label class="chk-item"><input type="checkbox" id="chk_L${ln}_F${fnum}_${idx + 1}" data-line="${ln}" data-fase="${fnum}"><span>${escapeHTML(txt)}</span></label>`).join('')}</div>`;
        });

        container.querySelectorAll('.fase-header').forEach(header => {
            header.setAttribute('role', 'button');
            header.setAttribute('tabindex', '0');
            header.setAttribute('aria-expanded', header.parentElement.classList.contains('open') ? 'true' : 'false');
        });
    }

    function mountLinea(num, onReady) {
        loadLineaScript(num, () => {
            const host = document.getElementById('linesContainer');
            const html = g.LINEA_TEMPLATES[num];
            if (!host || !html) return;
            host.innerHTML = html;
            hydrateLinea(host, num);
            if (typeof onReady === 'function') onReady();
        });
    }

    function handleSearch(q) {
        const activeLinea = g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1;
        const query = q.trim().toLowerCase();
        const clearBtn = document.getElementById('searchClear');
        const status = document.getElementById('searchStatus');
        if (clearBtn) clearBtn.style.display = query ? 'block' : 'none';
        const panel = document.getElementById('lineaPanel' + activeLinea);
        if (!panel) return;
        let matches = 0;
        panel.querySelectorAll('.tema').forEach(tema => {
            if (!query) { tema.style.display = ''; return; }
            const hit = tema.textContent.toLowerCase().includes(query);
            tema.style.display = hit ? '' : 'none';
            if (hit) {
                matches++;
                const f = tema.closest('.fase');
                if (f) {
                    f.classList.add('open');
                    const h = f.querySelector('.fase-header');
                    if (h) h.setAttribute('aria-expanded', 'true');
                }
                const hitPanel = Array.from(tema.querySelectorAll('.sec-tab-panel')).find(pn => pn.textContent.toLowerCase().includes(query));
                if (hitPanel && !hitPanel.classList.contains('active')) {
                    const key = hitPanel.dataset.secPanel;
                    tema.querySelectorAll('.sec-tab-btn').forEach(b => b.classList.toggle('active', b.dataset.secTab === key));
                    tema.querySelectorAll('.sec-tab-panel').forEach(pn => pn.classList.toggle('active', pn === hitPanel));
                }
            }
        });
        if (status) {
            if (query) {
                status.style.display = 'block';
                status.textContent = matches > 0
                    ? `🔎 ${matches} sección(es) encontrada(s) para "${q.trim()}" en la Línea ${activeLinea}.`
                    : `Sin coincidencias para "${q.trim()}" en la Línea ${activeLinea}.`;
            } else {
                status.style.display = 'none';
            }
        }
    }

    function clearSearch() {
        const inp = document.getElementById('searchInput');
        if (inp) inp.value = '';
        handleSearch('');
    }

    g.GuiaHydrate = { mountLinea, hydrateLinea, handleSearch, clearSearch };
})(window);

