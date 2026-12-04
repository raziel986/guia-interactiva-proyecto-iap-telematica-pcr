(function (g) {
    'use strict';

    let wizStep = 1;
    let wizErrorMsg = '';
    let wizInvalidIds = [];
    let wizDraft = {
        linea: 1,
        escenario: 'Comunitario',
        entidad: '',
        ubicacion: '',
        titulo: '',
        docente: '',
        fechaInicio: '2026-02-01',
        semanas: 28
    };

    function isWizardMandatory() {
        const { getState, K_ONBOARD } = g.GuiaStore;
        const saved = getState(K_ONBOARD, null);
        return !(saved && saved.completado && !saved.skipped);
    }

    function updateSkipButton() {
        const btn = document.querySelector('#wizardOverlay .wizard-skip');
        if (!btn) return;
        if (isWizardMandatory()) {
            btn.style.display = 'none';
        } else {
            btn.style.display = '';
            btn.textContent = 'Cerrar ✕';
        }
    }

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
        wizErrorMsg = '';
        wizInvalidIds = [];
        updateSkipButton();
        renderWizardStep();
        document.getElementById('wizardOverlay').classList.add('open');
    }

    function closeWizard() {
        if (isWizardMandatory()) return;
        document.getElementById('wizardOverlay').classList.remove('open');
    }

    function skipWizard() {
        if (isWizardMandatory()) {
            wizErrorMsg = 'Debes completar todos los pasos obligatorios del asistente para iniciar tu proyecto.';
            renderWizardStep();
            return;
        }
        closeWizard();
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

    function validateStep(step) {
        const { studentsOf } = g.GuiaStore;
        wizErrorMsg = '';
        wizInvalidIds = [];

        if (step === 2) {
            if (!wizDraft.entidad) wizInvalidIds.push('wizEntidad');
            if (!wizDraft.ubicacion) wizInvalidIds.push('wizUbicacion');
            if (wizInvalidIds.length) {
                wizErrorMsg = 'Completa el nombre de la comunidad/institución y su ubicación para continuar.';
                return false;
            }
        } else if (step === 3) {
            const list = studentsOf(wizDraft.linea);
            if (!list.length) {
                wizInvalidIds.push('wizStudNombre', 'wizStudApellido');
                wizErrorMsg = 'Registra al menos 1 integrante del equipo investigador (botón "+ Agregar") para continuar.';
                return false;
            }
        } else if (step === 4) {
            if (!wizDraft.titulo) wizInvalidIds.push('wizTitulo');
            if (!wizDraft.docente) wizInvalidIds.push('wizDocente');
            if (!wizDraft.fechaInicio) wizInvalidIds.push('wizFecha');
            if (wizInvalidIds.length) {
                wizErrorMsg = 'Completa el título del proyecto, el tutor(a) y la fecha de inicio para continuar.';
                return false;
            }
        }
        return true;
    }

    function goToStep(targetStep) {
        const target = Math.max(1, Math.min(5, Number(targetStep) || 1));
        saveDraftFromCurrentStep();
        if (target > wizStep) {
            for (let s = wizStep; s < target; s++) {
                if (!validateStep(s)) {
                    wizStep = s;
                    renderWizardStep();
                    return false;
                }
            }
        }
        wizErrorMsg = '';
        wizInvalidIds = [];
        wizStep = target;
        renderWizardStep();
        return true;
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

        const errHtml = wizErrorMsg ? `<div class="wiz-error" role="alert">⚠️ ${escapeHTML(wizErrorMsg)}</div>` : '';
        const inv = (id) => wizInvalidIds.includes(id) ? 'wiz-invalid' : '';

        if (wizStep === 1) {
            body.innerHTML = `<h3>Paso 1: Elige tu Línea de Investigación en Telemática</h3>
                <p class="wizard-sub">Cada línea abre su proyecto modelo adaptado, sus artefactos técnicos SVG y su lista de verificación.</p>
                ${errHtml}
                <div class="wiz-grid">${LINEAS_INFO.map(l => `
                    <button type="button" class="wiz-opt ${wizDraft.linea === l.id ? 'selected' : ''}" data-wiz-linea="${l.id}">
                        <strong>Línea ${l.id} · ${escapeHTML(l.nombre)}</strong>
                        <span>${l.esc === 'Comunitario' ? '🏘️' : '🏫'} ${escapeHTML(l.esc)} · ${escapeHTML(l.lugar)}</span>
                        <span style="margin-top:4px;color:#334155;">${escapeHTML(l.descripcion || '')}</span>
                        <span style="margin-top:3px;color:#0f766e;"><strong>Alcance:</strong> ${escapeHTML(l.alcance || '')}</span>
                    </button>`).join('')}</div>`;
        } else if (wizStep === 2) {
            body.innerHTML = `<h3>Paso 2: Escenario y Contexto de Aplicación</h3>
                <p class="wizard-sub">Indica si ejecutarás la IAP en una comunidad organizada o en una institución.</p>
                ${errHtml}
                <div class="wiz-grid" style="margin-bottom:14px;">
                    <button type="button" class="wiz-opt ${wizDraft.escenario === 'Comunitario' ? 'selected' : ''}" data-wiz-esc="Comunitario">
                        <strong>🏘️ Escenario Comunitario</strong><span>Consejo comunal, UPC, mesa técnica o comité vecinal</span></button>
                    <button type="button" class="wiz-opt ${wizDraft.escenario === 'Institucional' ? 'selected' : ''}" data-wiz-esc="Institucional">
                        <strong>🏫 Escenario Institucional</strong><span>Escuela técnica, liceo, CDI, alcaldía o ente público</span></button>
                </div>
                <div class="wiz-form">
                    <div class="wiz-field"><label for="wizEntidad">Nombre de la comunidad o institución <span class="wiz-req">*</span></label><input id="wizEntidad" class="${inv('wizEntidad')}" value="${escapeHTML(wizDraft.entidad)}" placeholder="Ej. Consejo Comunal Los Samanes" required></div>
                    <div class="wiz-field"><label for="wizUbicacion">Ubicación (parroquia, municipio, estado) <span class="wiz-req">*</span></label><input id="wizUbicacion" class="${inv('wizUbicacion')}" value="${escapeHTML(wizDraft.ubicacion)}" placeholder="Ej. Coro, estado Falcón" required></div>
                </div>`;
        } else if (wizStep === 3) {
            const list = studentsOf(wizDraft.linea);
            const leaderId = g.GuiaStore.leaderOf(wizDraft.linea);
            body.innerHTML = `<h3>Paso 3: Equipo Investigador — Línea ${wizDraft.linea} (mín. 1, máx. 5)</h3>
                <p class="wizard-sub">Registra a los integrantes del proyecto y designa al <strong>Líder de grupo</strong> (quien coordinará los acuerdos de participación en el Gantt).</p>
                ${errHtml}
                <div class="field-row">
                    <input id="wizStudNombre" class="${inv('wizStudNombre')}" placeholder="Nombre *"><input id="wizStudApellido" class="${inv('wizStudApellido')}" placeholder="Apellido *"><input id="wizStudCedula" placeholder="Cédula">
                    <button type="button" class="mini-btn ok" data-action="wiz-add-student">+ Agregar</button>
                </div>
                <div class="tbl-wrap"><table class="student-table"><thead><tr><th>Nombre</th><th>Apellido</th><th>Cédula</th><th>Líder</th><th>Acción</th></tr></thead><tbody>
                ${list.length ? list.map(s => `<tr class="${s.id === leaderId ? 'leader-row' : ''}"><td>${escapeHTML(s.nombre)}</td><td>${escapeHTML(s.apellido)}</td><td>${escapeHTML(s.cedula || '-')}</td><td><button type="button" class="mini-btn ${s.id === leaderId ? 'leader-on' : ''}" data-wiz-leader="${s.id}">${s.id === leaderId ? '👑 Líder' : 'Hacer líder'}</button></td><td><button type="button" class="mini-btn danger" data-wiz-rm-stud="${s.id}">Quitar</button></td></tr>`).join('') : '<tr><td colspan="5">Aún no hay integrantes registrados. Agrega al menos 1 integrante para continuar.</td></tr>'}
                </tbody></table></div>`;
        } else if (wizStep === 4) {
            const info = LINEAS_INFO[wizDraft.linea - 1];
            body.innerHTML = `<h3>Paso 4: Datos del Proyecto y Horizonte Temporal</h3>
                <p class="wizard-sub">Estos datos obligatorios se mostrarán en tu panel superior y en la cabecera de tu reporte de avance.</p>
                ${errHtml}
                <div class="wiz-form">
                    <div class="wiz-field full"><label for="wizTitulo">Título tentativo del proyecto <span class="wiz-req">*</span></label><input id="wizTitulo" class="${inv('wizTitulo')}" value="${escapeHTML(wizDraft.titulo)}" placeholder="Ej. Sistema web libre para ${escapeHTML(wizDraft.entidad || info.lugar)}" required></div>
                    <div class="wiz-field"><label for="wizDocente">Tutor(a) o docente asesor(a) <span class="wiz-req">*</span></label><input id="wizDocente" class="${inv('wizDocente')}" value="${escapeHTML(wizDraft.docente)}" placeholder="Ej. Licdo. Carlos Noguera" required></div>
                    <div class="wiz-field"><label for="wizFecha">Fecha de inicio <span class="wiz-req">*</span></label><input id="wizFecha" class="${inv('wizFecha')}" type="date" value="${escapeHTML(wizDraft.fechaInicio)}" required></div>
                    <div class="wiz-field"><label for="wizSemanas">Duración total estimada (semanas)</label><input id="wizSemanas" type="number" min="12" max="48" value="${Number(wizDraft.semanas) || 28}"></div>
                </div>`;
        } else if (wizStep === 5) {
            const info = LINEAS_INFO[wizDraft.linea - 1];
            const list = studentsOf(wizDraft.linea);
            const leaderId = g.GuiaStore.leaderOf(wizDraft.linea);
            const leader = list.find(s => s.id === leaderId);
            const tituloShow = wizDraft.titulo || `Proyecto IAP — ${info.nombre}`;
            body.innerHTML = `<h3>Paso 5: Confirmar Configuración del Proyecto</h3>
                <p class="wizard-sub">Revisa tu resumen. Al confirmar se activará la Línea ${wizDraft.linea} y podrás editar estos datos cuando quieras.</p>
                ${errHtml}
                <div class="wiz-summary">
                    <p><strong>Línea seleccionada:</strong> Línea ${wizDraft.linea} — ${escapeHTML(info.nombre)}</p>
                    <p><strong>Escenario y contexto:</strong> ${escapeHTML(wizDraft.escenario)} · ${escapeHTML(wizDraft.entidad || info.lugar)} (${escapeHTML(wizDraft.ubicacion)})</p>
                    <p><strong>Título tentativo:</strong> ${escapeHTML(tituloShow)}</p>
                    <p><strong>Tutor / Fecha / Duración:</strong> ${escapeHTML(wizDraft.docente || 'Por definir')} · Inicio: ${escapeHTML(wizDraft.fechaInicio)} · ${Number(wizDraft.semanas) || 28} semanas</p>
                    <p><strong>Líder de grupo:</strong> ${leader ? '👑 ' + escapeHTML(leader.nombre + ' ' + leader.apellido) : 'Por definir'}</p>
                    <p><strong>Equipo (${list.length}/5):</strong> ${list.length ? list.map(s => escapeHTML(s.nombre + ' ' + s.apellido)).join(', ') : 'Sin integrantes registrados aún'}</p>
                </div>`;
        }
        body.scrollTop = 0;
    }

    function finishWizard() {
        const { setState, getState, K_ONBOARD, K_GANTT } = g.GuiaStore;
        const { LINEAS_INFO } = g.GuiaData;
        saveDraftFromCurrentStep();
        for (const s of [2, 3, 4]) {
            if (!validateStep(s)) {
                wizStep = s;
                renderWizardStep();
                return;
            }
        }
        const info = LINEAS_INFO[wizDraft.linea - 1];
        const finalData = Object.assign({}, wizDraft, {
            completado: true,
            skipped: false,
            titulo: wizDraft.titulo,
            entidad: wizDraft.entidad || info.lugar
        });
        setState(K_ONBOARD, finalData);

        g.GuiaStore.ensureGanttData(finalData.linea);

        document.getElementById('wizardOverlay').classList.remove('open');
        g.GuiaApp.selectLinea(finalData.linea, true, () => {
            setTimeout(() => g.GuiaTour?.maybeStartFirstUseTour?.(), 450);
        });
        g.GuiaApp.showToast('🎓 Proyecto configurado correctamente');
    }

    g.GuiaWizard = {
        getStep: () => wizStep,
        setStep: (s) => { wizStep = s; },
        getDraft: () => wizDraft,
        clearError: () => { wizErrorMsg = ''; wizInvalidIds = []; },
        openWizard, closeWizard, skipWizard, saveDraftFromCurrentStep, validateStep, goToStep, renderWizardStep, finishWizard
    };
})(window);

