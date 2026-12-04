(function (g) {
    'use strict';

    let ganttInstance = null;
    let ganttViewMode = 'Week';
    let editingActId = null;

    function getFilters() {
        const f = document.getElementById('ganttFilterFase');
        const r = document.getElementById('ganttFilterResp');
        const e = document.getElementById('ganttFilterEstado');
        return {
            fase: f ? f.value : 'all',
            resp: r ? r.value : 'all',
            estado: e ? e.value : 'all'
        };
    }

    function formatPartBadge(p) {
        if (p === 'conjunta') return '<span class="part-pill conjunta">🤝 Conjunta</span>';
        if (p === 'mixta') return '<span class="part-pill mixta">👥 Mixta</span>';
        return '<span class="part-pill particular">👤 Particular</span>';
    }

    function formatRespNames(act, students, leaderId, escapeHTML) {
        if (act.participacion === 'conjunta' && students.length) {
            return `<span class="resp-all">Todo el equipo (${students.length})</span>`;
        }
        const ids = Array.isArray(act.responsables) ? act.responsables : [];
        if (!ids.length) return '<span class="resp-none">Sin asignar</span>';
        return ids.map(id => {
            const st = students.find(s => s.id === id);
            if (!st) return '';
            const crown = st.id === leaderId ? '👑 ' : '';
            return `<span class="resp-chip">${crown}${escapeHTML(st.nombre)} ${escapeHTML(st.apellido)}</span>`;
        }).filter(Boolean).join(' ') || '<span class="resp-none">Sin asignar</span>';
    }

    function populateFilterSelects(ln, students) {
        const { FASES } = g.GuiaData;
        const { escapeHTML } = g.GuiaStore;
        const fSel = document.getElementById('ganttFilterFase');
        const rSel = document.getElementById('ganttFilterResp');
        if (fSel) {
            const prev = fSel.value || 'all';
            fSel.innerHTML = `<option value="all">Todas las fases</option>` +
                FASES.map((n, i) => `<option value="${i + 1}">F${i + 1}. ${escapeHTML(n)}</option>`).join('');
            fSel.value = Array.from(fSel.options).some(o => o.value === prev) ? prev : 'all';
        }
        if (rSel) {
            const prev = rSel.value || 'all';
            rSel.innerHTML = `<option value="all">Todos los responsables</option><option value="conjunta">Solo conjuntas</option>` +
                students.map(s => `<option value="${s.id}">${escapeHTML(s.nombre)} ${escapeHTML(s.apellido)}</option>`).join('');
            rSel.value = Array.from(rSel.options).some(o => o.value === prev) ? prev : 'all';
        }
    }

    function filterActivities(activities, filters, students) {
        const { computeActivityStatus } = g.GuiaStore;
        return activities.filter(act => {
            if (filters.fase !== 'all' && Number(act.fase) !== Number(filters.fase)) return false;
            if (filters.estado !== 'all' && computeActivityStatus(act).key !== filters.estado) return false;
            if (filters.resp === 'conjunta' && act.participacion !== 'conjunta') return false;
            if (filters.resp !== 'all' && filters.resp !== 'conjunta') {
                const isConj = act.participacion === 'conjunta' && students.some(s => s.id === filters.resp);
                const inList = Array.isArray(act.responsables) && act.responsables.includes(filters.resp);
                if (!isConj && !inList) return false;
            }
            return true;
        });
    }

    function renderKpisAndLoad(activities, students, leaderId) {
        const { computeActivityStatus, weightedGanttProgress, diffDaysISO, escapeHTML } = g.GuiaStore;
        const kpiHost = document.getElementById('ganttKpis');
        const loadHost = document.getElementById('ganttTeamLoad');

        const total = activities.length;
        const avgPct = weightedGanttProgress(activities);
        let doneCnt = 0, lateCnt = 0, minIni = null, maxFin = null;
        activities.forEach(a => {
            const st = computeActivityStatus(a).key;
            if (st === 'done') doneCnt++;
            if (st === 'late') lateCnt++;
            if (a.inicio && (!minIni || a.inicio < minIni)) minIni = a.inicio;
            if (a.fin && (!maxFin || a.fin > maxFin)) maxFin = a.fin;
        });
        const spanDays = (minIni && maxFin) ? diffDaysISO(minIni, maxFin) : 0;

        if (kpiHost) {
            kpiHost.innerHTML =
                `<div class="kpi-card"><span class="kpi-lbl">Actividades</span><strong>${total}</strong></div>` +
                `<div class="kpi-card"><span class="kpi-lbl">Avance ponderado</span><strong>${avgPct}%</strong></div>` +
                `<div class="kpi-card"><span class="kpi-lbl">Duración total</span><strong>${spanDays} días</strong></div>` +
                `<div class="kpi-card ${lateCnt ? 'warn' : 'ok'}"><span class="kpi-lbl">Completadas / Atrasadas</span><strong>${doneCnt} / ${lateCnt}</strong></div>`;
        }

        if (loadHost) {
            if (!students.length) {
                loadHost.innerHTML = '<div class="load-empty">Registra estudiantes para asignar responsables y acuerdos de participación.</div>';
                return;
            }
            loadHost.innerHTML = `<div class="load-title">🤝 Acuerdos y carga del equipo</div><div class="load-grid">` +
                students.map(s => {
                    let partCnt = 0, conjCnt = 0, daysSum = 0, pctSum = 0;
                    activities.forEach(a => {
                        const isConj = a.participacion === 'conjunta';
                        const assigned = isConj || (Array.isArray(a.responsables) && a.responsables.includes(s.id));
                        if (!assigned) return;
                        if (isConj) conjCnt++; else partCnt++;
                        daysSum += Number(a.dias) || 0;
                        pctSum += Number(a.avance) || 0;
                    });
                    const cnt = partCnt + conjCnt;
                    const avg = cnt ? Math.round(pctSum / cnt) : 0;
                    const isLeader = s.id === leaderId;
                    return `<div class="load-card ${cnt === 0 ? 'unassigned' : ''}">` +
                        `<div class="load-name">${isLeader ? '👑 ' : '👤 '}${escapeHTML(s.nombre)} ${escapeHTML(s.apellido)}</div>` +
                        `<div class="load-meta">Particulares: <strong>${partCnt}</strong> · Conjuntas: <strong>${conjCnt}</strong> · ${daysSum} d · ${avg}%</div>` +
                        `</div>`;
                }).join('') + `</div>`;
        }
    }

    function renderActivityEditor(ln, activities, students) {
        const host = document.getElementById('ganttActivityEditor');
        if (!host) return;
        if (!editingActId) { host.style.display = 'none'; host.innerHTML = ''; return; }
        const act = activities.find(a => a.id === editingActId);
        if (!act) { editingActId = null; host.style.display = 'none'; return; }

        const { FASES } = g.GuiaData;
        const { escapeHTML, leaderOf } = g.GuiaStore;
        const leaderId = leaderOf(ln);
        const respSet = new Set(act.participacion === 'conjunta' ? students.map(s => s.id) : (act.responsables || []));

        host.style.display = 'block';
        host.innerHTML = `
            <div class="act-ed-head">
                <strong>✏️ Editar actividad y acuerdo del líder</strong>
                <button type="button" class="mini-btn" data-action="gantt-cancel-edit">✕ Cerrar</button>
            </div>
            <div class="act-ed-grid">
                <div class="wiz-field"><label>Fase</label><select id="edActFase">${FASES.map((n, i) => `<option value="${i + 1}" ${Number(act.fase) === i + 1 ? 'selected' : ''}>F${i + 1}. ${escapeHTML(n)}</option>`).join('')}</select></div>
                <div class="wiz-field"><label>Participación</label><select id="edActPart">
                    <option value="conjunta" ${act.participacion === 'conjunta' ? 'selected' : ''}>🤝 Conjunta (todo el equipo)</option>
                    <option value="particular" ${act.participacion === 'particular' ? 'selected' : ''}>👤 Particular (responsable específico)</option>
                    <option value="mixta" ${act.participacion === 'mixta' ? 'selected' : ''}>👥 Mixta (líder + apoyo)</option>
                </select></div>
                <div class="wiz-field full"><label>Nombre de la actividad</label><input id="edActNombre" value="${escapeHTML(act.nombre)}"></div>
                <div class="wiz-field"><label>Inicio</label><input id="edActInicio" type="date" value="${escapeHTML(act.inicio)}"></div>
                <div class="wiz-field"><label>Fin</label><input id="edActFin" type="date" value="${escapeHTML(act.fin)}"></div>
                <div class="wiz-field"><label>Número de días</label><input id="edActDias" type="number" min="1" max="365" value="${Number(act.dias) || 1}"></div>
                <div class="wiz-field"><label>% de Avance</label><input id="edActAvance" type="number" min="0" max="100" value="${Number(act.avance) || 0}"></div>
                <div class="wiz-field"><label>Prioridad</label><select id="edActPrio">
                    <option value="alta" ${act.prioridad === 'alta' ? 'selected' : ''}>Alta</option>
                    <option value="media" ${(!act.prioridad || act.prioridad === 'media') ? 'selected' : ''}>Media</option>
                    <option value="baja" ${act.prioridad === 'baja' ? 'selected' : ''}>Baja</option>
                </select></div>
                <div class="wiz-field"><label>Actividad predecesora</label><select id="edActDep"><option value="">Ninguna</option>${activities.filter(x => x.id !== act.id).map(x => `<option value="${x.id}" ${act.dependsOn === x.id ? 'selected' : ''}>F${x.fase}: ${escapeHTML(x.nombre.slice(0, 36))}</option>`).join('')}</select></div>
                <div class="wiz-field full"><label>Responsable(s) asignados</label>
                    <div class="resp-checks">${students.length ? students.map(s => `<label class="resp-chk"><input type="checkbox" value="${s.id}" ${respSet.has(s.id) ? 'checked' : ''}> <span>${s.id === leaderId ? '👑 ' : ''}${escapeHTML(s.nombre)} ${escapeHTML(s.apellido)}</span></label>`).join('') : '<span class="resp-none">No hay estudiantes registrados aún.</span>'}</div>
                </div>
                <div class="wiz-field full"><label>Entregable / Evidencia</label><input id="edActEntregable" value="${escapeHTML(act.entregable || '')}" placeholder="Ej. Informe técnico, acta o captura"></div>
                <div class="wiz-field full"><label>Acuerdo del Líder de grupo</label><input id="edActAcuerdo" value="${escapeHTML(act.acuerdoLider || '')}" placeholder="Ej. Acordado en reunión: responsable ejecuta y equipo valida"></div>
            </div>
            <div class="act-ed-actions">
                <button type="button" class="mini-btn ok" data-action="gantt-save-edit" data-act-id="${act.id}">💾 Guardar cambios</button>
                <button type="button" class="mini-btn" data-action="gantt-cancel-edit">Cancelar</button>
            </div>`;
    }

    function setGanttViewMode(mode) {
        ganttViewMode = mode;
        document.querySelectorAll('[data-gantt-view]').forEach(b => b.classList.toggle('active', b.dataset.ganttView === mode));
        if (ganttInstance && typeof ganttInstance.change_view_mode === 'function') {
            ganttInstance.change_view_mode(mode);
        }
    }

    function renderPhaseApprovalBar(ln) {
        const host = document.getElementById('ganttPhaseApproval');
        if (!host) return;
        const { isPhasePlanned, canApprovePhase } = g.GuiaStore;
        const { FASES } = g.GuiaData;
        const filterFase = document.getElementById('ganttFilterFase')?.value || 'all';
        const targetF = filterFase !== 'all' ? Number(filterFase) : null;

        const pills = FASES.map((_, i) => {
            const f = i + 1;
            const ok = isPhasePlanned(ln, f);
            return `<button type="button" class="plan-pill ${ok ? 'ok' : 'lock'}" data-gantt-toggle-plan="${f}" title="${ok ? 'Fase planificada y habilitada' : 'Clic para aprobar planificación de Fase ' + f}">F${f} ${ok ? '✓' : '🔒'}</button>`;
        }).join('');

        let actionHtml = '';
        if (targetF) {
            const ok = isPhasePlanned(ln, targetF);
            const chk = canApprovePhase(ln, targetF);
            actionHtml = ok
                ? `<span class="plan-status-ok">✅ Fase ${targetF} planificada y habilitada para ejecutar</span>`
                : `<button type="button" class="mini-btn ok" data-gantt-approve="${targetF}" ${chk.ok ? '' : 'disabled title="' + chk.reason + '"'}>✅ Aprobar planificación Fase ${targetF}</button>` +
                  (!chk.ok ? `<span class="plan-warn">${chk.reason}</span>` : '');
        } else {
            actionHtml = `<span class="plan-hint">Toca una fase (F1–F7) para aprobar su planificación y desbloquear su lista de verificación.</span>`;
        }

        host.innerHTML = `<div class="plan-bar-top"><strong>📋 Planificación obligatoria por fase:</strong><div class="plan-pills">${pills}</div></div><div class="plan-bar-actions">${actionHtml}</div>`;
    }

    function renderGantt(initialFase) {
        const { ensureGanttData, studentsOf, leaderOf, computeActivityStatus, escapeHTML } = g.GuiaStore;
        const { LINEAS_INFO } = g.GuiaData;
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        const info = LINEAS_INFO[Number(ln) - 1] || LINEAS_INFO[0];
        const data = ensureGanttData(ln);
        const activities = data.activities || [];
        const students = studentsOf(ln);
        const leaderId = leaderOf(ln);
        const leader = students.find(s => s.id === leaderId);

        document.getElementById('ganttModalLinea').textContent = ln;
        const tag = document.getElementById('ganttModalTag');
        if (tag) tag.textContent = `Línea ${ln} — ${info.nombre}`;
        const lBadge = document.getElementById('ganttLeaderBadge');
        if (lBadge) lBadge.textContent = leader ? `👑 Líder: ${leader.nombre} ${leader.apellido}` : '👑 Líder: Por asignar';

        populateFilterSelects(ln, students);
        if (initialFase) {
            const fSel = document.getElementById('ganttFilterFase');
            if (fSel) fSel.value = String(initialFase);
        }
        renderPhaseApprovalBar(ln);
        const filtered = filterActivities(activities, getFilters(), students);
        renderKpisAndLoad(activities, students, leaderId);
        renderActivityEditor(ln, activities, students);

        const rowsHost = document.getElementById('ganttRows');
        if (rowsHost) {
            rowsHost.innerHTML = filtered.length ? filtered.map(act => {
                const st = computeActivityStatus(act);
                return `<tr data-act-row="${act.id}">
                    <td><strong>F${act.fase}</strong></td>
                    <td>
                        <input type="text" class="gantt-inp-name" value="${escapeHTML(act.nombre)}" data-act-id="${act.id}" data-act-field="nombre">
                        ${act.acuerdoLider ? `<div class="gantt-sub-note">📝 ${escapeHTML(act.acuerdoLider)}</div>` : ''}
                    </td>
                    <td>${formatPartBadge(act.participacion)}</td>
                    <td class="gantt-resp-cell">${formatRespNames(act, students, leaderId, escapeHTML)}</td>
                    <td><input type="date" value="${escapeHTML(act.inicio)}" data-act-id="${act.id}" data-act-field="inicio"></td>
                    <td><input type="date" value="${escapeHTML(act.fin)}" data-act-id="${act.id}" data-act-field="fin"></td>
                    <td><input type="number" min="1" max="365" value="${Number(act.dias) || 1}" style="width:62px" data-act-id="${act.id}" data-act-field="dias"></td>
                    <td><input type="number" min="0" max="100" value="${Number(act.avance) || 0}" style="width:62px" data-act-id="${act.id}" data-act-field="avance">%</td>
                    <td><span class="st-pill ${st.key}">${st.label}</span></td>
                    <td class="gantt-act-btns">
                        <button type="button" class="mini-btn" data-gantt-edit="${act.id}" title="Editar acuerdo y responsables">✏️ Acuerdo</button>
                        <button type="button" class="mini-btn danger" data-gantt-del="${act.id}" title="Eliminar actividad">✕</button>
                    </td>
                </tr>`;
            }).join('') : '<tr><td colspan="10">No hay actividades que coincidan con el filtro actual.</td></tr>';
        }

        const svgHost = document.getElementById('frappeGanttSvg');
        if (svgHost && typeof g.Gantt === 'function') {
            svgHost.innerHTML = '';
            const tasks = filtered.map(act => {
                const st = computeActivityStatus(act);
                const respTxt = act.participacion === 'conjunta'
                    ? `Todo el equipo (${students.length})`
                    : (act.responsables || []).map(id => {
                        const s = students.find(x => x.id === id);
                        return s ? `${s.nombre} ${s.apellido}` : '';
                    }).filter(Boolean).join(', ') || 'Sin asignar';
                const customClass = st.key === 'done' ? 'bar-done' : (st.key === 'late' ? 'bar-late' : `bar-${act.participacion}`);
                return {
                    id: act.id,
                    name: `F${act.fase}. ${act.nombre}`,
                    start: act.inicio,
                    end: act.fin,
                    progress: Math.max(0, Math.min(100, Number(act.avance) || 0)),
                    dependencies: act.dependsOn || '',
                    custom_class: customClass,
                    _meta: { act, st, respTxt }
                };
            });

            if (tasks.length) {
                ganttInstance = new g.Gantt('#frappeGanttSvg', tasks, {
                    view_mode: ganttViewMode,
                    date_format: 'YYYY-MM-DD',
                    language: 'es',
                    custom_popup_html: (task) => {
                        const m = task._meta;
                        if (!m) return '';
                        return `<div class="gantt-popup">
                            <strong>${escapeHTML(task.name)}</strong>
                            <div><b>Participación:</b> ${escapeHTML(m.act.participacion)} · <b>Estado:</b> ${escapeHTML(m.st.label)}</div>
                            <div><b>Responsable(s):</b> ${escapeHTML(m.respTxt)}</div>
                            <div><b>Fechas:</b> ${escapeHTML(m.act.inicio)} → ${escapeHTML(m.act.fin)} (<strong>${m.act.dias} días</strong>)</div>
                            <div><b>Avance:</b> ${m.act.avance}%</div>
                            ${m.act.acuerdoLider ? `<div style="margin-top:4px;color:#334155;">📝 ${escapeHTML(m.act.acuerdoLider)}</div>` : ''}
                        </div>`;
                    },
                    on_date_change: (task, start, end) => {
                        const cur = ensureGanttData(ln);
                        const idx = cur.activities.findIndex(a => a.id === task.id);
                        if (idx === -1) return;
                        const sISO = start.toISOString().slice(0, 10);
                        const eISO = end.toISOString().slice(0, 10);
                        cur.activities[idx].inicio = sISO;
                        cur.activities[idx].fin = eISO < sISO ? sISO : eISO;
                        cur.activities[idx].dias = g.GuiaStore.diffDaysISO(cur.activities[idx].inicio, cur.activities[idx].fin);
                        g.GuiaStore.saveGanttData(ln, cur);
                        renderGantt();
                    }
                });
            }
        }
    }

    function updateActivityField(actId, field, value) {
        const { ensureGanttData, saveGanttData, diffDaysISO, endFromDaysISO } = g.GuiaStore;
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        const cur = ensureGanttData(ln);
        const act = cur.activities.find(a => a.id === actId);
        if (!act) return;

        if (field === 'nombre') {
            act.nombre = String(value || '').trim() || act.nombre;
        } else if (field === 'inicio') {
            if (!value) return;
            act.inicio = value;
            if (!act.fin || act.fin < act.inicio) act.fin = endFromDaysISO(act.inicio, act.dias || 7);
            act.dias = diffDaysISO(act.inicio, act.fin);
        } else if (field === 'fin') {
            if (!value) return;
            act.fin = value < act.inicio ? act.inicio : value;
            act.dias = diffDaysISO(act.inicio, act.fin);
        } else if (field === 'dias') {
            act.dias = Math.max(1, Math.min(365, Number(value) || 1));
            act.fin = endFromDaysISO(act.inicio, act.dias);
        } else if (field === 'avance') {
            act.avance = Math.max(0, Math.min(100, Number(value) || 0));
        }
        saveGanttData(ln, cur);
        renderGantt();
    }

    function addActivity() {
        const { ensureGanttData, saveGanttData, studentsOf, endFromDaysISO, addDaysISO } = g.GuiaStore;
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        const cur = ensureGanttData(ln);
        const students = studentsOf(ln);
        const last = cur.activities[cur.activities.length - 1];
        const start = last ? addDaysISO(last.fin, 1) : new Date().toISOString().slice(0, 10);
        const id = 'act_' + Date.now().toString(36);
        cur.activities.push({
            id,
            fase: last ? last.fase : 1,
            nombre: 'Nueva actividad acordada',
            participacion: students.length > 1 ? 'particular' : 'conjunta',
            responsables: students.length ? [students[0].id] : [],
            acuerdoLider: 'Acuerdo registrado por el líder de grupo.',
            inicio: start,
            fin: endFromDaysISO(start, 7),
            dias: 7,
            avance: 0,
            prioridad: 'media',
            dependsOn: last ? last.id : '',
            entregable: ''
        });
        saveGanttData(ln, cur);
        editingActId = id;
        renderGantt();
    }

    function editActivity(actId) {
        editingActId = actId;
        renderGantt();
    }

    function cancelEditActivity() {
        editingActId = null;
        renderGantt();
    }

    function saveActivityEdit(actId) {
        const { ensureGanttData, saveGanttData, diffDaysISO, endFromDaysISO, studentsOf } = g.GuiaStore;
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        const cur = ensureGanttData(ln);
        const act = cur.activities.find(a => a.id === actId);
        if (!act) return;

        const part = document.getElementById('edActPart').value;
        const inicio = document.getElementById('edActInicio').value || act.inicio;
        let fin = document.getElementById('edActFin').value || act.fin;
        const diasInput = Math.max(1, Math.min(365, Number(document.getElementById('edActDias').value) || 1));
        if (fin < inicio) fin = endFromDaysISO(inicio, diasInput);

        const checkedIds = Array.from(document.querySelectorAll('#ganttActivityEditor .resp-checks input:checked')).map(c => c.value);
        const allIds = studentsOf(ln).map(s => s.id);

        act.fase = Number(document.getElementById('edActFase').value) || act.fase;
        act.participacion = part;
        act.nombre = document.getElementById('edActNombre').value.trim() || act.nombre;
        act.inicio = inicio;
        act.fin = (diasInput !== diffDaysISO(inicio, fin)) ? endFromDaysISO(inicio, diasInput) : fin;
        act.dias = diffDaysISO(act.inicio, act.fin);
        act.avance = Math.max(0, Math.min(100, Number(document.getElementById('edActAvance').value) || 0));
        act.prioridad = document.getElementById('edActPrio').value || 'media';
        act.dependsOn = document.getElementById('edActDep').value || '';
        act.responsables = part === 'conjunta' ? allIds : checkedIds;
        act.entregable = document.getElementById('edActEntregable').value.trim();
        act.acuerdoLider = document.getElementById('edActAcuerdo').value.trim();
        act.updatedAt = new Date().toISOString();

        saveGanttData(ln, cur);
        editingActId = null;
        renderGantt();
        g.GuiaHydrate?.refreshChecklists?.(ln);
        g.GuiaApp?.showToast('💾 Actividad y acuerdo guardados');
    }

    function approvePhase(fnum) {
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        const { canApprovePhase, setPhasePlanApproved } = g.GuiaStore;
        const chk = canApprovePhase(ln, fnum);
        if (!chk.ok) {
            alert(chk.reason);
            return;
        }
        setPhasePlanApproved(ln, fnum, true);
        g.GuiaStore.logAudit(ln, 'Aprobación de fase', `Planificación de Fase ${fnum} aprobada por el líder.`);
        renderGantt(fnum);
        g.GuiaHydrate?.refreshChecklists?.(ln);
        g.GuiaApp?.showToast(`✅ Planificación de Fase ${fnum} aprobada`);
    }

    function exportGanttICS() {
        const { ensureGanttData, studentsOf, addDaysISO } = g.GuiaStore;
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        const acts = ensureGanttData(ln).activities || [];
        const students = studentsOf(ln);
        const escIcs = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
        const fmtDate = (iso) => String(iso || '2026-02-01').replace(/-/g, '');
        const nowStamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';

        const events = acts.map(a => {
            const resp = a.participacion === 'conjunta'
                ? 'Todo el equipo'
                : (a.responsables || []).map(id => {
                    const s = students.find(x => x.id === id);
                    return s ? `${s.nombre} ${s.apellido}` : '';
                }).filter(Boolean).join(', ') || 'Por asignar';
            const dtStart = fmtDate(a.inicio);
            const dtEnd = fmtDate(addDaysISO(a.fin, 1));
            const desc = `Fase ${a.fase} | Participación: ${a.participacion} | Responsable(s): ${resp} | Días: ${a.dias} | Avance: ${a.avance}%${a.acuerdoLider ? ' | Acuerdo: ' + a.acuerdoLider : ''}`;
            return [
                'BEGIN:VEVENT',
                `UID:${a.id}@guia-iap-telematica-v3`,
                `DTSTAMP:${nowStamp}`,
                `DTSTART;VALUE=DATE:${dtStart}`,
                `DTEND;VALUE=DATE:${dtEnd}`,
                `SUMMARY:${escIcs(`F${a.fase}: ${a.nombre}`)}`,
                `DESCRIPTION:${escIcs(desc)}`,
                'BEGIN:VALARM',
                'TRIGGER:-P1D',
                'ACTION:DISPLAY',
                'DESCRIPTION:Recordatorio de actividad IAP',
                'END:VALARM',
                'END:VEVENT'
            ].join('\r\n');
        }).join('\r\n');

        const ics = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//Guia Telematica IAP v3//ES',
            'CALSCALE:GREGORIAN',
            events,
            'END:VCALENDAR'
        ].join('\r\n');

        const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `cronograma-iap-L${ln}.ics`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 200);
        g.GuiaApp?.showToast('📅 Calendario .ics descargado');
    }

    function deleteActivity(actId) {
        const { ensureGanttData, saveGanttData } = g.GuiaStore;
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        const cur = ensureGanttData(ln);
        if (cur.activities.length <= 1) {
            alert('Debe permanecer al menos una actividad en el cronograma.');
            return;
        }
        cur.activities = cur.activities.filter(a => a.id !== actId);
        cur.activities.forEach(a => { if (a.dependsOn === actId) a.dependsOn = ''; });
        if (editingActId === actId) editingActId = null;
        saveGanttData(ln, cur);
        renderGantt();
    }

    function resetGantt() {
        const { ganttDefault, saveGanttData } = g.GuiaStore;
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        editingActId = null;
        saveGanttData(ln, ganttDefault(ln));
        renderGantt();
    }

    g.GuiaGantt = {
        renderGantt, setGanttViewMode, updateActivityField,
        addActivity, editActivity, cancelEditActivity, saveActivityEdit,
        deleteActivity, resetGantt, approvePhase, exportGanttICS
    };
})(window);
