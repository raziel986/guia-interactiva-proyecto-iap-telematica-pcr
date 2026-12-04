(function (g) {
    'use strict';

    const K_STUD = 'guiaTelematicaV3_students';
    const K_ACTIVE = 'guiaTelematicaV3_activeStudent';
    const K_CHECKS = 'guiaTelematicaV3_checks';
    const K_GANTT = 'guiaTelematicaV3_gantt';
    const K_ONBOARD = 'guiaTelematicaV3_onboarding';
    const K_LEADER = 'guiaTelematicaV3_leader';
    const K_CHECKS_META = 'guiaTelematicaV3_checksMeta';
    const K_AUDIT = 'guiaTelematicaV3_audit';
    const K_RUBRIC = 'guiaTelematicaV3_rubric';
    const K_DEVICE_USER = 'guiaTelematicaV3_deviceUser';
    const K_DIARY = 'guiaTelematicaV3_diary';

    function getState(k, fallback) {
        try {
            const raw = localStorage.getItem(k);
            return raw ? JSON.parse(raw) : fallback;
        } catch (e) {
            return fallback;
        }
    }

    function setState(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
    function uid() { return 's' + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36); }
    function escapeHTML(str) {
        return String(str || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    }

    let migrationDone = false;
    function migrateState() {
        if (migrationDone) return;
        migrationDone = true;
        const checks = getState(K_CHECKS, {});
        if (!Object.values(checks).some(v => typeof v === 'boolean')) return;
        const studs = getState(K_STUD, {});
        const active = getState(K_ACTIVE, {});
        const migrated = {};
        Object.keys(checks).forEach(id => {
            if (typeof checks[id] !== 'boolean') return;
            const m = id.match(/^chk_L(\d+)_/);
            if (!m) return;
            const ln = m[1];
            if (!studs[ln] || !studs[ln].length) studs[ln] = [{ id: 's1', nombre: 'Estudiante', apellido: '1', cedula: '-' }];
            if (!active[ln]) active[ln] = 's1';
            if (!migrated[ln]) migrated[ln] = {};
            if (!migrated[ln].s1) migrated[ln].s1 = {};
            migrated[ln].s1[id] = checks[id];
        });
        setState(K_CHECKS, migrated);
        setState(K_STUD, studs);
        setState(K_ACTIVE, active);
    }

    function getActiveScenario(ln) {
        const info = g.GuiaData.LINEAS_INFO[Number(ln) - 1] || g.GuiaData.LINEAS_INFO[0];
        const data = getState(K_ONBOARD, null);
        if (data && data.completado && !data.skipped && Number(data.linea) === Number(ln) && data.escenario) {
            return data.escenario;
        }
        return info.esc;
    }

    function studentsOf(ln) { return getState(K_STUD, {})[String(ln)] || []; }
    function deviceUserOf(ln) {
        const d = getState(K_DEVICE_USER, {})[String(ln)];
        const list = studentsOf(ln);
        return (d && list.some(s => s.id === d)) ? d : null;
    }
    function setDeviceUser(ln, sid) {
        const all = getState(K_DEVICE_USER, {});
        all[String(ln)] = sid || null;
        setState(K_DEVICE_USER, all);
    }
    function activeId(ln) {
        const list = studentsOf(ln);
        const dev = deviceUserOf(ln);
        if (dev) return dev;
        const a = getState(K_ACTIVE, {})[String(ln)];
        return (a && list.some(s => s.id === a)) ? a : (list[0] ? list[0].id : 'default');
    }
    function checksOf(ln, sid) {
        const all = getState(K_CHECKS, {});
        return (all[String(ln)] && all[String(ln)][sid]) || {};
    }
    function saveChecks(ln, sid, obj) {
        const all = getState(K_CHECKS, {});
        if (!all[String(ln)]) all[String(ln)] = {};
        all[String(ln)][sid] = obj;
        setState(K_CHECKS, all);
    }
    function phaseStats(ln, f, sid) {
        const total = g.GuiaData.getChecklistItems(ln, f).length;
        const saved = checksOf(ln, sid || activeId(ln));
        let done = 0;
        for (let i = 1; i <= total; i++) {
            if (saved[`chk_L${ln}_F${f}_${i}`]) done++;
        }
        return { done, total };
    }
    function groupStats(ln, f) {
        const list = studentsOf(ln);
        if (!list.length) {
            const st = phaseStats(ln, f, 'default');
            return { done: st.done, total: st.total, pct: st.total ? Math.round(st.done / st.total * 100) : 0 };
        }
        let done = 0, total = 0;
        list.forEach(s => {
            const st = phaseStats(ln, f, s.id);
            done += st.done; total += st.total;
        });
        return { done, total, pct: total ? Math.round(done / total * 100) : 0 };
    }

    function ganttOf(ln) { return getState(K_GANTT, {})[String(ln)] || null; }

    function addDaysISO(baseISO, days) {
        const d = new Date((baseISO || '2026-02-01') + 'T00:00:00');
        if (isNaN(d.getTime())) return '2026-02-01';
        d.setDate(d.getDate() + Number(days || 0));
        return d.toISOString().slice(0, 10);
    }

    function diffDaysISO(startISO, endISO) {
        const s = new Date((startISO || '2026-02-01') + 'T00:00:00');
        const e = new Date((endISO || startISO || '2026-02-01') + 'T00:00:00');
        if (isNaN(s.getTime()) || isNaN(e.getTime())) return 1;
        return Math.max(1, Math.round((e.getTime() - s.getTime()) / 86400000) + 1);
    }

    function endFromDaysISO(startISO, dias) {
        return addDaysISO(startISO, Math.max(1, Number(dias) || 1) - 1);
    }

    function leaderOf(ln) {
        const list = studentsOf(ln);
        if (!list.length) return null;
        const saved = getState(K_LEADER, {})[String(ln)];
        return (saved && list.some(s => s.id === saved)) ? saved : list[0].id;
    }

    function setLeader(ln, sid) {
        const all = getState(K_LEADER, {});
        all[String(ln)] = sid || null;
        setState(K_LEADER, all);
    }

    function getBaseStartISO(ln) {
        const onbd = getState(K_ONBOARD, null);
        if (onbd && onbd.fechaInicio && (!ln || Number(onbd.linea) === Number(ln))) return onbd.fechaInicio;
        return (onbd && onbd.fechaInicio) ? onbd.fechaInicio : '2026-02-01';
    }

    function getDefaultWeeks(ln) {
        const onbd = getState(K_ONBOARD, null);
        return (onbd && Number(onbd.semanas)) ? Math.max(12, Math.min(48, Number(onbd.semanas))) : 28;
    }

    function ganttDefault(ln) {
        const { FASES } = g.GuiaData;
        const baseISO = getBaseStartISO(ln);
        const totalWeeks = getDefaultWeeks(ln);
        const wPerPhase = Math.max(2, Math.round(totalWeeks / 7));
        const list = studentsOf(ln);
        const allIds = list.map(s => s.id);
        const activities = FASES.map((fname, i) => {
            const f = i + 1;
            const start = addDaysISO(baseISO, i * wPerPhase * 7);
            const dias = wPerPhase * 7;
            const fin = endFromDaysISO(start, dias);
            const gs = ln ? groupStats(ln, f) : { pct: 0 };
            return {
                id: `act_L${ln || 1}_F${f}_${i + 1}`,
                fase: f,
                nombre: `${fname} — Ejecución integral`,
                participacion: 'conjunta',
                responsables: allIds.slice(),
                acuerdoLider: 'Participación conjunta de todo el equipo investigador.',
                inicio: start,
                fin,
                dias,
                avance: gs.pct || 0,
                prioridad: f <= 2 ? 'alta' : 'media',
                dependsOn: i > 0 ? `act_L${ln || 1}_F${i}_${i}` : '',
                entregable: `Evidencias y lista de verificación Fase ${f}`
            };
        });
        return { activities, phasePlans: {} };
    }

    function ensureGanttData(ln) {
        const key = String(ln);
        const all = getState(K_GANTT, {});
        const cur = all[key];
        if (cur && Array.isArray(cur.activities)) {
            if (!cur.phasePlans || typeof cur.phasePlans !== 'object') {
                cur.phasePlans = {};
                all[key] = cur;
                setState(K_GANTT, all);
            }
            return cur;
        }

        const baseISO = getBaseStartISO(ln);
        const { FASES } = g.GuiaData;
        const list = studentsOf(ln);
        const allIds = list.map(s => s.id);
        let nextData;

        if (cur && (cur.F1 || cur.F2 || cur.F3)) {
            const activities = FASES.map((fname, i) => {
                const f = i + 1;
                const legacy = cur['F' + f] || { start: i * 4, weeks: 4 };
                const start = addDaysISO(baseISO, (Number(legacy.start) || 0) * 7);
                const dias = Math.max(1, (Number(legacy.weeks) || 4) * 7);
                const fin = endFromDaysISO(start, dias);
                const gs = groupStats(ln, f);
                return {
                    id: `act_L${ln}_F${f}_${i + 1}`,
                    fase: f,
                    nombre: `${fname} — Planificación y ejecución`,
                    participacion: 'conjunta',
                    responsables: allIds.slice(),
                    acuerdoLider: 'Migrado automáticamente; editable por el líder del grupo.',
                    inicio: start,
                    fin,
                    dias,
                    avance: gs.pct || 0,
                    prioridad: 'media',
                    dependsOn: i > 0 ? `act_L${ln}_F${i}_${i}` : '',
                    entregable: `Lista de verificación Fase ${f}`,
                    updatedAt: new Date().toISOString()
                };
            });
            nextData = { activities, phasePlans: {} };
        } else {
            nextData = ganttDefault(ln);
        }
        all[key] = nextData;
        setState(K_GANTT, all);
        return nextData;
    }

    function saveGanttData(ln, data) {
        const all = getState(K_GANTT, {});
        all[String(ln)] = data;
        setState(K_GANTT, all);
    }

    function isPhasePlanned(ln, fnum) {
        const gd = ensureGanttData(ln);
        const p = gd.phasePlans && gd.phasePlans[String(fnum)];
        return !!(p && p.approved);
    }

    function canApprovePhase(ln, fnum) {
        const gd = ensureGanttData(ln);
        const acts = (gd.activities || []).filter(a => Number(a.fase) === Number(fnum));
        if (!acts.length) return { ok: false, reason: `Agrega al menos 1 actividad para la Fase ${fnum} en el Gantt.` };
        const students = studentsOf(ln);
        for (const a of acts) {
            if (!a.inicio || !a.fin || a.fin < a.inicio) {
                return { ok: false, reason: `Revisa las fechas de "${a.nombre}".` };
            }
            const hasResp = a.participacion === 'conjunta'
                ? students.length > 0
                : (Array.isArray(a.responsables) && a.responsables.length > 0);
            if (!hasResp) {
                return { ok: false, reason: `Asigna al menos 1 responsable en "${a.nombre}".` };
            }
        }
        return { ok: true, reason: '' };
    }

    function setPhasePlanApproved(ln, fnum, approved) {
        const gd = ensureGanttData(ln);
        if (!gd.phasePlans) gd.phasePlans = {};
        gd.phasePlans[String(fnum)] = {
            approved: !!approved,
            approvedBy: leaderOf(ln),
            approvedAt: new Date().toISOString()
        };
        saveGanttData(ln, gd);
        return gd;
    }

    function ensureTeamProjectId() {
        const onbd = getState(K_ONBOARD, {});
        if (onbd && onbd.teamProjectId) return onbd.teamProjectId;
        const nextId = 'prj_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
        if (onbd && typeof onbd === 'object') {
            onbd.teamProjectId = nextId;
            setState(K_ONBOARD, onbd);
        }
        return nextId;
    }

    function checksMetaOf(ln) {
        return getState(K_CHECKS_META, {})[String(ln)] || {};
    }

    function saveChecksMeta(ln, obj) {
        const all = getState(K_CHECKS_META, {});
        all[String(ln)] = obj;
        setState(K_CHECKS_META, all);
    }

    function getPhaseActivities(ln, fnum) {
        return (ensureGanttData(ln).activities || []).filter(a => Number(a.fase) === Number(fnum));
    }

    function getAllowedContributorsForActivity(ln, act) {
        const students = studentsOf(ln);
        if (!act) return students;
        if (act.participacion === 'conjunta') return students;
        const ids = Array.isArray(act.responsables) ? act.responsables : [];
        return students.filter(s => ids.includes(s.id));
    }

    function getCheckMeta(ln, chkId, fnum) {
        const allMeta = checksMetaOf(ln);
        const phaseActs = getPhaseActivities(ln, fnum);
        const cur = allMeta[chkId] || {};
        const validAct = phaseActs.find(a => a.id === cur.activityId) || phaseActs[0] || null;
        const contributors = Object.assign({}, cur.contributors || {});
        // Sync legacy boolean checks if contributor not yet recorded
        const students = studentsOf(ln);
        students.forEach(s => {
            if (!contributors[s.id]) {
                const legacyVal = !!checksOf(ln, s.id)[chkId];
                if (legacyVal) contributors[s.id] = { done: true, updatedAt: '' };
            }
        });
        return {
            activityId: validAct ? validAct.id : '',
            activity: validAct,
            contributors,
            evidence: cur.evidence || ''
        };
    }

    function setCheckEvidence(ln, chkId, fnum, evidence) {
        const allMeta = checksMetaOf(ln);
        const prev = getCheckMeta(ln, chkId, fnum);
        const now = new Date().toISOString();
        allMeta[chkId] = {
            activityId: prev.activityId,
            contributors: prev.contributors,
            evidence: String(evidence || '').trim(),
            updatedAt: now
        };
        saveChecksMeta(ln, allMeta);
    }

    function setCheckActivity(ln, chkId, fnum, activityId) {
        const allMeta = checksMetaOf(ln);
        const prev = getCheckMeta(ln, chkId, fnum);
        allMeta[chkId] = {
            activityId,
            contributors: prev.contributors,
            evidence: prev.evidence,
            updatedAt: new Date().toISOString()
        };
        saveChecksMeta(ln, allMeta);
    }

    function toggleCheckContributor(ln, chkId, fnum, sid, done) {
        const allMeta = checksMetaOf(ln);
        const prev = getCheckMeta(ln, chkId, fnum);
        const now = new Date().toISOString();
        prev.contributors[sid] = { done: !!done, updatedAt: now };
        allMeta[chkId] = {
            activityId: prev.activityId,
            contributors: prev.contributors,
            evidence: prev.evidence,
            updatedAt: now
        };
        saveChecksMeta(ln, allMeta);

        const saved = checksOf(ln, sid);
        saved[chkId] = !!done;
        saveChecks(ln, sid, saved);

        if (prev.activityId) syncActivityProgressFromChecks(ln, prev.activityId);
    }

    function syncActivityProgressFromChecks(ln, activityId) {
        const gd = ensureGanttData(ln);
        const act = (gd.activities || []).find(a => a.id === activityId);
        if (!act) return;
        const fnum = Number(act.fase);
        const items = g.GuiaData.getChecklistItems(ln, fnum);
        if (!items.length) return;
        const allowed = getAllowedContributorsForActivity(ln, act);
        let linkedTotal = 0, linkedDone = 0;
        items.forEach((_, idx) => {
            const chkId = `chk_L${ln}_F${fnum}_${idx + 1}`;
            const meta = getCheckMeta(ln, chkId, fnum);
            if (meta.activityId !== activityId) return;
            linkedTotal++;
            const anyDone = allowed.some(s => meta.contributors[s.id] && meta.contributors[s.id].done);
            if (anyDone) linkedDone++;
        });
        if (linkedTotal > 0) {
            act.avance = Math.round((linkedDone / linkedTotal) * 100);
            act.updatedAt = new Date().toISOString();
            saveGanttData(ln, gd);
        }
    }

    function previewMergePackage(incoming) {
        if (!incoming || incoming.app !== 'GuiaTelematicaAdaptadaV3' || typeof incoming.data !== 'object') {
            return { valid: false, error: 'El archivo no corresponde a un paquete válido de la Guía Telemática v3.' };
        }
        const d = incoming.data;
        const ln = String((d.onboarding && d.onboarding.linea) || incoming.activeLinea || 1);
        const localOnbd = getState(K_ONBOARD, null);
        const localProjId = localOnbd && localOnbd.teamProjectId;
        const incProjId = d.onboarding && d.onboarding.teamProjectId;
        const sameProject = !localProjId || !incProjId || localProjId === incProjId;

        const localStudents = studentsOf(ln);
        const incStudents = (d.students && d.students[ln]) || [];
        const newStudents = incStudents.filter(is => !localStudents.some(ls => ls.id === is.id || (is.cedula && ls.cedula === is.cedula)));

        const incMeta = (d.checksMeta && d.checksMeta[ln]) || {};
        const localMeta = checksMetaOf(ln);
        let newContribs = 0;
        Object.keys(incMeta).forEach(chkId => {
            const incC = (incMeta[chkId] && incMeta[chkId].contributors) || {};
            const locC = (localMeta[chkId] && localMeta[chkId].contributors) || {};
            Object.keys(incC).forEach(sid => {
                if (!locC[sid] || (incC[sid].updatedAt && (!locC[sid].updatedAt || incC[sid].updatedAt > locC[sid].updatedAt) && incC[sid].done !== locC[sid].done)) {
                    newContribs++;
                }
            });
        });

        // Also count legacy checks from incoming students
        const incChecks = (d.checks && d.checks[ln]) || {};
        Object.keys(incChecks).forEach(sid => {
            const locSaved = checksOf(ln, sid);
            Object.keys(incChecks[sid] || {}).forEach(chkId => {
                if (!incMeta[chkId] && incChecks[sid][chkId] && !locSaved[chkId]) newContribs++;
            });
        });

        const incGantt = (d.gantt && d.gantt[ln]) || {};
        const locGantt = ensureGanttData(ln);
        const fromLeader = !!(incoming.exportedBy && incoming.exportedBy.isLeader);
        const incActs = Array.isArray(incGantt.activities) ? incGantt.activities : [];
        let updatedActs = 0;
        incActs.forEach(ia => {
            const la = (locGantt.activities || []).find(x => x.id === ia.id);
            if (!la) { if (fromLeader) updatedActs++; }
            else if (ia.updatedAt && (!la.updatedAt || ia.updatedAt > la.updatedAt)) updatedActs++;
        });

        return {
            valid: true,
            ln,
            sameProject,
            exportedBy: incoming.exportedBy || null,
            exportedAt: incoming.exportedAt || '',
            newStudentsCount: newStudents.length,
            newContribsCount: newContribs,
            updatedActsCount: updatedActs,
            fromLeader
        };
    }

    function applyMergePackage(incoming) {
        const preview = previewMergePackage(incoming);
        if (!preview.valid) return preview;
        const d = incoming.data;
        const ln = preview.ln;

        // 1. Merge students (add missing up to 5)
        const allStud = getState(K_STUD, {});
        const locList = (allStud[ln] || []).slice();
        const incList = (d.students && d.students[ln]) || [];
        incList.forEach(is => {
            if (locList.length >= 5) return;
            if (!locList.some(ls => ls.id === is.id || (is.cedula && ls.cedula === is.cedula))) {
                locList.push(is);
            }
        });
        allStud[ln] = locList;
        setState(K_STUD, allStud);

        // 2. Leader authority
        if (preview.fromLeader && d.leader && d.leader[ln]) {
            setLeader(ln, d.leader[ln]);
        }

        // 3. Merge Gantt (Leader owns structure/plans; members update progress of their activities)
        const locGantt = ensureGanttData(ln);
        const incGantt = (d.gantt && d.gantt[ln]) || {};
        const incActs = Array.isArray(incGantt.activities) ? incGantt.activities : [];
        if (preview.fromLeader) {
            if (incGantt.phasePlans) {
                locGantt.phasePlans = Object.assign({}, locGantt.phasePlans || {}, incGantt.phasePlans);
            }
            incActs.forEach(ia => {
                const idx = locGantt.activities.findIndex(x => x.id === ia.id);
                if (idx === -1) locGantt.activities.push(ia);
                else if (!locGantt.activities[idx].updatedAt || (ia.updatedAt && ia.updatedAt >= locGantt.activities[idx].updatedAt)) {
                    locGantt.activities[idx] = ia;
                }
            });
        } else {
            const senderId = incoming.exportedBy && incoming.exportedBy.studentId;
            incActs.forEach(ia => {
                const la = locGantt.activities.find(x => x.id === ia.id);
                if (!la) return;
                const isResp = la.participacion === 'conjunta' || (senderId && (la.responsables || []).includes(senderId));
                if (isResp && ia.updatedAt && (!la.updatedAt || ia.updatedAt > la.updatedAt)) {
                    la.avance = ia.avance;
                    la.updatedAt = ia.updatedAt;
                }
            });
        }
        saveGanttData(ln, locGantt);

        // 4. Merge checklist contributors per (chkId, studentId) without overwriting others
        const locMeta = checksMetaOf(ln);
        const incMeta = (d.checksMeta && d.checksMeta[ln]) || {};
        Object.keys(incMeta).forEach(chkId => {
            const im = incMeta[chkId] || {};
            const lm = locMeta[chkId] || { activityId: im.activityId || '', contributors: {}, evidence: '' };
            if (preview.fromLeader && im.activityId) lm.activityId = im.activityId;
            if (im.evidence && (!lm.evidence || (im.updatedAt && (!lm.updatedAt || im.updatedAt > lm.updatedAt)))) {
                lm.evidence = im.evidence;
                lm.updatedAt = im.updatedAt;
            }
            const incC = im.contributors || {};
            Object.keys(incC).forEach(sid => {
                const lc = lm.contributors[sid];
                const ic = incC[sid];
                if (!lc || (ic.updatedAt && (!lc.updatedAt || ic.updatedAt > lc.updatedAt))) {
                    lm.contributors[sid] = ic;
                    const saved = checksOf(ln, sid);
                    saved[chkId] = !!ic.done;
                    saveChecks(ln, sid, saved);
                }
            });
            locMeta[chkId] = lm;
        });
        saveChecksMeta(ln, locMeta);

        // Merge any legacy checks for students not in checksMeta
        const incChecks = (d.checks && d.checks[ln]) || {};
        Object.keys(incChecks).forEach(sid => {
            const locSaved = checksOf(ln, sid);
            Object.keys(incChecks[sid] || {}).forEach(chkId => {
                if (incChecks[sid][chkId] && !locSaved[chkId]) {
                    locSaved[chkId] = true;
                }
            });
            saveChecks(ln, sid, locSaved);
        });

        // Merge diary entries without duplicates
        const incDiary = (d.diary && d.diary[ln]) || [];
        if (incDiary.length) {
            const allD = getState(K_DIARY, {});
            const locD = (allD[ln] || []).slice();
            incDiary.forEach(de => {
                if (de && de.id && !locD.some(x => x.id === de.id)) locD.push(de);
            });
            locD.sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')));
            allD[ln] = locD;
            setState(K_DIARY, allD);
        }

        const who = preview.exportedBy ? preview.exportedBy.nombre : 'Compañero';
        logAudit(ln, 'Acoplamiento', `Paquete de ${who}: +${preview.newContribsCount} aportes, +${preview.updatedActsCount} actividades.`);

        return preview;
    }

    function auditOf(ln) {
        return getState(K_AUDIT, {})[String(ln)] || [];
    }

    function logAudit(ln, action, detail, actor) {
        const all = getState(K_AUDIT, {});
        const key = String(ln);
        const list = all[key] || [];
        const sid = activeId(ln);
        const stud = studentsOf(ln).find(s => s.id === sid);
        list.unshift({
            at: new Date().toISOString(),
            action: String(action || ''),
            detail: String(detail || ''),
            actor: actor || (stud ? `${stud.nombre} ${stud.apellido}` : 'Equipo')
        });
        all[key] = list.slice(0, 60);
        setState(K_AUDIT, all);
    }

    function rubricDefault() {
        return {
            scores: { pertinencia: 16, metodologia: 16, rigor: 16, sostenibilidad: 16, documentacion: 16 },
            observations: '',
            evaluator: '',
            updatedAt: ''
        };
    }

    function rubricOf(ln) {
        return Object.assign(rubricDefault(), getState(K_RUBRIC, {})[String(ln)] || {});
    }

    function saveRubric(ln, data) {
        const all = getState(K_RUBRIC, {});
        all[String(ln)] = Object.assign({}, data, { updatedAt: new Date().toISOString() });
        setState(K_RUBRIC, all);
    }

    function diaryOf(ln) {
        return getState(K_DIARY, {})[String(ln)] || [];
    }

    function addDiaryEntry(ln, entry) {
        const all = getState(K_DIARY, {});
        const key = String(ln);
        const list = all[key] || [];
        list.unshift(Object.assign({ id: 'dry_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), createdAt: new Date().toISOString() }, entry));
        all[key] = list;
        setState(K_DIARY, all);
        return list;
    }

    function deleteDiaryEntry(ln, entryId) {
        const all = getState(K_DIARY, {});
        const key = String(ln);
        all[key] = (all[key] || []).filter(e => e.id !== entryId);
        setState(K_DIARY, all);
    }

    function computeActivityStatus(act) {
        const av = Math.max(0, Math.min(100, Number(act.avance) || 0));
        if (av >= 100) return { key: 'done', label: 'Completada' };
        const today = new Date().toISOString().slice(0, 10);
        if (act.fin && act.fin < today && av < 100) return { key: 'late', label: 'Atrasada' };
        if (av > 0) return { key: 'progress', label: 'En progreso' };
        return { key: 'pending', label: 'Pendiente' };
    }

    function weightedGanttProgress(activities) {
        if (!activities || !activities.length) return 0;
        let wSum = 0, totalDays = 0;
        activities.forEach(a => {
            const d = Math.max(1, Number(a.dias) || 1);
            const av = Math.max(0, Math.min(100, Number(a.avance) || 0));
            wSum += d * av;
            totalDays += d;
        });
        return totalDays ? Math.round(wSum / totalDays) : 0;
    }

    g.GuiaStore = {
        K_STUD, K_ACTIVE, K_CHECKS, K_GANTT, K_ONBOARD, K_LEADER, K_CHECKS_META, K_AUDIT, K_RUBRIC, K_DEVICE_USER, K_DIARY,
        getState, setState, uid, escapeHTML, migrateState,
        getActiveScenario, studentsOf, deviceUserOf, setDeviceUser, activeId, checksOf, saveChecks,
        phaseStats, groupStats, leaderOf, setLeader, ensureTeamProjectId,
        addDaysISO, diffDaysISO, endFromDaysISO,
        ganttOf, ganttDefault, ensureGanttData, saveGanttData,
        isPhasePlanned, canApprovePhase, setPhasePlanApproved,
        checksMetaOf, getPhaseActivities, getAllowedContributorsForActivity,
        getCheckMeta, setCheckActivity, setCheckEvidence, toggleCheckContributor, syncActivityProgressFromChecks,
        auditOf, logAudit, rubricDefault, rubricOf, saveRubric,
        diaryOf, addDiaryEntry, deleteDiaryEntry,
        previewMergePackage, applyMergePackage,
        computeActivityStatus, weightedGanttProgress
    };
})(window);

