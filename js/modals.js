(function (g) {
    'use strict';

    let reportChart = null;
    let reportTeamChart = null;

    function openModal(id) {
        g.GuiaStore.migrateState();
        const modal = document.getElementById(id);
        if (modal) modal.classList.add('open');
    }
    function closeModal(id) { document.getElementById(id)?.classList.remove('open'); }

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
    function openGanttModal() { g.GuiaGantt.renderGantt(); openModal('ganttModal'); }
    function openReportModal() { renderReport(); openModal('reportModal'); }
    function openBackupModal() { updatePwaStatusBadge(); openModal('backupModal'); }

    function renderStudents() {
        const { studentsOf, activeId, leaderOf, escapeHTML } = g.GuiaStore;
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        const list = studentsOf(ln), sid = activeId(ln), lid = leaderOf(ln);
        document.getElementById('studentModalLinea').textContent = ln;
        const body = document.getElementById('studentRows');
        if (!list.length) { body.innerHTML = '<tr><td colspan="6">Sin estudiantes registrados. Agrega hasta 5.</td></tr>'; return; }
        body.innerHTML = list.map(s =>
            `<tr class="${s.id === sid ? 'active-row' : ''}"><td>${escapeHTML(s.nombre)}</td><td>${escapeHTML(s.apellido)}</td><td>${escapeHTML(s.cedula || '-')}</td>` +
            `<td><button type="button" class="mini-btn ok" data-stud-act="activate" data-ln="${ln}" data-sid="${s.id}">${s.id === sid ? 'Activo ✓' : 'Activar'}</button></td>` +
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
        const { getState, setState, K_ACTIVE } = g.GuiaStore;
        const active = getState(K_ACTIVE, {});
        active[String(ln)] = sid;
        setState(K_ACTIVE, active);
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
        FASES.forEach((f, i) => {
            const fn = i + 1, gs = groupStats(ln, fn);
            const items = getChecklistItems(ln, fn);
            h += `<p><strong>F${fn} — ${f}:</strong> ${gs.done}/${gs.total} (${gs.pct}%)</p><ul>`;
            items.forEach((it, idx) => {
                const chkId = `chk_L${ln}_F${fn}_${idx + 1}`;
                const marks = list.map(s => `${escapeHTML(s.apellido)}: ${checksOf(ln, s.id)[chkId] ? '✓' : '—'}`).join(' &nbsp;|&nbsp; ');
                h += `<li>${escapeHTML(it)} <em>(${marks})</em></li>`;
            });
            h += '</ul>';
        });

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
        doc.text('REPORTE DE AVANCE Y CRONOGRAMA IAP — PNFI TELEMÁTICA', margin, 11);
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
                const lineTxt = doc.splitTextToSize(`${idx + 1}. ${it}`, maxW - 3);
                ensureSpace(lineTxt.length * 3.8 + 1.5);
                doc.text(lineTxt, margin + 2, y);
                y += lineTxt.length * 3.8 + 1.2;
            });
            y += 1.5;
        });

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

    function exportBackupJSON() {
        const { getState, K_ONBOARD, K_STUD, K_ACTIVE, K_CHECKS, K_GANTT, K_LEADER } = g.GuiaStore;
        const activeLinea = g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1;
        const payload = {
            app: 'GuiaTelematicaAdaptadaV3',
            version: 3,
            exportedAt: new Date().toISOString(),
            activeLinea,
            data: {
                onboarding: getState(K_ONBOARD, null),
                students: getState(K_STUD, {}),
                activeStudent: getState(K_ACTIVE, {}),
                leader: getState(K_LEADER, {}),
                checks: getState(K_CHECKS, {}),
                gantt: getState(K_GANTT, {})
            }
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `respaldo-telematica-L${activeLinea}-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 200);
        g.GuiaApp.showToast('💾 Respaldo JSON descargado');
    }

    function importBackupJSON(file) {
        const { setState, K_ONBOARD, K_STUD, K_ACTIVE, K_CHECKS, K_GANTT, K_LEADER } = g.GuiaStore;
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
        openStudentModal, openGanttModal, openReportModal, openBackupModal,
        renderStudents, registerStudentRecord, addStudent, removeStudent, setActiveStudent, setLeaderStudent,
        renderReport, printAdvanceReport, exportReportPDF, exportBackupJSON, importBackupJSON, updatePwaStatusBadge
    };
})(window);
