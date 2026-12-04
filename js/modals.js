(function (g) {
    'use strict';

    let reportChart = null;
    let reportTeamChart = null;
    let pendingMergeData = null;
    let defenseSlideIdx = 1;
    let qrMode = 'sync';
    let qrCurrentUrl = '';
    let qrCamStream = null;
    let qrScanTimer = null;
    let qrAnimTimer = null;
    let qrRxBuffer = { sid: '', total: 0, parts: {} };
    let activeRecognition = null;
    let activeVoiceBtn = null;

    function openModal(id) {
        g.GuiaStore.migrateState();
        const modal = document.getElementById(id);
        if (modal) modal.classList.add('open');
    }
    function closeModal(id) {
        if (id === 'qrModal') stopQrCamera();
        if (id === 'diaryModal' && activeRecognition) {
            try { activeRecognition.stop(); } catch (e) {}
            activeRecognition = null;
            activeVoiceBtn = null;
        }
        document.getElementById(id)?.classList.remove('open');
    }

    function renderProjectBanner() {
        const { getState, studentsOf, activeId, groupStats, K_ONBOARD } = g.GuiaStore;
        const { LINEAS_INFO } = g.GuiaData;
        const banner = document.getElementById('projectBanner');
        if (!banner) return;
        const ln = Number(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1) || 1;
        const info = LINEAS_INFO[ln - 1] || LINEAS_INFO[0];
        const data = getState(K_ONBOARD, null);
        const list = studentsOf(ln);
        const sid = activeId(ln);
        const activeStud = list.find(x => x.id === sid);
        const isConfigured = !!(data && data.completado && !data.skipped && Number(data.linea) === ln);

        document.getElementById('pbLineaBadge').textContent = `Línea ${ln} · ${(isConfigured && data.escenario) ? data.escenario : info.esc}`;
        document.getElementById('pbTitle').textContent = (isConfigured && data.titulo) ? data.titulo : `${info.nombre} (Ejemplo modelo)`;
        document.getElementById('pbMeta').textContent = isConfigured
            ? `${data.entidad || info.lugar} · Tutor: ${data.docente || 'Por asignar'} · ${data.semanas || 28} sem · Equipo: ${list.length} integrante(s)`
            : `${info.lugar} · Línea activa del asistente · Configura tu proyecto o cambia de línea desde el asistente`;

        let completed = 0;
        for (let f = 1; f <= 7; f++) if (groupStats(ln, f).pct === 100) completed++;
        const pbProg = document.getElementById('pbProg');
        if (pbProg) {
            pbProg.textContent = `${completed}/7 fases`;
            pbProg.classList.toggle('done', completed === 7);
        }
        const pbStud = document.getElementById('pbStudent');
        if (pbStud) {
            pbStud.textContent = activeStud ? `👤 ${activeStud.nombre} ${activeStud.apellido}` : '👤 Sin estudiantes';
        }
        banner.style.display = 'flex';
    }

    function openStudentModal() { renderStudents(); openModal('studentModal'); }
    function openGanttModal(initialFase) { g.GuiaGantt.renderGantt(initialFase); openModal('ganttModal'); }
    function openReportModal() { renderReport(); openModal('reportModal'); }
    function openBackupModal() { cancelMergePreview(); renderAuditLog(); updatePwaStatusBadge(); openModal('backupModal'); }
    function openQrModal(mode) { qrMode = mode || 'sync'; renderQrModal(); openModal('qrModal'); }
    function stopQrCamera() {
        if (qrAnimTimer) { clearInterval(qrAnimTimer); qrAnimTimer = null; }
        if (qrScanTimer) { clearInterval(qrScanTimer); qrScanTimer = null; }
        if (qrCamStream) { qrCamStream.getTracks().forEach(t => t.stop()); qrCamStream = null; }
        const v = document.getElementById('qrVideo');
        if (v) { v.srcObject = null; v.style.display = 'none'; }
        const b = document.getElementById('btnQrStopCam');
        if (b) b.style.display = 'none';
    }
    function openRubricModal() { renderRubric(); openModal('rubricModal'); }
    function openDefenseModal() { defenseSlideIdx = 1; renderDefenseSlide(); openModal('defenseModal'); }
    function openDiaryModal() { renderDiary(); openModal('diaryModal'); }

    function renderStudents() {
        const { studentsOf, activeId, leaderOf, escapeHTML } = g.GuiaStore;
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        const list = studentsOf(ln), sid = activeId(ln), lid = leaderOf(ln);
        document.getElementById('studentModalLinea').textContent = ln;
        const body = document.getElementById('studentRows');
        if (!list.length) { body.innerHTML = '<tr><td colspan="6">Sin estudiantes registrados. Agrega hasta 5.</td></tr>'; return; }
        body.innerHTML = list.map(s =>
            `<tr class="${s.id === sid ? 'active-row' : ''}"><td>${escapeHTML(s.nombre)}</td><td>${escapeHTML(s.apellido)}</td><td>${escapeHTML(s.cedula || '-')}</td>` +
            `<td><button type="button" class="mini-btn ok" data-stud-act="activate" data-ln="${ln}" data-sid="${s.id}">${s.id === sid ? '📱 Este dispositivo ✓' : 'Activar'}</button></td>` +
            `<td><button type="button" class="mini-btn ${s.id === lid ? 'leader-on' : ''}" data-stud-act="leader" data-ln="${ln}" data-sid="${s.id}">${s.id === lid ? '👑 Líder' : 'Designar'}</button></td>` +
            `<td><button type="button" class="mini-btn danger" data-stud-act="remove" data-ln="${ln}" data-sid="${s.id}">Eliminar</button></td></tr>`
        ).join('');
    }

    function registerStudentRecord(ln, nombre, apellido, cedula) {
        const { studentsOf, uid, getState, setState, checksOf, saveChecks, K_STUD, K_ACTIVE } = g.GuiaStore;
        if (!nombre || !apellido) { alert('Ingresa nombre y apellido.'); return false; }
        const list = studentsOf(ln);
        if (list.length >= 5) { alert('Máximo 5 estudiantes por línea.'); return false; }
        const s = { id: uid(), nombre, apellido, cedula };
        const hadNone = list.length === 0;
        list.push(s);
        const all = getState(K_STUD, {}); all[String(ln)] = list; setState(K_STUD, all);
        const active = getState(K_ACTIVE, {}); if (!active[String(ln)]) active[String(ln)] = s.id; setState(K_ACTIVE, active);
        if (hadNone) {
            const defChecks = checksOf(ln, 'default');
            if (Object.keys(defChecks).length) saveChecks(ln, s.id, defChecks);
        }
        g.GuiaApp.applyChecksForActive(Number(ln));
        renderProjectBanner();
        return true;
    }

    function addStudent() {
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        const nombre = document.getElementById('newNombre').value.trim();
        const apellido = document.getElementById('newApellido').value.trim();
        const cedula = document.getElementById('newCedula').value.trim();
        if (!registerStudentRecord(ln, nombre, apellido, cedula)) return;
        ['newNombre', 'newApellido', 'newCedula'].forEach(i => document.getElementById(i).value = '');
        renderStudents();
    }

    function removeStudent(ln, sid) {
        const { getState, setState, leaderOf, setLeader, ensureGanttData, saveGanttData, K_STUD, K_ACTIVE } = g.GuiaStore;
        const all = getState(K_STUD, {});
        all[String(ln)] = (all[String(ln)] || []).filter(s => s.id !== sid);
        setState(K_STUD, all);
        const active = getState(K_ACTIVE, {});
        if (active[String(ln)] === sid) active[String(ln)] = all[String(ln)][0] ? all[String(ln)][0].id : null;
        setState(K_ACTIVE, active);
        if (leaderOf(ln) === null || !all[String(ln)].some(s => s.id === leaderOf(ln))) {
            setLeader(ln, all[String(ln)][0] ? all[String(ln)][0].id : null);
        }
        const gd = ensureGanttData(ln);
        if (gd && Array.isArray(gd.activities)) {
            gd.activities.forEach(a => {
                if (Array.isArray(a.responsables)) a.responsables = a.responsables.filter(id => id !== sid);
            });
            saveGanttData(ln, gd);
        }
        renderStudents();
        g.GuiaApp.applyChecksForActive(Number(ln));
        renderProjectBanner();
    }

    function setActiveStudent(ln, sid) {
        const { getState, setState, setDeviceUser, K_ACTIVE } = g.GuiaStore;
        const active = getState(K_ACTIVE, {});
        active[String(ln)] = sid;
        setState(K_ACTIVE, active);
        setDeviceUser(ln, sid);
        renderStudents();
        g.GuiaApp.applyChecksForActive(Number(ln));
    }

    function setLeaderStudent(ln, sid) {
        g.GuiaStore.setLeader(ln, sid);
        renderStudents();
        renderProjectBanner();
        g.GuiaApp?.showToast('👑 Líder de grupo actualizado');
    }

    function formatActivityRespText(act, list, leaderId) {
        if (act.participacion === 'conjunta' && list.length) return `Todo el equipo (${list.length})`;
        const names = (act.responsables || []).map(id => {
            const s = list.find(x => x.id === id);
            return s ? `${s.id === leaderId ? '👑 ' : ''}${s.nombre} ${s.apellido}` : '';
        }).filter(Boolean);
        return names.length ? names.join(', ') : 'Sin asignar';
    }

    function reportHTML(ln) {
        const {
            studentsOf, leaderOf, getState, phaseStats, groupStats, checksOf,
            ensureGanttData, computeActivityStatus, weightedGanttProgress, diffDaysISO, escapeHTML, K_ONBOARD
        } = g.GuiaStore;
        const { FASES, getChecklistItems } = g.GuiaData;
        const list = studentsOf(ln);
        const leaderId = leaderOf(ln);
        const leader = list.find(s => s.id === leaderId);
        const onbd = getState(K_ONBOARD, null);
        const ganttData = ensureGanttData(ln);
        const allActs = ganttData.activities || [];

        const filterSel = document.getElementById('reportFilterResp');
        const filterSid = filterSel ? filterSel.value : 'all';
        const acts = (filterSid && filterSid !== 'all')
            ? allActs.filter(a => a.participacion === 'conjunta' || (a.responsables || []).includes(filterSid))
            : allActs;

        let minIni = null, maxFin = null;
        allActs.forEach(a => {
            if (a.inicio && (!minIni || a.inicio < minIni)) minIni = a.inicio;
            if (a.fin && (!maxFin || a.fin > maxFin)) maxFin = a.fin;
        });
        const spanDays = (minIni && maxFin) ? diffDaysISO(minIni, maxFin) : 0;
        const ganttPct = weightedGanttProgress(allActs);

        let headerMeta = '';
        if (onbd && !onbd.skipped && Number(onbd.linea) === Number(ln)) {
            headerMeta = `<p style="font-size:0.86rem;color:#334155;margin:4px 0 8px;">` +
                `<strong>Proyecto:</strong> ${escapeHTML(onbd.titulo || '-')} · ` +
                `<strong>Contexto:</strong> ${escapeHTML(onbd.entidad || '-')} · ` +
                `<strong>Tutor:</strong> ${escapeHTML(onbd.docente || '-')}</p>`;
        }
        headerMeta += `<p style="font-size:0.84rem;color:#0f294a;margin:0 0 12px;">` +
            `<strong>Líder de grupo:</strong> ${leader ? '👑 ' + escapeHTML(leader.nombre + ' ' + leader.apellido) : 'Por asignar'} · ` +
            `<strong>Cronograma:</strong> ${minIni || '-'} → ${maxFin || '-'} (${spanDays} días) · ` +
            `<strong>Avance Gantt ponderado:</strong> ${ganttPct}%</p>`;

        if (!list.length) {
            return `<h2>Reporte de avance — Línea ${ln}</h2>${headerMeta}<p>No hay estudiantes registrados en esta línea. Agrega al menos un estudiante en "Estudiantes" o en el "Asistente" para generar el reporte nominal.</p>`;
        }

        let h = `<h2>Reporte de avance — Línea ${ln}</h2>${headerMeta}`;
        h += `<h3>1. Acuerdos y Cumplimiento por Integrante</h3>`;
        h += `<div class="tbl-wrap"><table class="report-table"><thead><tr><th>Estudiante</th><th>Rol</th><th>Cédula</th><th>Part.</th><th>Conj.</th><th>Días</th><th>Gantt %</th>${FASES.map((_, i) => `<th>F${i + 1}</th>`).join('')}<th>Checklist</th></tr></thead><tbody>`;
        list.forEach(s => {
            let totalDone = 0, totalAll = 0;
            const cells = FASES.map((_, i) => {
                const st = phaseStats(ln, i + 1, s.id);
                totalDone += st.done; totalAll += st.total;
                const pct = st.total ? Math.round(st.done / st.total * 100) : 0;
                return `<td>${pct}% (${st.done}/${st.total})</td>`;
            }).join('');
            const gp = totalAll ? Math.round(totalDone / totalAll * 100) : 0;
            let partC = 0, conjC = 0, daysS = 0, avS = 0;
            allActs.forEach(a => {
                const isConj = a.participacion === 'conjunta';
                const assigned = isConj || (a.responsables || []).includes(s.id);
                if (!assigned) return;
                if (isConj) conjC++; else partC++;
                daysS += Number(a.dias) || 0;
                avS += Number(a.avance) || 0;
            });
            const actCnt = partC + conjC;
            const gAvg = actCnt ? Math.round(avS / actCnt) : 0;
            const rol = s.id === leaderId ? '👑 Líder' : 'Integrante';
            h += `<tr><td>${escapeHTML(s.nombre)} ${escapeHTML(s.apellido)}</td><td>${rol}</td><td>${escapeHTML(s.cedula || '-')}</td><td>${partC}</td><td>${conjC}</td><td>${daysS} d</td><td><strong>${gAvg}%</strong></td>${cells}<td><strong>${gp}%</strong></td></tr>`;
        });
        h += '</tbody></table></div>';

        h += `<h3>2. Cronograma de Actividades y Acuerdos (Gantt)</h3>`;
        h += `<div class="tbl-wrap"><table class="report-table"><thead><tr><th>Fase</th><th>Actividad</th><th>Participación</th><th>Responsable(s)</th><th>Inicio</th><th>Fin</th><th>Días</th><th>% Avance</th><th>Estado</th><th>Acuerdo del Líder</th></tr></thead><tbody>`;
        acts.forEach(a => {
            const st = computeActivityStatus(a);
            const partLbl = a.participacion === 'conjunta' ? 'Conjunta' : (a.participacion === 'mixta' ? 'Mixta' : 'Particular');
            h += `<tr><td>F${a.fase}</td><td>${escapeHTML(a.nombre)}</td><td>${partLbl}</td><td>${escapeHTML(formatActivityRespText(a, list, leaderId))}</td><td>${escapeHTML(a.inicio)}</td><td>${escapeHTML(a.fin)}</td><td><strong>${Number(a.dias) || 1}</strong></td><td><strong>${Number(a.avance) || 0}%</strong></td><td><span class="st-pill ${st.key}">${st.label}</span></td><td>${escapeHTML(a.acuerdoLider || '-')}</td></tr>`;
        });
        h += '</tbody></table></div>';

        h += '<h3>3. Detalle de Lista de Verificación por Fase</h3>';
        const { getCheckMeta } = g.GuiaStore;
        FASES.forEach((f, i) => {
            const fn = i + 1, gs = groupStats(ln, fn);
            const items = getChecklistItems(ln, fn);
            h += `<p><strong>F${fn} — ${f}:</strong> ${gs.done}/${gs.total} (${gs.pct}%)</p><ul>`;
            items.forEach((it, idx) => {
                const chkId = `chk_L${ln}_F${fn}_${idx + 1}`;
                const meta = getCheckMeta(ln, chkId, fn);
                const actTxt = meta.activity ? ` <em>[Gantt: ${escapeHTML(meta.activity.nombre)}]</em>` : '';
                const evTxt = meta.evidence ? ` · <strong>📎 Evidencia:</strong> ${escapeHTML(meta.evidence)}` : '';
                const marks = list.map(s => {
                    const ok = (meta.contributors[s.id] && meta.contributors[s.id].done) || checksOf(ln, s.id)[chkId];
                    return `${escapeHTML(s.apellido)}: ${ok ? '✓' : '—'}`;
                }).join(' &nbsp;|&nbsp; ');
                h += `<li>${escapeHTML(it)}${actTxt}${evTxt} <em>(${marks})</em></li>`;
            });
            h += '</ul>';
        });

        h += `<h3>4. Diario de Campo y Reuniones</h3>`;
        const diaryList = g.GuiaStore.diaryOf(ln);
        if (!diaryList.length) {
            h += `<p style="font-size:0.84rem;color:#64748b;">Sin registros en el Diario de Campo.</p>`;
        } else {
            h += `<div class="tbl-wrap"><table class="report-table"><thead><tr><th>Fecha</th><th>Fase</th><th>Tipo</th><th>Lugar</th><th>Descripción</th><th>Acuerdos</th><th>Autor</th></tr></thead><tbody>`;
            diaryList.forEach(d => {
                h += `<tr><td>${escapeHTML(d.fecha)}</td><td>F${d.fase}</td><td>${escapeHTML(d.tipo)}</td><td>${escapeHTML(d.lugar || '-')}</td><td>${escapeHTML(d.descripcion)}</td><td>${escapeHTML(d.acuerdos || '-')}</td><td>${escapeHTML(d.autor || '-')}</td></tr>`;
            });
            h += `</tbody></table></div>`;
        }

        h += `<div class="report-signatures"><div>___________________________<br><strong>${leader ? escapeHTML(leader.nombre + ' ' + leader.apellido) : 'Líder de grupo'}</strong><br>Líder de Grupo IAP</div><div>___________________________<br><strong>${escapeHTML((onbd && onbd.docente) || 'Tutor(a) / Docente Asesor')}</strong><br>Tutor Académico</div></div>`;
        return h;
    }

    function renderReportChart(ln) {
        const canvas = document.getElementById('reportChartCanvas');
        if (!canvas || typeof g.Chart !== 'function') return;
        const { groupStats, phaseStats, activeId } = g.GuiaStore;
        const { FASES } = g.GuiaData;
        const groupData = FASES.map((_, i) => groupStats(ln, i + 1).pct);
        const activeData = FASES.map((_, i) => {
            const st = phaseStats(ln, i + 1, activeId(ln));
            return st.total ? Math.round(st.done / st.total * 100) : 0;
        });
        if (reportChart) { reportChart.destroy(); reportChart = null; }
        reportChart = new g.Chart(canvas.getContext('2d'), {
            type: 'bar',
            data: {
                labels: FASES.map((f, i) => `F${i + 1}. ${f}`),
                datasets: [
                    { label: 'Avance grupal (%)', data: groupData, backgroundColor: '#004b8d', borderRadius: 6 },
                    { label: 'Estudiante activo (%)', data: activeData, backgroundColor: '#0a8754', borderRadius: 6 }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: { y: { beginAtZero: true, max: 100, ticks: { callback: v => v + '%' } } }
            }
        });
    }

    function renderTeamChart(ln) {
        const canvas = document.getElementById('reportTeamChartCanvas');
        if (!canvas || typeof g.Chart !== 'function') return;
        const { studentsOf, ensureGanttData, phaseStats } = g.GuiaStore;
        const { FASES } = g.GuiaData;
        const list = studentsOf(ln);
        const acts = ensureGanttData(ln).activities || [];
        if (reportTeamChart) { reportTeamChart.destroy(); reportTeamChart = null; }
        if (!list.length) return;

        const labels = list.map(s => `${s.nombre} ${s.apellido.charAt(0)}.`);
        const ganttAvg = list.map(s => {
            let sum = 0, cnt = 0;
            acts.forEach(a => {
                if (a.participacion === 'conjunta' || (a.responsables || []).includes(s.id)) {
                    sum += Number(a.avance) || 0; cnt++;
                }
            });
            return cnt ? Math.round(sum / cnt) : 0;
        });
        const chkAvg = list.map(s => {
            let done = 0, tot = 0;
            FASES.forEach((_, i) => {
                const st = phaseStats(ln, i + 1, s.id);
                done += st.done; tot += st.total;
            });
            return tot ? Math.round(done / tot * 100) : 0;
        });

        reportTeamChart = new g.Chart(canvas.getContext('2d'), {
            type: 'bar',
            data: {
                labels,
                datasets: [
                    { label: 'Avance Gantt (%)', data: ganttAvg, backgroundColor: '#0f766e', borderRadius: 6 },
                    { label: 'Checklist (%)', data: chkAvg, backgroundColor: '#f59e0b', borderRadius: 6 }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: { y: { beginAtZero: true, max: 100, ticks: { callback: v => v + '%' } } }
            }
        });
    }

    function renderReport() {
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        const info = g.GuiaData.LINEAS_INFO[Number(ln) - 1] || g.GuiaData.LINEAS_INFO[0];
        const { studentsOf, escapeHTML } = g.GuiaStore;
        const list = studentsOf(ln);

        document.getElementById('reportModalLinea').textContent = ln;
        const tag = document.getElementById('reportModalTag');
        if (tag) tag.textContent = `Línea ${ln} — ${info.nombre}`;

        const fSel = document.getElementById('reportFilterResp');
        if (fSel) {
            const prev = fSel.value || 'all';
            fSel.innerHTML = `<option value="all">Equipo completo</option>` +
                list.map(s => `<option value="${s.id}">${escapeHTML(s.nombre)} ${escapeHTML(s.apellido)}</option>`).join('');
            fSel.value = Array.from(fSel.options).some(o => o.value === prev) ? prev : 'all';
        }

        const html = reportHTML(ln);
        document.getElementById('reportContent').innerHTML = html;
        document.getElementById('printReport').innerHTML = html;
        renderReportChart(ln);
        renderTeamChart(ln);
    }

    function printAdvanceReport() {
        document.body.classList.add('printing-report');
        window.print();
        setTimeout(() => document.body.classList.remove('printing-report'), 500);
    }

    function exportReportPDF() {
        const jspdfNS = g.jspdf;
        if (!jspdfNS || typeof jspdfNS.jsPDF !== 'function') {
            alert('La librería jsPDF no está disponible.');
            return;
        }
        const {
            studentsOf, leaderOf, getState, phaseStats, groupStats,
            ensureGanttData, computeActivityStatus, weightedGanttProgress, diffDaysISO,
            K_ONBOARD, getActiveScenario
        } = g.GuiaStore;
        const { LINEAS_INFO, FASES, getChecklistItems } = g.GuiaData;
        const ln = Number(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1) || 1;
        const info = LINEAS_INFO[ln - 1] || LINEAS_INFO[0];
        const esc = getActiveScenario(ln);
        const onbd = getState(K_ONBOARD, null);
        const list = studentsOf(ln);
        const leaderId = leaderOf(ln);
        const leader = list.find(s => s.id === leaderId);
        const allActs = ensureGanttData(ln).activities || [];

        let minIni = null, maxFin = null;
        allActs.forEach(a => {
            if (a.inicio && (!minIni || a.inicio < minIni)) minIni = a.inicio;
            if (a.fin && (!maxFin || a.fin > maxFin)) maxFin = a.fin;
        });
        const spanDays = (minIni && maxFin) ? diffDaysISO(minIni, maxFin) : 0;
        const ganttPct = weightedGanttProgress(allActs);

        const doc = new jspdfNS.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        let y = 16;
        const margin = 12;
        const maxW = 186;

        function ensureSpace(need) {
            if (y + need > 280) { doc.addPage(); y = 16; }
        }

        function drawTable(headers, widths, rows) {
            const rowH = 6.2;
            const drawHeader = () => {
                ensureSpace(rowH + 4);
                doc.setFillColor(15, 41, 74);
                doc.rect(margin, y, maxW, rowH, 'F');
                doc.setTextColor(255, 255, 255);
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(7.6);
                let cx = margin + 1.5;
                headers.forEach((hd, i) => {
                    doc.text(String(hd), cx, y + 4.2);
                    cx += widths[i];
                });
                y += rowH;
            };
            drawHeader();
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.4);
            rows.forEach((r, idx) => {
                const wrapped = r.map((cell, i) => doc.splitTextToSize(String(cell || ''), Math.max(8, widths[i] - 2.5)));
                const maxLines = Math.max(1, ...wrapped.map(w => w.length));
                const h = Math.max(rowH, maxLines * 3.6 + 2.4);
                if (y + h > 280) { doc.addPage(); y = 16; drawHeader(); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.4); }
                if (idx % 2 === 1) {
                    doc.setFillColor(248, 250, 252);
                    doc.rect(margin, y, maxW, h, 'F');
                }
                doc.setDrawColor(226, 232, 240);
                doc.rect(margin, y, maxW, h, 'S');
                doc.setTextColor(30, 41, 59);
                let cx = margin + 1.5;
                wrapped.forEach((lines, i) => {
                    doc.text(lines, cx, y + 4);
                    cx += widths[i];
                });
                y += h;
            });
            y += 4;
        }

        doc.setFillColor(15, 41, 74);
        doc.rect(0, 0, 210, 26, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13);
        doc.text('REPORTE DE AVANCE Y CRONOGRAMA IAP — MENCIÓN TELEMÁTICA', margin, 11);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.2);
        doc.text(`Línea ${ln}: ${info.nombre} · Escenario: ${esc}`, margin, 19);

        y = 33;
        doc.setTextColor(30, 41, 59);
        doc.setFontSize(9.2);
        const tituloProy = (onbd && !onbd.skipped && Number(onbd.linea) === ln && onbd.titulo) ? onbd.titulo : `${info.nombre} (Ejemplo modelo)`;
        const entidadProy = (onbd && !onbd.skipped && Number(onbd.linea) === ln && onbd.entidad) ? onbd.entidad : g.GuiaData.getDefaultEntityForScenario(ln, esc);
        const tutorProy = (onbd && !onbd.skipped && Number(onbd.linea) === ln && onbd.docente) ? onbd.docente : 'Por asignar';
        const leaderTxt = leader ? `${leader.nombre} ${leader.apellido}` : 'Por asignar';
        const linesMeta = doc.splitTextToSize(
            `Proyecto: ${tituloProy}\nContexto: ${entidadProy} | Tutor: ${tutorProy} | Líder: ${leaderTxt}\nCronograma: ${minIni || '-'} al ${maxFin || '-'} (${spanDays} días) | Avance Gantt: ${ganttPct}% | Corte: ${new Date().toLocaleDateString('es-VE')}`,
            maxW
        );
        doc.text(linesMeta, margin, y);
        y += linesMeta.length * 4.5 + 3;

        // Incrustar ambos graficos Chart.js si existen
        const c1 = document.getElementById('reportChartCanvas');
        const c2 = document.getElementById('reportTeamChartCanvas');
        if (c1 && c1.width > 0 && c2 && c2.width > 0) {
            try {
                ensureSpace(48);
                doc.addImage(c1.toDataURL('image/png', 1.0), 'PNG', margin, y, 91, 44);
                doc.addImage(c2.toDataURL('image/png', 1.0), 'PNG', margin + 95, y, 91, 44);
                y += 49;
            } catch (e) {}
        }

        // Tabla 1: Equipo y Acuerdos
        ensureSpace(16);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(0, 75, 141);
        doc.text('1. Equipo Investigador, Rol y Cumplimiento', margin, y);
        y += 4;
        if (!list.length) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(9);
            doc.setTextColor(30, 41, 59);
            doc.text('Sin estudiantes registrados en esta línea.', margin, y + 4);
            y += 9;
        } else {
            const studRows = list.map(s => {
                let done = 0, tot = 0;
                FASES.forEach((_, i) => {
                    const st = phaseStats(ln, i + 1, s.id);
                    done += st.done; tot += st.total;
                });
                const gp = tot ? Math.round(done / tot * 100) : 0;
                let partC = 0, conjC = 0, daysS = 0, avS = 0;
                allActs.forEach(a => {
                    const isConj = a.participacion === 'conjunta';
                    if (isConj || (a.responsables || []).includes(s.id)) {
                        if (isConj) conjC++; else partC++;
                        daysS += Number(a.dias) || 0;
                        avS += Number(a.avance) || 0;
                    }
                });
                const gAvg = (partC + conjC) ? Math.round(avS / (partC + conjC)) : 0;
                return [`${s.nombre} ${s.apellido}`, s.id === leaderId ? 'Líder' : 'Integrante', s.cedula || '-', partC, conjC, `${daysS} d`, `${gAvg}%`, `${gp}%`];
            });
            drawTable(['Estudiante', 'Rol', 'Cédula', 'Part.', 'Conj.', 'Días', 'Gantt', 'Check'], [44, 22, 24, 14, 14, 20, 24, 24], studRows);
        }

        // Tabla 2: Cronograma Gantt
        ensureSpace(16);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(0, 75, 141);
        doc.text('2. Cronograma de Actividades y Acuerdos (Gantt)', margin, y);
        y += 4;
        const actRows = allActs.map(a => {
            const st = computeActivityStatus(a);
            const partLbl = a.participacion === 'conjunta' ? 'Conjunta' : (a.participacion === 'mixta' ? 'Mixta' : 'Particular');
            const respLbl = formatActivityRespText(a, list, leaderId).replace(/👑\s*/g, '');
            return [`F${a.fase}`, `${a.nombre}${a.acuerdoLider ? '\nAcuerdo: ' + a.acuerdoLider : ''}`, `${partLbl}\n${respLbl}`, `${a.inicio}\n${a.fin}`, `${a.dias} d`, `${a.avance}%`, st.label];
        });
        drawTable(['Fase', 'Actividad / Acuerdo', 'Tipo y Responsable', 'Inicio / Fin', 'Días', 'Avance', 'Estado'], [12, 62, 44, 24, 13, 14, 17], actRows);

        // Detalle por fases
        ensureSpace(14);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(0, 75, 141);
        doc.text('3. Resumen de Lista de Verificación por Fase', margin, y);
        y += 5;
        FASES.forEach((fName, i) => {
            const fn = i + 1;
            const gs = groupStats(ln, fn);
            const items = getChecklistItems(ln, fn);
            ensureSpace(12);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9.5);
            doc.setTextColor(15, 41, 74);
            doc.text(`Fase ${fn} — ${fName}: ${gs.done}/${gs.total} (${gs.pct}%)`, margin, y);
            y += 4.5;
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.2);
            doc.setTextColor(51, 65, 85);
            items.forEach((it, idx) => {
                const chkId = `chk_L${ln}_F${fn}_${idx + 1}`;
                const meta = g.GuiaStore.getCheckMeta(ln, chkId, fn);
                const evStr = meta.evidence ? ` [Evidencia: ${meta.evidence}]` : '';
                const lineTxt = doc.splitTextToSize(`${idx + 1}. ${it}${evStr}`, maxW - 3);
                ensureSpace(lineTxt.length * 3.8 + 1.5);
                doc.text(lineTxt, margin + 2, y);
                y += lineTxt.length * 3.8 + 1.2;
            });
            y += 1.5;
        });

        // Diario de Campo en PDF
        const diaryList = g.GuiaStore.diaryOf(ln);
        if (diaryList.length) {
            ensureSpace(16);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(10.5);
            doc.setTextColor(0, 75, 141);
            doc.text('4. Diario de Campo y Reuniones', margin, y);
            y += 4;
            const dRows = diaryList.map(d => [d.fecha, `F${d.fase}`, d.tipo, d.lugar || '-', d.descripcion, d.acuerdos || '-']);
            drawTable(['Fecha', 'Fase', 'Tipo', 'Lugar', 'Descripción', 'Acuerdos'], [20, 12, 28, 24, 56, 46], dRows);
        }

        // Firmas
        ensureSpace(24);
        y += 6;
        doc.setDrawColor(100, 116, 139);
        doc.line(margin, y + 8, margin + 72, y + 8);
        doc.line(margin + 104, y + 8, margin + 176, y + 8);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(15, 41, 74);
        doc.text(`Líder de Grupo: ${leaderTxt}`, margin, y + 13);
        doc.text(`Tutor(a): ${tutorProy}`, margin + 104, y + 13);

        doc.save(`reporte-iap-L${ln}-${new Date().toISOString().slice(0, 10)}.pdf`);
        g.GuiaApp.showToast('📄 Reporte PDF descargado');
    }

    function buildSyncPayload() {
        const {
            getState, studentsOf, activeId, leaderOf, ensureTeamProjectId,
            K_ONBOARD, K_STUD, K_ACTIVE, K_CHECKS, K_GANTT, K_LEADER, K_CHECKS_META, K_AUDIT, K_RUBRIC
        } = g.GuiaStore;
        const activeLinea = g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1;
        ensureTeamProjectId();
        const sid = activeId(activeLinea);
        const list = studentsOf(activeLinea);
        const curStud = list.find(s => s.id === sid);
        const lid = leaderOf(activeLinea);

        return {
            app: 'GuiaTelematicaAdaptadaV3',
            version: 4,
            schemaVersion: 4,
            exportedAt: new Date().toISOString(),
            activeLinea,
            exportedBy: {
                studentId: sid,
                nombre: curStud ? `${curStud.nombre} ${curStud.apellido}` : 'Equipo',
                isLeader: !!(curStud && curStud.id === lid) || list.length <= 1
            },
            data: {
                onboarding: getState(K_ONBOARD, null),
                students: getState(K_STUD, {}),
                activeStudent: getState(K_ACTIVE, {}),
                leader: getState(K_LEADER, {}),
                checks: getState(K_CHECKS, {}),
                checksMeta: getState(K_CHECKS_META, {}),
                gantt: getState(K_GANTT, {}),
                audit: getState(K_AUDIT, {}),
                rubric: getState(K_RUBRIC, {}),
                diary: getState(g.GuiaStore.K_DIARY, {})
            }
        };
    }

    function exportBackupJSON() {
        const payload = buildSyncPayload();
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `paquete-iap-L${payload.activeLinea}-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 200);
        g.GuiaApp.showToast('📤 Paquete de equipo JSON descargado');
    }

    function shareSyncLink() {
        openQrModal('sync');
    }

    function buildCompactQrPayload() {
        const {
            getState, studentsOf, activeId, leaderOf, ensureTeamProjectId, ensureGanttData, checksOf, checksMetaOf,
            K_ONBOARD
        } = g.GuiaStore;
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        const projId = ensureTeamProjectId();
        const sid = activeId(ln);
        const list = studentsOf(ln);
        const curStud = list.find(s => s.id === sid);
        const lid = leaderOf(ln);
        const onbd = getState(K_ONBOARD, null);

        // Compact checks: only true items
        const rawChecks = checksOf(ln, sid);
        const compactChecks = {};
        Object.keys(rawChecks).forEach(k => { if (rawChecks[k]) compactChecks[k] = 1; });

        // Compact checksMeta: only items with contributors or evidence
        const rawMeta = checksMetaOf(ln);
        const compactMeta = {};
        Object.keys(rawMeta).forEach(k => {
            const m = rawMeta[k];
            if (!m) return;
            const hasC = m.contributors && Object.keys(m.contributors).length > 0;
            if (hasC || m.evidence) {
                compactMeta[k] = { a: m.activityId || '', c: m.contributors || {}, e: m.evidence || '', u: m.updatedAt || '' };
            }
        });

        // Compact gantt: only essential fields
        const gd = ensureGanttData(ln);
        const compactActs = (gd.activities || []).map(a => ({
            id: a.id, f: a.fase, n: a.nombre, p: a.participacion,
            r: a.responsables, i: a.inicio, e: a.fin, d: a.dias, v: a.avance, u: a.updatedAt || ''
        }));

        return {
            app: 'GuiaTelematicaAdaptadaV3',
            compact: 1,
            ln: Number(ln),
            pid: projId,
            by: { id: sid, n: curStud ? `${curStud.nombre} ${curStud.apellido}` : 'Equipo', l: !!(curStud && curStud.id === lid) || list.length <= 1 ? 1 : 0 },
            st: list.map(s => ({ id: s.id, n: s.nombre, a: s.apellido, c: s.cedula || '' })),
            lid: lid || '',
            pp: gd.phasePlans || {},
            act: compactActs,
            chk: compactChecks,
            cm: compactMeta,
            ob: onbd ? { linea: Number(ln), teamProjectId: projId } : null
        };
    }

    function expandCompactQrPayload(p) {
        if (!p || !p.compact) return p;
        const ln = String(p.ln || 1);
        const students = {};
        students[ln] = (p.st || []).map(s => ({ id: s.id, nombre: s.n, apellido: s.a, cedula: s.c || '' }));
        const leader = {};
        if (p.lid) leader[ln] = p.lid;
        const checks = {};
        checks[ln] = {};
        if (p.by && p.by.id) {
            checks[ln][p.by.id] = {};
            Object.keys(p.chk || {}).forEach(k => { checks[ln][p.by.id][k] = true; });
        }
        const checksMeta = {};
        checksMeta[ln] = {};
        Object.keys(p.cm || {}).forEach(k => {
            const m = p.cm[k];
            checksMeta[ln][k] = { activityId: m.a || '', contributors: m.c || {}, evidence: m.e || '', updatedAt: m.u || '' };
        });
        const gantt = {};
        gantt[ln] = {
            phasePlans: p.pp || {},
            activities: (p.act || []).map(a => ({
                id: a.id, fase: a.f, nombre: a.n, participacion: a.p,
                responsables: a.r || [], inicio: a.i, fin: a.e, dias: a.d, avance: a.v, updatedAt: a.u || ''
            }))
        };
        return {
            app: 'GuiaTelematicaAdaptadaV3',
            schemaVersion: 4,
            activeLinea: Number(ln),
            exportedAt: new Date().toISOString(),
            exportedBy: { studentId: p.by?.id || '', nombre: p.by?.n || 'Compañero', isLeader: !!(p.by && p.by.l) },
            data: { onboarding: p.ob, students, leader, checks, checksMeta, gantt }
        };
    }

    function buildQrSyncUrl() {
        const payload = buildCompactQrPayload();
        const jsonStr = JSON.stringify(payload);
        const b64 = btoa(unescape(encodeURIComponent(jsonStr))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        const baseUrl = location.href.split('#')[0];
        return `${baseUrl}#sync=${b64}`;
    }

    function renderQrModal() {
        stopQrCamera();
        document.querySelectorAll('[data-qr-mode]').forEach(b => b.classList.toggle('active', b.dataset.qrMode === qrMode));
        const disp = document.getElementById('qrDisplayArea');
        const scan = document.getElementById('qrScanArea');
        if (!disp || !scan) return;

        if (qrMode === 'scan') {
            disp.style.display = 'none';
            scan.style.display = 'block';
            return;
        }
        disp.style.display = 'block';
        scan.style.display = 'none';

        const ln = g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1;
        const baseUrl = location.href.split('#')[0];
        qrCurrentUrl = (qrMode === 'app') ? `${baseUrl}#L${ln}` : buildQrSyncUrl();

        const wrap = document.getElementById('qrCanvasWrap');
        const status = document.getElementById('qrStatusText');
        if (!wrap || typeof g.qrcode !== 'function') {
            if (wrap) wrap.innerHTML = '<p>Librería QR no disponible.</p>';
            return;
        }

        function drawQrToCanvas(text, canvas) {
            const qr = g.qrcode(0, 'L');
            qr.addData(text);
            qr.make();
            const count = qr.getModuleCount();
            const cell = Math.max(3, Math.floor(220 / count));
            const size = count * cell + 16;
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, size, size);
            ctx.fillStyle = '#0f294a';
            for (let r = 0; r < count; r++) {
                for (let c = 0; c < count; c++) {
                    if (qr.isDark(r, c)) ctx.fillRect(8 + c * cell, 8 + r * cell, cell, cell);
                }
            }
        }

        try {
            const canvas = document.createElement('canvas');
            canvas.id = 'qrGeneratedCanvas';
            wrap.innerHTML = '';
            wrap.appendChild(canvas);

            if (qrCurrentUrl.length <= 1800) {
                drawQrToCanvas(qrCurrentUrl, canvas);
                if (status) {
                    status.textContent = qrMode === 'app'
                        ? `Escanea para abrir la Guía IAP en la Línea ${ln}.`
                        : `Escanea este QR desde otro teléfono para acoplar tus avances de la Línea ${ln}.`;
                }
                return;
            }

            // QR Dinámico Animado (multi-parte) para paquetes grandes
            const syncMatch = qrCurrentUrl.match(/#sync=([A-Za-z0-9\-_]+)$/);
            const rawB64 = syncMatch ? syncMatch[1] : qrCurrentUrl;
            const chunkSize = 550;
            const total = Math.ceil(rawB64.length / chunkSize);
            const sid = Date.now().toString(36).slice(-4);
            const frames = Array.from({ length: total }, (_, i) =>
                `QRSYNC|${sid}|${i}|${total}|${rawB64.slice(i * chunkSize, (i + 1) * chunkSize)}`
            );
            let idx = 0;
            const renderFrame = () => {
                drawQrToCanvas(frames[idx], canvas);
                if (status) {
                    status.textContent = `🎬 QR Dinámico: Parte ${idx + 1} de ${total} — Mantén la cámara de tu compañero apuntando.`;
                }
                idx = (idx + 1) % total;
            };
            renderFrame();
            qrAnimTimer = setInterval(renderFrame, 280);
        } catch (e) {
            wrap.innerHTML = '<div class="qr-too-big">⚠️ No se pudo generar el QR. Usa <strong>Copiar enlace</strong>.</div>';
        }
    }

    function downloadQrPng() {
        const canvas = document.getElementById('qrGeneratedCanvas');
        if (!canvas) { g.GuiaApp?.showToast('Genera primero un QR válido'); return; }
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = `qr-guia-iap-${qrMode}.png`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => a.remove(), 150);
    }

    function copyQrLink() {
        if (!qrCurrentUrl) return;
        if (navigator.share && qrCurrentUrl.length < 32000) {
            navigator.share({ title: 'Guía IAP Telemática', url: qrCurrentUrl }).catch(() => {});
            return;
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(qrCurrentUrl).then(() => g.GuiaApp?.showToast('🔗 Enlace copiado al portapapeles'));
        } else {
            prompt('Copia este enlace:', qrCurrentUrl);
        }
    }

    function processQrText(raw) {
        const txt = String(raw || '').trim();
        if (txt.startsWith('QRSYNC|')) {
            const parts = txt.split('|');
            if (parts.length >= 5) {
                const sid = parts[1];
                const idx = Number(parts[2]);
                const total = Number(parts[3]);
                const chunk = parts.slice(4).join('|');
                if (qrRxBuffer.sid !== sid || qrRxBuffer.total !== total) {
                    qrRxBuffer = { sid, total, parts: {} };
                }
                qrRxBuffer.parts[idx] = chunk;
                const got = Object.keys(qrRxBuffer.parts).length;
                const st = document.getElementById('qrScanStatus');
                if (st) st.textContent = `📥 Capturando QR Dinámico: ${got}/${total} partes...`;
                if (got >= total) {
                    let fullB64 = '';
                    for (let i = 0; i < total; i++) fullB64 += (qrRxBuffer.parts[i] || '');
                    qrRxBuffer = { sid: '', total: 0, parts: {} };
                    stopQrCamera();
                    closeModal('qrModal');
                    window.location.hash = 'sync=' + fullB64;
                    tryImportSyncFromHash();
                    return true;
                }
            }
            return false;
        }
        const m = txt.match(/#sync=([A-Za-z0-9\-_]+)/);
        if (m) {
            stopQrCamera();
            closeModal('qrModal');
            window.location.hash = 'sync=' + m[1];
            tryImportSyncFromHash();
            return true;
        }
        const lm = txt.match(/#L([1-8])/);
        if (lm) {
            stopQrCamera();
            closeModal('qrModal');
            g.GuiaApp?.selectLinea(Number(lm[1]), false);
            return true;
        }
        return false;
    }

    async function startQrCamera() {
        const video = document.getElementById('qrVideo');
        const status = document.getElementById('qrScanStatus');
        const stopBtn = document.getElementById('btnQrStopCam');
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            if (status) status.textContent = 'Tu navegador no permite acceso a cámara. Pega el enlace abajo.';
            return;
        }
        if (!('BarcodeDetector' in window)) {
            if (status) status.textContent = 'Tu navegador no soporta lectura automática de QR; pega el enlace abajo.';
            return;
        }
        try {
            qrCamStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
            video.srcObject = qrCamStream;
            video.style.display = 'block';
            if (stopBtn) stopBtn.style.display = 'inline-block';
            await video.play();
            const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
            if (status) status.textContent = 'Apunta la cámara al código QR de tu compañero...';
            qrScanTimer = setInterval(async () => {
                if (!qrCamStream || video.readyState < 2) return;
                try {
                    const codes = await detector.detect(video);
                    if (codes && codes.length && codes[0].rawValue) {
                        if (processQrText(codes[0].rawValue)) {
                            g.GuiaApp?.showToast('📷 QR leído correctamente');
                        }
                    }
                } catch (e) {}
            }, 350);
        } catch (err) {
            if (status) status.textContent = 'No se pudo abrir la cámara. Verifica permisos o pega el enlace abajo.';
        }
    }

    function tryImportSyncFromHash() {
        const m = window.location.hash.match(/^#sync=([A-Za-z0-9\-_]+)$/);
        if (!m) return false;
        try {
            let b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
            while (b64.length % 4) b64 += '=';
            const jsonStr = decodeURIComponent(escape(atob(b64)));
            const rawParsed = JSON.parse(jsonStr);
            const parsed = expandCompactQrPayload(rawParsed);
            if (history.replaceState) history.replaceState(null, '', '#L' + (parsed.activeLinea || 1));
            openBackupModal();
            showMergePreview(parsed);
            return true;
        } catch (e) {
            return false;
        }
    }

    function showMergePreview(parsed) {
        const { previewMergePackage, escapeHTML } = g.GuiaStore;
        const res = previewMergePackage(parsed);
        if (!res.valid) { alert(res.error); return; }
        pendingMergeData = parsed;
        const box = document.getElementById('mergePreviewBox');
        if (!box) return;
        const who = res.exportedBy ? `${escapeHTML(res.exportedBy.nombre)} (${res.fromLeader ? '👑 Líder' : 'Integrante'})` : 'Compañero';
        const incStudents = (parsed.data && parsed.data.students && parsed.data.students[String(res.ln)]) || [];
        const hasDeviceUser = !!g.GuiaStore.deviceUserOf(res.ln);
        const deviceSelHtml = (!hasDeviceUser && incStudents.length)
            ? `<div class="wiz-field" style="margin:8px 0;"><label for="mergeDeviceUserSel">📱 ¿Quién eres tú en este dispositivo?</label><select id="mergeDeviceUserSel">${incStudents.map(s => `<option value="${escapeHTML(s.id)}">${escapeHTML(s.nombre)} ${escapeHTML(s.apellido)}</option>`).join('')}</select></div>`
            : '';
        box.style.display = 'block';
        box.innerHTML =
            `<div class="merge-head"><strong>🔄 Vista previa de acoplamiento — Línea ${res.ln}</strong></div>` +
            `<p><strong>Enviado por:</strong> ${who}</p>` +
            `${res.sameProject ? '' : '<p class="merge-warn">⚠️ Este paquete parece pertenecer a otro proyecto distinto. Verifica antes de acoplar.</p>'}` +
            `<ul>` +
            `<li>Integrantes nuevos a agregar: <strong>${res.newStudentsCount}</strong></li>` +
            `<li>Aportes nuevos en lista de verificación: <strong>${res.newContribsCount}</strong></li>` +
            `<li>Actividades/avances del Gantt a actualizar: <strong>${res.updatedActsCount}</strong></li>` +
            `</ul>` +
            deviceSelHtml +
            `<p class="merge-note">Tu avance local y el de otros compañeros se conservarán sin solaparse.</p>` +
            `<div class="field-row" style="margin-top:8px;margin-bottom:0;">` +
            `<button type="button" class="mini-btn ok" data-action="confirm-merge">✅ Acoplar información</button>` +
            `<button type="button" class="mini-btn" data-action="cancel-merge">Cancelar</button>` +
            `</div>`;
    }

    function cancelMergePreview() {
        pendingMergeData = null;
        const box = document.getElementById('mergePreviewBox');
        if (box) { box.style.display = 'none'; box.innerHTML = ''; }
    }

    function previewMergeFromFile(file) {
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const parsed = JSON.parse(String(reader.result || '{}'));
                showMergePreview(parsed);
            } catch (err) {
                alert('No se pudo leer el archivo JSON del compañero.');
            }
        };
        reader.readAsText(file);
    }

    function renderAuditLog() {
        const box = document.getElementById('auditLogBox');
        if (!box) return;
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        const list = g.GuiaStore.auditOf(ln);
        const { escapeHTML } = g.GuiaStore;
        if (!list.length) {
            box.innerHTML = '<strong>📜 Bitácora de auditoría:</strong> <span>Sin movimientos registrados aún en esta línea.</span>';
            return;
        }
        box.innerHTML = `<strong>📜 Bitácora reciente (Línea ${ln}):</strong><ul>` +
            list.slice(0, 8).map(item => `<li><span class="audit-dt">${escapeHTML(item.at.slice(0, 16).replace('T', ' '))}</span> · <b>${escapeHTML(item.action)}</b> (${escapeHTML(item.actor)}): ${escapeHTML(item.detail)}</li>`).join('') +
            `</ul>`;
    }

    function renderRubric() {
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        document.getElementById('rubricModalLinea').textContent = ln;
        const body = document.getElementById('rubricBody');
        if (!body) return;
        const { rubricOf, escapeHTML } = g.GuiaStore;
        const r = rubricOf(ln);
        const criteria = [
            { k: 'pertinencia', lbl: '1. Pertinencia socio-comunitaria / institucional (0–20)' },
            { k: 'metodologia', lbl: '2. Rigor metodológico IAP (7 fases y participación) (0–20)' },
            { k: 'rigor', lbl: '3. Solución técnica telemática y artefactos (0–20)' },
            { k: 'sostenibilidad', lbl: '4. Sostenibilidad, apropiación y acuerdos de equipo (0–20)' },
            { k: 'documentacion', lbl: '5. Documentación, evidencias y defensa oral (0–20)' }
        ];
        const total = Object.values(r.scores || {}).reduce((a, b) => a + (Number(b) || 0), 0);
        body.innerHTML = `
            <div class="rubric-score-banner">Calificación estimada de predefensa: <strong id="rubricTotalBadge">${total} / 100 pts</strong></div>
            <div class="rubric-list">${criteria.map(c => `
                <div class="rubric-row">
                    <label for="rub_${c.k}">${c.lbl}</label>
                    <input type="number" id="rub_${c.k}" min="0" max="20" value="${Number(r.scores[c.k]) || 0}" data-rubric-score="${c.k}">
                </div>`).join('')}
            </div>
            <div class="wiz-field" style="margin-top:10px;"><label for="rubEvaluator">Tutor(a) / Jurado evaluador</label><input id="rubEvaluator" value="${escapeHTML(r.evaluator || '')}" placeholder="Nombre del docente o jurado"></div>
            <div class="wiz-field" style="margin-top:10px;"><label for="rubObs">Observaciones y recomendaciones de mejora</label><textarea id="rubObs" rows="3" placeholder="Anota fortalezas y correcciones antes de la defensa final...">${escapeHTML(r.observations || '')}</textarea></div>
            <div class="field-row" style="margin-top:12px;margin-bottom:0;">
                <button type="button" class="mini-btn ok" data-action="save-rubric">💾 Guardar evaluación</button>
            </div>`;
    }

    function saveRubricFromUI() {
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        const scores = {};
        let total = 0;
        document.querySelectorAll('[data-rubric-score]').forEach(inp => {
            const v = Math.max(0, Math.min(20, Number(inp.value) || 0));
            scores[inp.dataset.rubricScore] = v;
            total += v;
        });
        const evaluator = document.getElementById('rubEvaluator')?.value.trim() || '';
        const observations = document.getElementById('rubObs')?.value.trim() || '';
        g.GuiaStore.saveRubric(ln, { scores, evaluator, observations });
        g.GuiaStore.logAudit(ln, 'Rúbrica tutor', `Evaluación registrada: ${total}/100 pts.`, evaluator || 'Tutor');
        const badge = document.getElementById('rubricTotalBadge');
        if (badge) badge.textContent = `${total} / 100 pts`;
        g.GuiaApp?.showToast(`📝 Rúbrica guardada (${total}/100 pts)`);
    }

    function renderDefenseSlide() {
        const host = document.getElementById('defenseSlide');
        const cnt = document.getElementById('defenseCounter');
        if (!host) return;
        const ln = Number(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1) || 1;
        const { LINEAS_INFO, FASES } = g.GuiaData;
        const { getState, studentsOf, leaderOf, ensureGanttData, weightedGanttProgress, rubricOf, escapeHTML, K_ONBOARD, getActiveScenario } = g.GuiaStore;
        const info = LINEAS_INFO[ln - 1] || LINEAS_INFO[0];
        const esc = getActiveScenario(ln);
        const onbd = getState(K_ONBOARD, null);
        const list = studentsOf(ln);
        const leaderId = leaderOf(ln);
        const leader = list.find(s => s.id === leaderId);
        const acts = ensureGanttData(ln).activities || [];
        const ganttPct = weightedGanttProgress(acts);
        const rub = rubricOf(ln);
        const rubTotal = Object.values(rub.scores || {}).reduce((a, b) => a + (Number(b) || 0), 0);

        const titulo = (onbd && !onbd.skipped && Number(onbd.linea) === ln && onbd.titulo) ? onbd.titulo : info.nombre;
        const entidad = (onbd && !onbd.skipped && Number(onbd.linea) === ln && onbd.entidad) ? onbd.entidad : g.GuiaData.getDefaultEntityForScenario(ln, esc);
        const tutor = (onbd && !onbd.skipped && Number(onbd.linea) === ln && onbd.docente) ? onbd.docente : 'Por asignar';

        if (cnt) cnt.textContent = `Diapositiva ${defenseSlideIdx} de 5`;

        if (defenseSlideIdx === 1) {
            host.innerHTML = `<div class="def-cover"><span class="def-badge">Mención Telemática · Línea ${ln}</span>` +
                `<h2>${escapeHTML(titulo)}</h2>` +
                `<p class="def-sub">Escenario ${escapeHTML(esc)} · ${escapeHTML(entidad)}</p>` +
                `<div class="def-meta-grid">` +
                `<div><strong>Tutor(a):</strong> ${escapeHTML(tutor)}</div>` +
                `<div><strong>Líder de grupo:</strong> ${leader ? '👑 ' + escapeHTML(leader.nombre + ' ' + leader.apellido) : 'Por asignar'}</div>` +
                `<div><strong>Equipo:</strong> ${list.length ? list.map(s => escapeHTML(s.nombre + ' ' + s.apellido)).join(', ') : 'Sin registrar'}</div>` +
                `</div></div>`;
        } else if (defenseSlideIdx === 2) {
            const trees = Array.from(document.querySelectorAll('#linesContainer .arbol-fig')).slice(0, 2).map(el => el.outerHTML).join('');
            host.innerHTML = `<h3>2. Diagnóstico Participativo (Árbol de Problemas y Objetivos)</h3>` +
                (trees || `<p>Abre la Fase 1 de la línea activa para visualizar los árboles participativos del diagnóstico.</p>`);
        } else if (defenseSlideIdx === 3) {
            const svgs = Array.from(document.querySelectorAll('#linesContainer .artifact-card')).slice(0, 3).map(el => el.outerHTML).join('');
            host.innerHTML = `<h3>3. Artefactos Técnicos y Arquitectura Telemática</h3>` +
                `<div class="artifact-grid">${svgs || '<p>No hay artefactos SVG cargados en esta línea.</p>'}</div>`;
        } else if (defenseSlideIdx === 4) {
            host.innerHTML = `<h3>4. Cronograma Gantt y Acuerdos de Participación (${ganttPct}% global)</h3>` +
                `<div class="tbl-wrap"><table class="report-table"><thead><tr><th>Fase</th><th>Actividad</th><th>Tipo</th><th>Inicio</th><th>Fin</th><th>Días</th><th>Avance</th></tr></thead><tbody>` +
                acts.map(a => `<tr><td>F${a.fase}</td><td>${escapeHTML(a.nombre)}</td><td>${escapeHTML(a.participacion)}</td><td>${escapeHTML(a.inicio)}</td><td>${escapeHTML(a.fin)}</td><td>${a.dias} d</td><td><strong>${a.avance}%</strong></td></tr>`).join('') +
                `</tbody></table></div>`;
        } else {
            host.innerHTML = `<h3>5. Cumplimiento del Equipo y Predefensa</h3>` +
                `<p><strong>Calificación de predefensa (Rúbrica Tutor):</strong> ${rubTotal}/100 pts</p>` +
                (rub.observations ? `<p><strong>Observaciones del tutor:</strong> ${escapeHTML(rub.observations)}</p>` : '') +
                `<div class="tbl-wrap"><table class="report-table"><thead><tr><th>Fase</th><th>Avance Grupal</th></tr></thead><tbody>` +
                FASES.map((f, i) => {
                    const gs = g.GuiaStore.groupStats(ln, i + 1);
                    return `<tr><td>F${i + 1}. ${escapeHTML(f)}</td><td><strong>${gs.pct}%</strong> (${gs.done}/${gs.total} ítems)</td></tr>`;
                }).join('') +
                `</tbody></table></div>`;
        }
    }

    function stepDefenseSlide(delta) {
        defenseSlideIdx = Math.max(1, Math.min(5, defenseSlideIdx + delta));
        renderDefenseSlide();
    }

    function renderDiary() {
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        document.getElementById('diaryModalLinea').textContent = ln;
        const body = document.getElementById('diaryBody');
        if (!body) return;
        const { diaryOf, escapeHTML } = g.GuiaStore;
        const { FASES } = g.GuiaData;
        const list = diaryOf(ln);
        const today = new Date().toISOString().slice(0, 10);

        body.innerHTML = `
            <div class="diary-form-card">
                <div class="act-ed-grid">
                    <div class="wiz-field"><label for="dryFecha">Fecha</label><input id="dryFecha" type="date" value="${today}"></div>
                    <div class="wiz-field"><label for="dryTipo">Tipo de registro</label><select id="dryTipo">
                        <option value="Reunión de equipo">🤝 Reunión de equipo</option>
                        <option value="Actividad de campo">📍 Actividad de campo</option>
                        <option value="Asamblea / Mesa técnica">🏛️ Asamblea / Mesa técnica</option>
                        <option value="Prueba técnica">🔧 Prueba técnica</option>
                    </select></div>
                    <div class="wiz-field"><label for="dryFase">Fase</label><select id="dryFase">${FASES.map((n, i) => `<option value="${i + 1}">F${i + 1}. ${escapeHTML(n)}</option>`).join('')}</select></div>
                    <div class="wiz-field"><label for="dryLugar">Lugar</label><input id="dryLugar" placeholder="Ej. Sede Comunal / Laboratorio"></div>
                    <div class="wiz-field full">
                        <div class="diary-lbl-row">
                            <label for="dryDesc">Descripción de la reunión o actividad</label>
                            <button type="button" class="mini-btn voice-btn" data-action="diary-dictate" data-voice-target="dryDesc">🎤 Dictar por voz</button>
                        </div>
                        <textarea id="dryDesc" rows="3" placeholder="Describe lo realizado o dicta por voz..."></textarea>
                    </div>
                    <div class="wiz-field full">
                        <div class="diary-lbl-row">
                            <label for="dryAcuerdos">Acuerdos y observaciones</label>
                            <button type="button" class="mini-btn voice-btn" data-action="diary-dictate" data-voice-target="dryAcuerdos">🎤 Dictar por voz</button>
                        </div>
                        <textarea id="dryAcuerdos" rows="2" placeholder="Acuerdos, próximos pasos o dicta por voz..."></textarea>
                    </div>
                </div>
                <div class="field-row" style="margin-top:10px;margin-bottom:0;">
                    <button type="button" class="mini-btn ok" data-action="save-diary">💾 Guardar en Diario</button>
                </div>
            </div>
            <div class="diary-list">
                <h4>📚 Registros del Diario (${list.length})</h4>
                ${list.length ? list.map(e => `
                    <div class="diary-entry-card">
                        <div class="diary-entry-head">
                            <span><strong>${escapeHTML(e.tipo)}</strong> · F${e.fase} · ${escapeHTML(e.fecha)} ${e.lugar ? '· ' + escapeHTML(e.lugar) : ''}</span>
                            <button type="button" class="mini-btn danger" data-diary-del="${e.id}">✕</button>
                        </div>
                        <p class="diary-entry-desc">${escapeHTML(e.descripcion)}</p>
                        ${e.acuerdos ? `<p class="diary-entry-ac"><strong>Acuerdos:</strong> ${escapeHTML(e.acuerdos)}</p>` : ''}
                        <div class="diary-entry-meta">Registrado por: ${escapeHTML(e.autor || 'Equipo')}</div>
                    </div>`).join('') : '<p class="modal-note">Aún no hay registros en el Diario de Campo de esta línea.</p>'}
            </div>`;
    }

    function saveDiaryFromUI() {
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        const desc = document.getElementById('dryDesc')?.value.trim() || '';
        if (!desc) { alert('Ingresa o dicta la descripción de la actividad o reunión.'); return; }
        const { studentsOf, activeId, addDiaryEntry, logAudit } = g.GuiaStore;
        const stud = studentsOf(ln).find(s => s.id === activeId(ln));
        const autor = stud ? `${stud.nombre} ${stud.apellido}` : 'Equipo';
        const tipo = document.getElementById('dryTipo')?.value || 'Actividad de campo';
        const fase = Number(document.getElementById('dryFase')?.value) || 1;
        addDiaryEntry(ln, {
            fecha: document.getElementById('dryFecha')?.value || new Date().toISOString().slice(0, 10),
            tipo,
            fase,
            lugar: document.getElementById('dryLugar')?.value.trim() || '',
            descripcion: desc,
            acuerdos: document.getElementById('dryAcuerdos')?.value.trim() || '',
            autor
        });
        logAudit(ln, 'Diario de campo', `${tipo} (F${fase})`, autor);
        renderDiary();
        g.GuiaApp?.showToast('📓 Registro guardado en el Diario');
    }

    function deleteDiaryEntryUI(entryId) {
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        g.GuiaStore.deleteDiaryEntry(ln, entryId);
        renderDiary();
    }

    function toggleVoiceDictation(targetId, btn) {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) {
            alert('Tu navegador no soporta dictado por voz (Web Speech API). Prueba en Chrome o Edge.');
            return;
        }
        if (activeRecognition) {
            try { activeRecognition.stop(); } catch (e) {}
            if (activeVoiceBtn) {
                activeVoiceBtn.classList.remove('recording');
                activeVoiceBtn.textContent = '🎤 Dictar por voz';
            }
            const same = activeVoiceBtn === btn;
            activeRecognition = null;
            activeVoiceBtn = null;
            if (same) return;
        }

        const rec = new SR();
        rec.lang = 'es-VE';
        rec.interimResults = false;
        rec.continuous = true;
        activeRecognition = rec;
        activeVoiceBtn = btn;
        btn.classList.add('recording');
        btn.textContent = '⏹ Detener dictado';

        rec.onresult = (ev) => {
            const ta = document.getElementById(targetId);
            if (!ta) return;
            let text = '';
            for (let i = ev.resultIndex; i < ev.results.length; i++) {
                if (ev.results[i].isFinal) text += ev.results[i][0].transcript + ' ';
            }
            if (text.trim()) {
                ta.value = (ta.value ? ta.value.trimEnd() + ' ' : '') + text.trim();
            }
        };
        rec.onerror = () => {
            btn.classList.remove('recording');
            btn.textContent = '🎤 Dictar por voz';
            activeRecognition = null;
            activeVoiceBtn = null;
        };
        rec.onend = () => {
            btn.classList.remove('recording');
            btn.textContent = '🎤 Dictar por voz';
            activeRecognition = null;
            activeVoiceBtn = null;
        };
        rec.start();
    }

    function confirmMergeBackup() {
        if (!pendingMergeData) return;
        const devSel = document.getElementById('mergeDeviceUserSel');
        const chosenSid = devSel ? devSel.value : null;
        const res = g.GuiaStore.applyMergePackage(pendingMergeData);
        if (!res.valid) { alert(res.error || 'Error al acoplar.'); return; }
        if (chosenSid) g.GuiaStore.setDeviceUser(res.ln, chosenSid);
        cancelMergePreview();
        closeModal('backupModal');
        g.GuiaApp.selectLinea(Number(res.ln) || 1, true);
        g.GuiaApp.showToast(`🔄 Acoplado: +${res.newContribsCount} aportes y +${res.updatedActsCount} actividades`);
    }

    function importBackupJSON(file) {
        const { setState, K_ONBOARD, K_STUD, K_ACTIVE, K_CHECKS, K_GANTT, K_LEADER, K_CHECKS_META } = g.GuiaStore;
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const parsed = JSON.parse(String(reader.result || '{}'));
                if (!parsed || parsed.app !== 'GuiaTelematicaAdaptadaV3' || typeof parsed.data !== 'object') {
                    alert('El archivo seleccionado no es un respaldo válido de la Guía Telemática v3.');
                    return;
                }
                const d = parsed.data;
                if (d.onboarding && typeof d.onboarding === 'object') setState(K_ONBOARD, d.onboarding);
                if (d.students && typeof d.students === 'object') setState(K_STUD, d.students);
                if (d.activeStudent && typeof d.activeStudent === 'object') setState(K_ACTIVE, d.activeStudent);
                if (d.leader && typeof d.leader === 'object') setState(K_LEADER, d.leader);
                if (d.checks && typeof d.checks === 'object') setState(K_CHECKS, d.checks);
                if (d.audit && typeof d.audit === 'object') setState(g.GuiaStore.K_AUDIT, d.audit);
                if (d.rubric && typeof d.rubric === 'object') setState(g.GuiaStore.K_RUBRIC, d.rubric);
                if (d.diary && typeof d.diary === 'object') setState(g.GuiaStore.K_DIARY, d.diary);
                if (d.gantt && typeof d.gantt === 'object') setState(K_GANTT, d.gantt);

                const nextLine = Number((d.onboarding && d.onboarding.linea) || parsed.activeLinea || 1);
                closeModal('backupModal');
                g.GuiaWizard.closeWizard();
                g.GuiaApp.selectLinea((nextLine >= 1 && nextLine <= 8) ? nextLine : 1, true);
                g.GuiaApp.showToast('✅ Respaldo restaurado correctamente');
            } catch (err) {
                alert('No se pudo leer el archivo JSON de respaldo.');
            }
        };
        reader.readAsText(file);
    }

    function updatePwaStatusBadge() {
        const box = document.getElementById('pwaStatusBox');
        if (!box) return;
        const isHttp = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
        const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
        if (isStandalone) {
            box.innerHTML = '<strong>📱 Estado PWA:</strong> Ejecutándose como aplicación instalada con soporte offline.';
        } else if (isHttp && 'serviceWorker' in navigator) {
            box.innerHTML = '<strong>🌐 Estado PWA:</strong> Conectado vía web/HTTPS con caché offline activa (<code>sw.js</code>). Puedes instalarla como app desde el menú del navegador o el botón <em>Instalar App</em>.';
        } else {
            box.innerHTML = '<strong>📂 Modo archivo local:</strong> Abierto directamente desde tu equipo (<code>file:///</code>). Todas las funciones y el respaldo <code>.json</code> funcionan al 100%; para instalar como PWA offline ábrelo desde GitHub Pages o un servidor HTTPS.';
        }
    }

    g.GuiaModals = {
        openModal, closeModal, renderProjectBanner,
        openStudentModal, openGanttModal, openReportModal, openBackupModal, openRubricModal, openDefenseModal, openQrModal, openDiaryModal,
        renderStudents, registerStudentRecord, addStudent, removeStudent, setActiveStudent, setLeaderStudent,
        renderReport, printAdvanceReport, exportReportPDF,
        exportBackupJSON, shareSyncLink, tryImportSyncFromHash, importBackupJSON, previewMergeFromFile, confirmMergeBackup, cancelMergePreview,
        renderQrModal, downloadQrPng, copyQrLink, startQrCamera, stopQrCamera, processQrText,
        saveRubricFromUI, stepDefenseSlide, saveDiaryFromUI, deleteDiaryEntryUI, toggleVoiceDictation, updatePwaStatusBadge
    };
})(window);
