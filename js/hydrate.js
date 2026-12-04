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

        const hasCaseContent = caseNodes.some(n => n.nodeType === 1 || (n.nodeType === 3 && n.textContent.trim().length > 0));

        const wrap = document.createElement('div');
        wrap.className = 'sec-tabs';

        const bar = document.createElement('div');
        bar.className = 'sec-tab-bar';
        bar.innerHTML =
            (hasCaseContent ? `<button type="button" class="sec-tab-btn active" data-sec-tab="ejemplo">💡 Ejemplo del caso</button>` : '') +
            `<button type="button" class="sec-tab-btn ${hasCaseContent ? '' : 'active'}" data-sec-tab="teoria">📖 Teoría y fundamento</button>` +
            `<button type="button" class="sec-tab-btn" data-sec-tab="guia">🧭 Guía y plantilla</button>`;

        const pEj = document.createElement('div');
        pEj.className = `sec-tab-panel ${hasCaseContent ? 'active' : ''}`;
        pEj.dataset.secPanel = 'ejemplo';
        caseNodes.forEach(n => pEj.appendChild(n));

        const pTeo = document.createElement('div');
        pTeo.className = `sec-tab-panel ${hasCaseContent ? '' : 'active'}`;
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

        if (hasCaseContent) wrap.append(bar, pEj, pTeo, pGuia);
        else wrap.append(bar, pTeo, pGuia);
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
        renderPhaseChecklists(container, ln);

        container.querySelectorAll('.fase-header').forEach(header => {
            header.setAttribute('role', 'button');
            header.setAttribute('tabindex', '0');
            header.setAttribute('aria-expanded', header.parentElement.classList.contains('open') ? 'true' : 'false');
        });
    }

    function renderPhaseChecklists(container, ln) {
        if (!container) return;
        const {
            getActiveScenario, escapeHTML, isPhasePlanned,
            getPhaseActivities, getCheckMeta, getAllowedContributorsForActivity, leaderOf
        } = g.GuiaStore;
        const { getChecklistItems } = g.GuiaData;
        const esc = getActiveScenario(ln);
        const leaderId = leaderOf(ln);

        container.querySelectorAll('.phase-checklist[data-chk-fase]').forEach(box => {
            const fnum = Number(box.dataset.chkFase);
            const items = getChecklistItems(ln, fnum, esc);
            const planned = isPhasePlanned(ln, fnum);
            const phaseActs = getPhaseActivities(ln, fnum);
            const f1Badge = (fnum === 1)
                ? ` · ${esc === 'Institucional' ? '🏫 Institucional (con identidad organizacional)' : '🏘️ Comunitario (sin identidad organizacional)'}`
                : '';

            const lockBanner = planned ? '' :
                `<div class="chk-lock-banner">` +
                `<div><strong>🔒 Planificación Gantt obligatoria (Fase ${fnum}):</strong> Define las actividades, fechas y responsables de esta fase en el Gantt y apruébala antes de registrar avances.</div>` +
                `<button type="button" class="mini-btn ok" data-open-gantt-fase="${fnum}">📊 Planificar Fase ${fnum} en el Gantt</button>` +
                `</div>`;

            const listHtml = items.map((txt, idx) => {
                const chkId = `chk_L${ln}_F${fnum}_${idx + 1}`;
                const meta = getCheckMeta(ln, chkId, fnum);
                const allowed = getAllowedContributorsForActivity(ln, meta.activity);
                const actOpts = phaseActs.map(a =>
                    `<option value="${a.id}" ${a.id === meta.activityId ? 'selected' : ''}>📊 ${escapeHTML(a.nombre)} (${a.participacion})</option>`
                ).join('');
                const contribChips = allowed.length
                    ? allowed.map(s => {
                        const isDone = !!(meta.contributors[s.id] && meta.contributors[s.id].done);
                        return `<button type="button" class="contrib-chip ${isDone ? 'done' : ''}" data-chk-contrib="${chkId}" data-chk-fase="${fnum}" data-sid="${s.id}" ${planned ? '' : 'disabled'}>${isDone ? '✓' : '+'} ${s.id === leaderId ? '👑 ' : ''}${escapeHTML(s.nombre)} ${escapeHTML(s.apellido.charAt(0))}.</button>`;
                    }).join('')
                    : `<span class="resp-none">Sin responsables en esta actividad del Gantt</span>`;

                return `<div class="chk-item-wrap ${planned ? '' : 'locked'}">` +
                    `<label class="chk-item"><input type="checkbox" id="${chkId}" data-line="${ln}" data-fase="${fnum}" ${planned ? '' : 'disabled'}><span>${escapeHTML(txt)}</span></label>` +
                    `<div class="chk-gantt-link">` +
                    `<select class="chk-act-sel" data-chk-act-select="${chkId}" data-chk-fase="${fnum}" ${planned ? '' : 'disabled'} aria-label="Actividad del Gantt vinculada">${actOpts || '<option value="">Sin actividades en Fase ' + fnum + '</option>'}</select>` +
                    `<div class="chk-contribs"><span class="chk-contrib-lbl">Aportan:</span>${contribChips}</div>` +
                    `<input type="text" class="chk-ev-inp" data-chk-evidence="${chkId}" data-chk-fase="${fnum}" value="${escapeHTML(meta.evidence || '')}" placeholder="📎 Evidencia / nota de campo..." ${planned ? '' : 'disabled'}>` +
                    `</div></div>`;
            }).join('');

            box.innerHTML =
                `<div class="chk-header"><strong>${planned ? '✅' : '🔒'} Lista de verificación — Fase ${fnum}${f1Badge}</strong>` +
                `<span class="chk-counter" id="chkCount_L${ln}_F${fnum}">0/${items.length} completados</span></div>` +
                lockBanner +
                `<div class="chk-list">${listHtml}</div>`;
        });
    }

    function refreshChecklists(ln) {
        const host = document.getElementById('linesContainer');
        if (!host) return;
        renderPhaseChecklists(host, Number(ln));
        if (g.GuiaApp && typeof g.GuiaApp.applyChecksForActive === 'function') {
            g.GuiaApp.applyChecksForActive(Number(ln));
        }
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

    g.GuiaHydrate = { mountLinea, hydrateLinea, renderPhaseChecklists, refreshChecklists, handleSearch, clearSearch };
})(window);

