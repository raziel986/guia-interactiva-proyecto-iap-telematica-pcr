(function (g) {
    'use strict';

    const K_STUD = 'guiaTelematicaV3_students';
    const K_ACTIVE = 'guiaTelematicaV3_activeStudent';
    const K_CHECKS = 'guiaTelematicaV3_checks';
    const K_GANTT = 'guiaTelematicaV3_gantt';
    const K_ONBOARD = 'guiaTelematicaV3_onboarding';
    const K_LEADER = 'guiaTelematicaV3_leader';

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
    function activeId(ln) {
        const a = getState(K_ACTIVE, {})[String(ln)];
        const list = studentsOf(ln);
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
        return { activities };
    }

    function ensureGanttData(ln) {
        const key = String(ln);
        const all = getState(K_GANTT, {});
        const cur = all[key];
        if (cur && Array.isArray(cur.activities)) return cur;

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
                    entregable: `Lista de verificación Fase ${f}`
                };
            });
            nextData = { activities };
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
        K_STUD, K_ACTIVE, K_CHECKS, K_GANTT, K_ONBOARD, K_LEADER,
        getState, setState, uid, escapeHTML, migrateState,
        getActiveScenario, studentsOf, activeId, checksOf, saveChecks,
        phaseStats, groupStats, leaderOf, setLeader,
        addDaysISO, diffDaysISO, endFromDaysISO,
        ganttOf, ganttDefault, ensureGanttData, saveGanttData,
        computeActivityStatus, weightedGanttProgress
    };
})(window);

