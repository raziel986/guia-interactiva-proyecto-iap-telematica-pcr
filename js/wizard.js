(function (g) {
    'use strict';

    let wizStep = 1;
    let wizDraft = {
        linea: 1,
        escenario: 'Comunitario',
        entidad: 'Consejo Comunal "Los Samanes"',
        ubicacion: 'Parroquia Los Samanes, Maracay, Edo. Aragua',
        titulo: '',
        docente: '',
        fechaInicio: '2026-02-01',
        semanas: 28
    };

    function openWizard(startStep) {
        const { getState, K_ONBOARD } = g.GuiaStore;
        const { LINEAS_INFO } = g.GuiaData;
        const activeLinea = g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1;
        const saved = getState(K_ONBOARD, null);
        if (saved && saved.linea) {
            wizDraft = Object.assign({}, wizDraft, saved);
        } else {
            const info = LINEAS_INFO[activeLinea - 1];
            wizDraft.linea = activeLinea;
            wizDraft.escenario = info.esc;
            wizDraft.entidad = info.lugar;
        }
        wizStep = startStep || 1;
        renderWizardStep();
        document.getElementById('wizardOverlay').classList.add('open');
    }

    function closeWizard() { document.getElementById('wizardOverlay').classList.remove('open'); }

    function skipWizard() {
        const { getState, setState, K_ONBOARD } = g.GuiaStore;
        const activeLinea = g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1;
        const prev = getState(K_ONBOARD, {});
        setState(K_ONBOARD, Object.assign({}, prev, { completado: true, skipped: true, linea: prev.linea || activeLinea }));
        closeWizard();
        g.GuiaModals.renderProjectBanner();
    }

    function saveDraftFromCurrentStep() {
        if (wizStep === 2) {
            const ent = document.getElementById('wizEntidad');
            const ubi = document.getElementById('wizUbicacion');
            if (ent) wizDraft.entidad = ent.value.trim();
            if (ubi) wizDraft.ubicacion = ubi.value.trim();
        } else if (wizStep === 4) {
            const tit = document.getElementById('wizTitulo');
            const doc = document.getElementById('wizDocente');
            const fec = document.getElementById('wizFecha');
            const sem = document.getElementById('wizSemanas');
            if (tit) wizDraft.titulo = tit.value.trim();
            if (doc) wizDraft.docente = doc.value.trim();
            if (fec) wizDraft.fechaInicio = fec.value;
            if (sem) wizDraft.semanas = Math.max(12, Math.min(48, Number(sem.value) || 28));
        }
    }

    function renderWizardStep() {
        const { escapeHTML, studentsOf } = g.GuiaStore;
        const { LINEAS_INFO } = g.GuiaData;
        const body = document.getElementById('wizardContent');
        const counter = document.getElementById('wizStepCounter');
        const prevBtn = document.getElementById('wizBtnPrev');
        const nextBtn = document.getElementById('wizBtnNext');

        document.querySelectorAll('#wizardStepsBar .wizard-step').forEach(el => {
            const s = Number(el.dataset.wizStep);
            el.classList.toggle('active', s === wizStep);
            el.classList.toggle('done', s < wizStep);
        });
        counter.textContent = `Paso ${wizStep} de 5`;
        prevBtn.disabled = (wizStep === 1);
        nextBtn.textContent = wizStep === 5 ? '🚀 Comenzar proyecto' : 'Siguiente →';
        nextBtn.className = wizStep === 5 ? 'wiz-btn-finish' : 'wiz-btn-next';

        if (wizStep === 1) {
            body.innerHTML = `<h3>Paso 1: Elige tu Línea de Investigación en Telemática</h3>
                <p class="wizard-sub">Cada línea abre su proyecto modelo adaptado, sus artefactos técnicos SVG y su lista de verificación.</p>
                <div class="wiz-grid">${LINEAS_INFO.map(l => `
                    <button type="button" class="wiz-opt ${wizDraft.linea === l.id ? 'selected' : ''}" data-wiz-linea="${l.id}">
                        <strong>Línea ${l.id} · ${escapeHTML(l.nombre)}</strong>
                        <span>${l.esc === 'Comunitario' ? '🏘️' : '🏫'} ${escapeHTML(l.esc)} · ${escapeHTML(l.lugar)}</span>
                    </button>`).join('')}</div>`;
        } else if (wizStep === 2) {
            body.innerHTML = `<h3>Paso 2: Escenario y Contexto de Aplicación</h3>
                <p class="wizard-sub">Indica si ejecutarás la IAP en una comunidad organizada o en una institución.</p>
                <div class="wiz-grid" style="margin-bottom:14px;">
                    <button type="button" class="wiz-opt ${wizDraft.escenario === 'Comunitario' ? 'selected' : ''}" data-wiz-esc="Comunitario">
                        <strong>🏘️ Escenario Comunitario</strong><span>Consejo comunal, UPC, mesa técnica o comité vecinal</span></button>
                    <button type="button" class="wiz-opt ${wizDraft.escenario === 'Institucional' ? 'selected' : ''}" data-wiz-esc="Institucional">
                        <strong>🏫 Escenario Institucional</strong><span>Escuela técnica, liceo, CDI, alcaldía o ente público</span></button>
                </div>
                <div class="wiz-form">
                    <div class="wiz-field"><label for="wizEntidad">Nombre de la comunidad o institución</label><input id="wizEntidad" value="${escapeHTML(wizDraft.entidad)}" placeholder="Ej. Consejo Comunal Los Samanes"></div>
                    <div class="wiz-field"><label for="wizUbicacion">Ubicación (parroquia, municipio, estado)</label><input id="wizUbicacion" value="${escapeHTML(wizDraft.ubicacion)}" placeholder="Ej. Parroquia Los Samanes, Maracay, Aragua"></div>
                </div>`;
        } else if (wizStep === 3) {
            const list = studentsOf(wizDraft.linea);
            body.innerHTML = `<h3>Paso 3: Equipo Investigador — Línea ${wizDraft.linea} (máx. 5)</h3>
                <p class="wizard-sub">Registra a los integrantes del proyecto para llevar su avance individual y reporte nominal.</p>
                <div class="field-row">
                    <input id="wizStudNombre" placeholder="Nombre"><input id="wizStudApellido" placeholder="Apellido"><input id="wizStudCedula" placeholder="Cédula">
                    <button type="button" class="mini-btn ok" data-action="wiz-add-student">+ Agregar</button>
                </div>
                <div class="tbl-wrap"><table class="student-table"><thead><tr><th>Nombre</th><th>Apellido</th><th>Cédula</th><th>Acción</th></tr></thead><tbody>
                ${list.length ? list.map(s => `<tr><td>${escapeHTML(s.nombre)}</td><td>${escapeHTML(s.apellido)}</td><td>${escapeHTML(s.cedula || '-')}</td><td><button type="button" class="mini-btn danger" data-wiz-rm-stud="${s.id}">Quitar</button></td></tr>`).join('') : '<tr><td colspan="4">Aún no hay integrantes registrados (opcional, puedes agregarlos ahora o luego en "Estudiantes").</td></tr>'}
                </tbody></table></div>`;
        } else if (wizStep === 4) {
            const info = LINEAS_INFO[wizDraft.linea - 1];
            body.innerHTML = `<h3>Paso 4: Datos del Proyecto y Horizonte Temporal</h3>
                <p class="wizard-sub">Estos datos se mostrarán en tu panel superior y en la cabecera de tu reporte de avance.</p>
                <div class="wiz-form">
                    <div class="wiz-field full"><label for="wizTitulo">Título tentativo del proyecto</label><input id="wizTitulo" value="${escapeHTML(wizDraft.titulo)}" placeholder="Ej. Sistema web libre para ${escapeHTML(wizDraft.entidad || info.lugar)}"></div>
                    <div class="wiz-field"><label for="wizDocente">Tutor(a) o docente asesor(a)</label><input id="wizDocente" value="${escapeHTML(wizDraft.docente)}" placeholder="Ej. Licdo. Carlos Noguera"></div>
                    <div class="wiz-field"><label for="wizFecha">Fecha de inicio</label><input id="wizFecha" type="date" value="${escapeHTML(wizDraft.fechaInicio)}"></div>
                    <div class="wiz-field"><label for="wizSemanas">Duración total estimada (semanas)</label><input id="wizSemanas" type="number" min="12" max="48" value="${Number(wizDraft.semanas) || 28}"></div>
                </div>`;
        } else if (wizStep === 5) {
            const info = LINEAS_INFO[wizDraft.linea - 1];
            const list = studentsOf(wizDraft.linea);
            const tituloShow = wizDraft.titulo || `Proyecto IAP — ${info.nombre}`;
            body.innerHTML = `<h3>Paso 5: Confirmar Configuración del Proyecto</h3>
                <p class="wizard-sub">Revisa tu resumen. Al confirmar se activará la Línea ${wizDraft.linea} y podrás editar estos datos cuando quieras.</p>
                <div class="wiz-summary">
                    <p><strong>Línea seleccionada:</strong> Línea ${wizDraft.linea} — ${escapeHTML(info.nombre)}</p>
                    <p><strong>Escenario y contexto:</strong> ${escapeHTML(wizDraft.escenario)} · ${escapeHTML(wizDraft.entidad || info.lugar)} (${escapeHTML(wizDraft.ubicacion)})</p>
                    <p><strong>Título tentativo:</strong> ${escapeHTML(tituloShow)}</p>
                    <p><strong>Tutor / Fecha / Duración:</strong> ${escapeHTML(wizDraft.docente || 'Por definir')} · Inicio: ${escapeHTML(wizDraft.fechaInicio)} · ${Number(wizDraft.semanas) || 28} semanas</p>
                    <p><strong>Equipo (${list.length}/5):</strong> ${list.length ? list.map(s => escapeHTML(s.nombre + ' ' + s.apellido)).join(', ') : 'Sin integrantes registrados aún'}</p>
                </div>`;
        }
        body.scrollTop = 0;
    }

    function finishWizard() {
        const { setState, getState, K_ONBOARD, K_GANTT } = g.GuiaStore;
        const { LINEAS_INFO } = g.GuiaData;
        saveDraftFromCurrentStep();
        const info = LINEAS_INFO[wizDraft.linea - 1];
        const finalData = Object.assign({}, wizDraft, {
            completado: true,
            skipped: false,
            titulo: wizDraft.titulo || `Proyecto IAP — ${info.nombre}`,
            entidad: wizDraft.entidad || info.lugar
        });
        setState(K_ONBOARD, finalData);

        const allGantt = getState(K_GANTT, {});
        if (!allGantt[String(finalData.linea)]) {
            const wPerPhase = Math.max(2, Math.round((Number(finalData.semanas) || 28) / 7));
            const obj = {};
            for (let f = 1; f <= 7; f++) obj['F' + f] = { start: (f - 1) * wPerPhase, weeks: wPerPhase };
            allGantt[String(finalData.linea)] = obj;
            setState(K_GANTT, allGantt);
        }

        closeWizard();
        g.GuiaApp.selectLinea(finalData.linea, true);
        g.GuiaApp.showToast('🎓 Proyecto configurado correctamente');
    }

    g.GuiaWizard = {
        getStep: () => wizStep,
        setStep: (s) => { wizStep = s; },
        getDraft: () => wizDraft,
        openWizard, closeWizard, skipWizard, saveDraftFromCurrentStep, renderWizardStep, finishWizard
    };
})(window);

