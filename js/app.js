(function (g) {
    'use strict';

    let activeLinea = 1;
    let todasAbiertas = false;
    let deferredInstallPrompt = null;

    function showToast(msg) {
        const t = document.getElementById('toast');
        if (!t) return;
        t.textContent = msg;
        t.classList.add('show');
        setTimeout(() => t.classList.remove('show'), 2200);
    }

    function updateProgressUI(ln) {
        const { activeId, phaseStats, groupStats } = g.GuiaStore;
        for (let f = 1; f <= 7; f++) {
            const st = phaseStats(ln, f, activeId(ln));
            const gr = groupStats(ln, f);
            const cntEl = document.getElementById(`chkCount_L${ln}_F${f}`);
            const pillEl = document.getElementById(`fasePill_L${ln}_F${f}`);
            const qpPct = document.getElementById(`qpPct_L${ln}_F${f}`);
            const qpPill = document.getElementById(`qpPill_L${ln}_F${f}`);
            if (cntEl) cntEl.textContent = `${st.done}/${st.total} completados`;
            if (pillEl) pillEl.textContent = `${st.done}/${st.total} ✓ (${gr.pct}%)`;
            if (qpPct) qpPct.textContent = `${gr.pct}%`;
            if (qpPill) qpPill.classList.toggle('done', gr.pct === 100);
        }
        if (Number(ln) === Number(activeLinea)) g.GuiaModals.renderProjectBanner();
    }

    function applyChecksForActive(ln) {
        const { activeId, checksOf } = g.GuiaStore;
        const saved = checksOf(ln, activeId(ln));
        if (Number(ln) === activeLinea) {
            document.querySelectorAll(`input[data-line="${ln}"]`).forEach(cb => {
                cb.checked = !!saved[cb.id];
            });
        }
        updateProgressUI(ln);
    }

    function onCheckChange(ln, fnum, changedId) {
        const { activeId, checksOf, saveChecks, toggleCheckContributor } = g.GuiaStore;
        const sid = activeId(ln);
        const saved = checksOf(ln, sid);
        document.querySelectorAll(`input[data-line="${ln}"][data-fase="${fnum}"]`).forEach(cb => {
            saved[cb.id] = cb.checked;
            if (changedId && cb.id === changedId && sid !== 'default') {
                toggleCheckContributor(ln, cb.id, fnum, sid, cb.checked);
            }
        });
        saveChecks(ln, sid, saved);
        if (changedId) g.GuiaHydrate?.refreshChecklists?.(ln);
        else updateProgressUI(ln);
    }

    function selectLinea(num, skipScroll, onDone) {
        activeLinea = Number(num) || 1;
        g.GuiaHydrate.mountLinea(activeLinea, () => {
            g.GuiaHydrate.clearSearch();
            todasAbiertas = false;
            const btnExp = document.getElementById('btnExpandir');
            if (btnExp) btnExp.textContent = '📖 Expandir todas las fases';
            if (history.replaceState) history.replaceState(null, '', '#L' + activeLinea);
            applyChecksForActive(activeLinea);
            g.GuiaModals.renderProjectBanner();
            if (!skipScroll) {
                const target = document.getElementById('linea' + activeLinea);
                if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
            if (typeof onDone === 'function') onDone();
        });
    }

    function jumpToFase(ln, fnum) {
        const openIt = () => {
            const el = document.getElementById('fase' + fnum + '_L' + ln);
            if (!el) return;
            el.classList.add('open');
            const hdr = el.querySelector('.fase-header');
            if (hdr) hdr.setAttribute('aria-expanded', 'true');
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        };
        if (activeLinea !== ln) selectLinea(ln, true, openIt);
        else openIt();
    }

    function toggleTodas() {
        todasAbiertas = !todasAbiertas;
        const panel = document.getElementById('lineaPanel' + activeLinea);
        if (!panel) return;
        panel.querySelectorAll('.fase').forEach(f => {
            f.classList.toggle('open', todasAbiertas);
            const h = f.querySelector('.fase-header');
            if (h) h.setAttribute('aria-expanded', todasAbiertas ? 'true' : 'false');
        });
        const btnExp = document.getElementById('btnExpandir');
        if (btnExp) btnExp.textContent = todasAbiertas ? '📕 Colapsar todas las fases' : '📖 Expandir todas las fases';
    }

    function toggleEjemplo(btn) {
        if (!btn.dataset.origLabel) btn.dataset.origLabel = btn.textContent.trim();
        const extra = btn.nextElementSibling;
        if (extra && extra.classList.contains('ejemplo-extra')) {
            extra.classList.toggle('mostrar');
            btn.textContent = extra.classList.contains('mostrar') ? '⛔ Ocultar detalle' : btn.dataset.origLabel;
        }
    }

    function copyTemplate(btn) {
        const pre = btn.closest('.guide-tpl')?.querySelector('.tpl-pre');
        if (!pre) return;
        const txt = pre.textContent;
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(() => showToast('📋 Plantilla copiada al portapapeles'));
        } else {
            const ta = document.createElement('textarea');
            ta.value = txt; document.body.appendChild(ta); ta.select();
            document.execCommand('copy'); document.body.removeChild(ta);
            showToast('📋 Plantilla copiada al portapapeles');
        }
    }

    function isIosSafari() {
        const ua = navigator.userAgent || '';
        const isIos = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
        return isIos && !isStandalone;
    }

    function installPWA() {
        if (deferredInstallPrompt) {
            deferredInstallPrompt.prompt();
            deferredInstallPrompt.userChoice.finally(() => {
                deferredInstallPrompt = null;
                const btn = document.getElementById('btnInstallPwa');
                if (btn) btn.style.display = 'none';
            });
            return;
        }
        if (isIosSafari()) {
            showToast('En Safari: pulsa Compartir (↑) y "Agregar a pantalla de inicio"');
        }
    }

    function initPWA() {
        const isHttp = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
        if (!isHttp) return;
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
        }
        const btn = document.getElementById('btnInstallPwa');
        if (btn && isIosSafari()) btn.style.display = 'inline-flex';
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            deferredInstallPrompt = e;
            if (btn) btn.style.display = 'inline-flex';
        });
        window.addEventListener('appinstalled', () => {
            deferredInstallPrompt = null;
            if (btn) btn.style.display = 'none';
            showToast('📲 App instalada correctamente');
        });
    }

    function bindEvents() {
        const searchInp = document.getElementById('searchInput');
        if (searchInp) searchInp.addEventListener('input', (e) => g.GuiaHydrate.handleSearch(e.target.value));

        document.addEventListener('click', (e) => {
            const t = e.target;
            if (t.dataset && t.dataset.backdropClose) { g.GuiaModals.closeModal(t.dataset.backdropClose); return; }
            const closeBtn = t.closest('[data-close-modal]');
            if (closeBtn) { g.GuiaModals.closeModal(closeBtn.dataset.closeModal); return; }

            const secTabBtn = t.closest('[data-sec-tab]');
            if (secTabBtn) {
                const tabs = secTabBtn.closest('.sec-tabs');
                const key = secTabBtn.dataset.secTab;
                if (tabs) {
                    tabs.querySelectorAll('.sec-tab-btn').forEach(b => b.classList.toggle('active', b === secTabBtn));
                    tabs.querySelectorAll('.sec-tab-panel').forEach(p => p.classList.toggle('active', p.dataset.secPanel === key));
                }
                return;
            }

            const ganttViewBtn = t.closest('[data-gantt-view]');
            if (ganttViewBtn) { g.GuiaGantt.setGanttViewMode(ganttViewBtn.dataset.ganttView); return; }

            const qrModeBtn = t.closest('[data-qr-mode]');
            if (qrModeBtn) { g.GuiaModals.openQrModal(qrModeBtn.dataset.qrMode); return; }

            const faseHdr = t.closest('.fase-header');
            if (faseHdr && faseHdr.parentElement) {
                faseHdr.parentElement.classList.toggle('open');
                faseHdr.setAttribute('aria-expanded', faseHdr.parentElement.classList.contains('open') ? 'true' : 'false');
                return;
            }

            const wizStepPill = t.closest('[data-wiz-step]');
            if (wizStepPill) {
                g.GuiaWizard.goToStep(Number(wizStepPill.dataset.wizStep));
                return;
            }

            const wizLin = t.closest('[data-wiz-linea]');
            if (wizLin) {
                const lid = Number(wizLin.dataset.wizLinea);
                const info = g.GuiaData.LINEAS_INFO[lid - 1];
                const draft = g.GuiaWizard.getDraft();
                draft.linea = lid; draft.escenario = info.esc; draft.entidad = info.lugar;
                g.GuiaWizard.renderWizardStep();
                return;
            }

            const wizEsc = t.closest('[data-wiz-esc]');
            if (wizEsc) {
                g.GuiaWizard.saveDraftFromCurrentStep();
                const draft = g.GuiaWizard.getDraft();
                const prevDef = g.GuiaData.getDefaultEntityForScenario(draft.linea, draft.escenario);
                draft.escenario = wizEsc.dataset.wizEsc;
                if (!draft.entidad || draft.entidad === prevDef || g.GuiaData.LINEAS_INFO.some(x => x.lugar === draft.entidad || x.lugarInst === draft.entidad || x.lugarCom === draft.entidad)) {
                    draft.entidad = g.GuiaData.getDefaultEntityForScenario(draft.linea, draft.escenario);
                }
                g.GuiaWizard.renderWizardStep();
                return;
            }

            const wizRm = t.closest('[data-wiz-rm-stud]');
            if (wizRm) {
                g.GuiaModals.removeStudent(g.GuiaWizard.getDraft().linea, wizRm.dataset.wizRmStud);
                g.GuiaWizard.renderWizardStep();
                return;
            }

            const wizLead = t.closest('[data-wiz-leader]');
            if (wizLead) {
                g.GuiaStore.setLeader(g.GuiaWizard.getDraft().linea, wizLead.dataset.wizLeader);
                g.GuiaWizard.renderWizardStep();
                return;
            }

            const gEdit = t.closest('[data-gantt-edit]');
            if (gEdit) { g.GuiaGantt.editActivity(gEdit.dataset.ganttEdit); return; }

            const gDel = t.closest('[data-gantt-del]');
            if (gDel) { g.GuiaGantt.deleteActivity(gDel.dataset.ganttDel); return; }

            const dryDel = t.closest('[data-diary-del]');
            if (dryDel) { g.GuiaModals.deleteDiaryEntryUI(dryDel.dataset.diaryDel); return; }

            const openGanttFase = t.closest('[data-open-gantt-fase]');
            if (openGanttFase) {
                g.GuiaModals.openGanttModal(Number(openGanttFase.dataset.openGanttFase));
                return;
            }

            const gTogglePlan = t.closest('[data-gantt-toggle-plan]');
            if (gTogglePlan) {
                g.GuiaGantt.renderGantt(Number(gTogglePlan.dataset.ganttTogglePlan));
                return;
            }

            const gApprove = t.closest('[data-gantt-approve]');
            if (gApprove) {
                g.GuiaGantt.approvePhase(Number(gApprove.dataset.ganttApprove));
                return;
            }

            const contribBtn = t.closest('[data-chk-contrib]');
            if (contribBtn) {
                const ln = activeLinea;
                const chkId = contribBtn.dataset.chkContrib;
                const fnum = Number(contribBtn.dataset.chkFase);
                const sid = contribBtn.dataset.sid;
                if (!g.GuiaStore.isPhasePlanned(ln, fnum)) return;
                const isDone = !contribBtn.classList.contains('done');
                g.GuiaStore.toggleCheckContributor(ln, chkId, fnum, sid, isDone);
                g.GuiaHydrate.refreshChecklists(ln);
                return;
            }

            const jumpBtn = t.closest('[data-jump-linea]');
            if (jumpBtn) { jumpToFase(Number(jumpBtn.dataset.jumpLinea), Number(jumpBtn.dataset.jumpFase)); return; }

            const actBtn = t.closest('[data-action]');
            if (actBtn) {
                const act = actBtn.dataset.action;
                if (act === 'open-wizard') g.GuiaWizard.openWizard(1);
                else if (act === 'skip-wizard') g.GuiaWizard.skipWizard();
                else if (act === 'wiz-prev') {
                    g.GuiaWizard.goToStep(g.GuiaWizard.getStep() - 1);
                } else if (act === 'wiz-next') {
                    if (g.GuiaWizard.getStep() < 5) g.GuiaWizard.goToStep(g.GuiaWizard.getStep() + 1);
                    else g.GuiaWizard.finishWizard();
                } else if (act === 'wiz-add-student') {
                    const n = document.getElementById('wizStudNombre').value.trim();
                    const a = document.getElementById('wizStudApellido').value.trim();
                    const c = document.getElementById('wizStudCedula').value.trim();
                    if (g.GuiaModals.registerStudentRecord(g.GuiaWizard.getDraft().linea, n, a, c)) {
                        g.GuiaWizard.clearError();
                        g.GuiaWizard.renderWizardStep();
                    }
                } else if (act === 'clear-search') g.GuiaHydrate.clearSearch();
                else if (act === 'toggle-marco') document.getElementById('marcoComun')?.classList.toggle('open');
                else if (act === 'toggle-todas') toggleTodas();
                else if (act === 'open-students') g.GuiaModals.openStudentModal();
                else if (act === 'open-gantt') g.GuiaModals.openGanttModal();
                else if (act === 'open-report') g.GuiaModals.openReportModal();
                else if (act === 'open-backup') g.GuiaModals.openBackupModal();
                else if (act === 'toggle-sidebar') {
                    const sb = document.getElementById('appSidebar');
                    const bd = document.getElementById('sidebarBackdrop');
                    const btn = document.getElementById('sidebarToggleBtn');
                    const open = sb ? !sb.classList.contains('open') : false;
                    sb?.classList.toggle('open', open);
                    bd?.classList.toggle('open', open);
                    if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
                    return;
                } else if (act === 'close-sidebar') {
                    document.getElementById('appSidebar')?.classList.remove('open');
                    document.getElementById('sidebarBackdrop')?.classList.remove('open');
                    document.getElementById('sidebarToggleBtn')?.setAttribute('aria-expanded', 'false');
                    return;
                } else if (act === 'start-tour') g.GuiaTour?.startTour?.();
                else if (act === 'open-qr') g.GuiaModals.openQrModal('sync');
                else if (act === 'qr-download') g.GuiaModals.downloadQrPng();
                else if (act === 'qr-copy-link') g.GuiaModals.copyQrLink();
                else if (act === 'qr-start-cam') g.GuiaModals.startQrCamera();
                else if (act === 'qr-stop-cam') g.GuiaModals.stopQrCamera();
                else if (act === 'qr-process-paste') {
                    const v = document.getElementById('qrPasteInput')?.value || '';
                    if (!g.GuiaModals.processQrText(v)) alert('El enlace pegado no contiene un código de sincronización válido (#sync= o #L).');
                }
                else if (act === 'open-rubric') g.GuiaModals.openRubricModal();
                else if (act === 'save-rubric') g.GuiaModals.saveRubricFromUI();
                else if (act === 'open-diary') g.GuiaModals.openDiaryModal();
                else if (act === 'save-diary') g.GuiaModals.saveDiaryFromUI();
                else if (act === 'diary-dictate') g.GuiaModals.toggleVoiceDictation(actBtn.dataset.voiceTarget, actBtn);
                else if (act === 'open-defense') g.GuiaModals.openDefenseModal();
                else if (act === 'defense-prev') g.GuiaModals.stepDefenseSlide(-1);
                else if (act === 'defense-next') g.GuiaModals.stepDefenseSlide(1);
                else if (act === 'export-backup') g.GuiaModals.exportBackupJSON();
                else if (act === 'share-sync-link') g.GuiaModals.shareSyncLink();
                else if (act === 'export-ics') g.GuiaGantt.exportGanttICS();
                else if (act === 'install-pwa') installPWA();
                else if (act === 'print-line') window.print();
                else if (act === 'export-pdf') g.GuiaModals.exportReportPDF();
                else if (act === 'print-report') g.GuiaModals.printAdvanceReport();
                else if (act === 'scroll-top') window.scrollTo({ top: 0, behavior: 'smooth' });
                else if (act === 'add-student') g.GuiaModals.addStudent();
                else if (act === 'reset-gantt') g.GuiaGantt.resetGantt();
                else if (act === 'gantt-add-activity') g.GuiaGantt.addActivity();
                else if (act === 'gantt-cancel-edit') g.GuiaGantt.cancelEditActivity();
                else if (act === 'gantt-save-edit') g.GuiaGantt.saveActivityEdit(actBtn.dataset.actId);
                else if (act === 'confirm-merge') g.GuiaModals.confirmMergeBackup();
                else if (act === 'cancel-merge') g.GuiaModals.cancelMergePreview();
                if (actBtn.closest('#appSidebar')) {
                    document.getElementById('appSidebar')?.classList.remove('open');
                    document.getElementById('sidebarBackdrop')?.classList.remove('open');
                    document.getElementById('sidebarToggleBtn')?.setAttribute('aria-expanded', 'false');
                }
                return;
            }

            const studBtn = t.closest('[data-stud-act]');
            if (studBtn) {
                if (studBtn.dataset.studAct === 'activate') g.GuiaModals.setActiveStudent(studBtn.dataset.ln, studBtn.dataset.sid);
                else if (studBtn.dataset.studAct === 'leader') g.GuiaModals.setLeaderStudent(studBtn.dataset.ln, studBtn.dataset.sid);
                else if (studBtn.dataset.studAct === 'remove') g.GuiaModals.removeStudent(studBtn.dataset.ln, studBtn.dataset.sid);
                return;
            }

            const guideBtn = t.closest('.guide-toggle');
            if (guideBtn) { guideBtn.closest('.guide-drawer')?.classList.toggle('open'); return; }
            const copyBtn = t.closest('.btn-copy');
            if (copyBtn) { copyTemplate(copyBtn); return; }
            const ejBtn = t.closest('.btn-ejemplo');
            if (ejBtn) { toggleEjemplo(ejBtn); return; }
            const mcHdr = t.closest('.mc-header, .trace-header');
            if (mcHdr && mcHdr.parentElement) mcHdr.parentElement.classList.toggle('open');
        });

        document.addEventListener('keydown', (e) => {
            if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('fase-header')) {
                e.preventDefault();
                e.target.click();
            }
        });

        document.addEventListener('input', (e) => {
            if (e.target.classList && e.target.classList.contains('wiz-invalid')) {
                e.target.classList.remove('wiz-invalid');
            }
            if (e.target.dataset && e.target.dataset.rubricScore) {
                let total = 0;
                document.querySelectorAll('[data-rubric-score]').forEach(inp => {
                    total += Math.max(0, Math.min(20, Number(inp.value) || 0));
                });
                const badge = document.getElementById('rubricTotalBadge');
                if (badge) badge.textContent = `${total} / 100 pts`;
            }
        });

        document.addEventListener('change', (e) => {
            const t = e.target;
            if (t.id === 'importJsonFile') {
                if (t.files && t.files[0]) g.GuiaModals.importBackupJSON(t.files[0]);
                t.value = '';
                return;
            }
            if (t.id === 'importMergeJsonFile') {
                if (t.files && t.files[0]) g.GuiaModals.previewMergeFromFile(t.files[0]);
                t.value = '';
                return;
            }
            if (t.dataset && t.dataset.chkActSelect) {
                g.GuiaStore.setCheckActivity(activeLinea, t.dataset.chkActSelect, Number(t.dataset.chkFase), t.value);
                g.GuiaHydrate.refreshChecklists(activeLinea);
                return;
            }
            if (t.dataset && t.dataset.chkEvidence) {
                g.GuiaStore.setCheckEvidence(activeLinea, t.dataset.chkEvidence, Number(t.dataset.chkFase), t.value);
                g.GuiaApp.showToast('📎 Evidencia guardada');
                return;
            }
            if (t.matches('input[type="checkbox"][data-line][data-fase]')) {
                onCheckChange(Number(t.dataset.line), Number(t.dataset.fase), t.id);
                return;
            }
            if (t.id === 'ganttFilterFase' || t.id === 'ganttFilterResp' || t.id === 'ganttFilterEstado') {
                g.GuiaGantt.renderGantt();
                return;
            }
            if (t.id === 'reportFilterResp') {
                g.GuiaModals.renderReport();
                return;
            }
            if (t.dataset && t.dataset.actId && t.dataset.actField) {
                g.GuiaGantt.updateActivityField(t.dataset.actId, t.dataset.actField, t.value);
                return;
            }
            if (t.id === 'edActInicio' || t.id === 'edActFin') {
                const ini = document.getElementById('edActInicio');
                const fin = document.getElementById('edActFin');
                const dias = document.getElementById('edActDias');
                if (ini && fin && dias && ini.value && fin.value) {
                    if (fin.value < ini.value) fin.value = ini.value;
                    dias.value = g.GuiaStore.diffDaysISO(ini.value, fin.value);
                }
                return;
            }
            if (t.id === 'edActDias') {
                const ini = document.getElementById('edActInicio');
                const fin = document.getElementById('edActFin');
                if (ini && fin && ini.value) {
                    fin.value = g.GuiaStore.endFromDaysISO(ini.value, t.value);
                }
                return;
            }
            if (t.id === 'edActPart') {
                const isConj = t.value === 'conjunta';
                document.querySelectorAll('#ganttActivityEditor .resp-checks input').forEach(cb => {
                    if (isConj) cb.checked = true;
                });
                return;
            }
        });

        window.addEventListener('scroll', () => {
            const st = window.scrollY;
            const dh = document.documentElement.scrollHeight - window.innerHeight;
            const pb = document.getElementById('progressBar');
            if (pb) pb.style.width = (dh > 0 ? (st / dh) * 100 : 0) + '%';
            const btn = document.getElementById('scrollTopBtn');
            if (btn) btn.style.display = st > 300 ? 'block' : 'none';
        });
    }

    function initApp() {
        g.GuiaStore.migrateState();
        bindEvents();
        initPWA();
        const hashMatch = window.location.hash.match(/^#L([1-8])$/);
        const onbd = g.GuiaStore.getState(g.GuiaStore.K_ONBOARD, null);
        const rawLine = hashMatch ? Number(hashMatch[1]) : ((onbd && onbd.completado && onbd.linea) ? Number(onbd.linea) : 1);
        const startLine = Math.max(1, Math.min(6, rawLine));
        selectLinea(startLine, true, () => {
            if (!onbd || !onbd.completado || onbd.skipped) g.GuiaWizard.openWizard(1);
            else g.GuiaModals.tryImportSyncFromHash();
        });
    }

    g.GuiaApp = {
        getActiveLinea: () => activeLinea,
        getActiveScenario: (ln) => g.GuiaStore.getActiveScenario(ln),
        selectLinea, jumpToFase, applyChecksForActive, updateProgressUI, showToast
    };

    initApp();
})(window);
