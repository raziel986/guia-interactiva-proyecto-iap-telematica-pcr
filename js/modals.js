(function (g) {
    'use strict';

    let reportChart = null;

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
        const { studentsOf, activeId, escapeHTML } = g.GuiaStore;
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        const list = studentsOf(ln), sid = activeId(ln);
        document.getElementById('studentModalLinea').textContent = ln;
        const body = document.getElementById('studentRows');
        if (!list.length) { body.innerHTML = '<tr><td colspan="5">Sin estudiantes registrados. Agrega hasta 5.</td></tr>'; return; }
        body.innerHTML = list.map(s =>
            `<tr class="${s.id === sid ? 'active-row' : ''}"><td>${escapeHTML(s.nombre)}</td><td>${escapeHTML(s.apellido)}</td><td>${escapeHTML(s.cedula || '-')}</td>` +
            `<td><button type="button" class="mini-btn ok" data-stud-act="activate" data-ln="${ln}" data-sid="${s.id}">${s.id === sid ? 'Activo ✓' : 'Activar'}</button></td>` +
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
        const { getState, setState, K_STUD, K_ACTIVE } = g.GuiaStore;
        const all = getState(K_STUD, {});
        all[String(ln)] = (all[String(ln)] || []).filter(s => s.id !== sid);
        setState(K_STUD, all);
        const active = getState(K_ACTIVE, {});
        if (active[String(ln)] === sid) active[String(ln)] = all[String(ln)][0] ? all[String(ln)][0].id : null;
        setState(K_ACTIVE, active);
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

    function reportHTML(ln) {
        const { studentsOf, getState, phaseStats, groupStats, checksOf, escapeHTML, K_ONBOARD } = g.GuiaStore;
        const { FASES, getChecklistItems } = g.GuiaData;
        const list = studentsOf(ln);
        const onbd = getState(K_ONBOARD, null);
        let headerMeta = '';
        if (onbd && !onbd.skipped && Number(onbd.linea) === Number(ln)) {
            headerMeta = `<p style="font-size:0.86rem;color:#334155;margin:4px 0 12px;"><strong>Proyecto:</strong> ${escapeHTML(onbd.titulo || '-')} · <strong>Contexto:</strong> ${escapeHTML(onbd.entidad || '-')} · <strong>Tutor:</strong> ${escapeHTML(onbd.docente || '-')}</p>`;
        }
        if (!list.length) {
            return `<h2>Reporte de avance — Línea ${ln}</h2>${headerMeta}<p>No hay estudiantes registrados en esta línea. Agrega al menos un estudiante en "Estudiantes" o en el "Asistente" para generar el reporte nominal.</p>`;
        }
        let h = `<h2>Reporte de avance — Línea ${ln}</h2>${headerMeta}<div class="tbl-wrap"><table class="report-table"><thead><tr><th>Estudiante</th><th>Cédula</th>${FASES.map((_, i) => `<th>F${i + 1}</th>`).join('')}<th>Global</th></tr></thead><tbody>`;
        list.forEach(s => {
            let totalDone = 0, totalAll = 0;
            const cells = FASES.map((_, i) => {
                const st = phaseStats(ln, i + 1, s.id);
                totalDone += st.done; totalAll += st.total;
                const pct = st.total ? Math.round(st.done / st.total * 100) : 0;
                return `<td>${pct}% (${st.done}/${st.total})</td>`;
            }).join('');
            const gp = totalAll ? Math.round(totalDone / totalAll * 100) : 0;
            h += `<tr><td>${escapeHTML(s.nombre)} ${escapeHTML(s.apellido)}</td><td>${escapeHTML(s.cedula || '-')}</td>${cells}<td><strong>${gp}%</strong></td></tr>`;
        });
        h += '</tbody></table></div><h3>Avance por fase (detalle de criterios)</h3>';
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

    function renderReport() {
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        const info = g.GuiaData.LINEAS_INFO[Number(ln) - 1] || g.GuiaData.LINEAS_INFO[0];
        document.getElementById('reportModalLinea').textContent = ln;
        const tag = document.getElementById('reportModalTag');
        if (tag) tag.textContent = `Línea ${ln} — ${info.nombre}`;
        const html = reportHTML(ln);
        document.getElementById('reportContent').innerHTML = html;
        document.getElementById('printReport').innerHTML = html;
        renderReportChart(ln);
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
        const { studentsOf, getState, phaseStats, groupStats, K_ONBOARD, getActiveScenario } = g.GuiaStore;
        const { LINEAS_INFO, FASES, getChecklistItems } = g.GuiaData;
        const ln = Number(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1) || 1;
        const info = LINEAS_INFO[ln - 1] || LINEAS_INFO[0];
        const esc = getActiveScenario(ln);
        const onbd = getState(K_ONBOARD, null);
        const list = studentsOf(ln);

        const doc = new jspdfNS.jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        let y = 16;
        const margin = 14;
        const maxW = 182;

        function ensureSpace(need) {
            if (y + need > 280) { doc.addPage(); y = 16; }
        }

        doc.setFillColor(15, 41, 74);
        doc.rect(0, 0, 210, 26, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(13);
        doc.text('REPORTE DE AVANCE IAP — PNFI EN TELEMÁTICA', margin, 11);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.text(`Línea ${ln}: ${info.nombre} · Escenario: ${esc}`, margin, 19);

        y = 34;
        doc.setTextColor(30, 41, 59);
        doc.setFontSize(10);
        const tituloProy = (onbd && !onbd.skipped && Number(onbd.linea) === ln && onbd.titulo) ? onbd.titulo : `${info.nombre} (Ejemplo modelo)`;
        const entidadProy = (onbd && !onbd.skipped && Number(onbd.linea) === ln && onbd.entidad) ? onbd.entidad : g.GuiaData.getDefaultEntityForScenario(ln, esc);
        const tutorProy = (onbd && !onbd.skipped && Number(onbd.linea) === ln && onbd.docente) ? onbd.docente : 'Por asignar';
        const linesMeta = doc.splitTextToSize(`Proyecto: ${tituloProy}\nContexto: ${entidadProy} | Tutor: ${tutorProy} | Fecha: ${new Date().toLocaleDateString('es-VE')}`, maxW);
        doc.text(linesMeta, margin, y);
        y += linesMeta.length * 5 + 4;

        // Incrustar grafico Chart.js si existe
        const canvas = document.getElementById('reportChartCanvas');
        if (canvas && canvas.width > 0) {
            try {
                const imgData = canvas.toDataURL('image/png', 1.0);
                ensureSpace(58);
                doc.addImage(imgData, 'PNG', margin, y, maxW, 52);
                y += 58;
            } catch (e) {}
        }

        // Resumen por estudiantes
        ensureSpace(20);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(0, 75, 141);
        doc.text('Equipo Investigador y Avance Global', margin, y);
        y += 6;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(30, 41, 59);
        if (!list.length) {
            doc.text('• Sin estudiantes registrados en esta línea.', margin, y);
            y += 6;
        } else {
            list.forEach(s => {
                let done = 0, tot = 0;
                const fStr = FASES.map((_, i) => {
                    const st = phaseStats(ln, i + 1, s.id);
                    done += st.done; tot += st.total;
                    return `F${i + 1}:${st.done}/${st.total}`;
                }).join(' ');
                const gp = tot ? Math.round(done / tot * 100) : 0;
                const rowTxt = doc.splitTextToSize(`• ${s.nombre} ${s.apellido} (${s.cedula || '-'}) — Global ${gp}% [${fStr}]`, maxW);
                ensureSpace(rowTxt.length * 5);
                doc.text(rowTxt, margin, y);
                y += rowTxt.length * 5 + 1;
            });
            y += 3;
        }

        // Detalle por fases y criterios
        FASES.forEach((fName, i) => {
            const fn = i + 1;
            const gs = groupStats(ln, fn);
            const items = getChecklistItems(ln, fn);
            ensureSpace(14);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(10.5);
            doc.setTextColor(15, 41, 74);
            doc.text(`Fase ${fn} — ${fName}: ${gs.done}/${gs.total} (${gs.pct}%)`, margin, y);
            y += 5;
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8.8);
            doc.setTextColor(51, 65, 85);
            items.forEach((it, idx) => {
                const lineTxt = doc.splitTextToSize(`${idx + 1}. ${it}`, maxW - 3);
                ensureSpace(lineTxt.length * 4.2 + 2);
                doc.text(lineTxt, margin + 2, y);
                y += lineTxt.length * 4.2 + 1.5;
            });
            y += 2;
        });

        doc.save(`reporte-iap-L${ln}-${new Date().toISOString().slice(0, 10)}.pdf`);
        g.GuiaApp.showToast('📄 Reporte PDF descargado');
    }

    function exportBackupJSON() {
        const { getState, K_ONBOARD, K_STUD, K_ACTIVE, K_CHECKS, K_GANTT } = g.GuiaStore;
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
        const { setState, K_ONBOARD, K_STUD, K_ACTIVE, K_CHECKS, K_GANTT } = g.GuiaStore;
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
        renderStudents, registerStudentRecord, addStudent, removeStudent, setActiveStudent,
        renderReport, printAdvanceReport, exportReportPDF, exportBackupJSON, importBackupJSON, updatePwaStatusBadge
    };
})(window);
