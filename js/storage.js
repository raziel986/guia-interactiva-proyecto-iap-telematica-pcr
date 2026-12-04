(function (g) {
    'use strict';

    const K_STUD = 'guiaTelematicaV3_students';
    const K_ACTIVE = 'guiaTelematicaV3_activeStudent';
    const K_CHECKS = 'guiaTelematicaV3_checks';
    const K_GANTT = 'guiaTelematicaV3_gantt';
    const K_ONBOARD = 'guiaTelematicaV3_onboarding';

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

    function ganttOf(ln) { return getState(K_GANTT, {})[String(ln)] || {}; }
    function ganttDefault() {
        const obj = {};
        for (let f = 1; f <= 7; f++) obj['F' + f] = { start: (f - 1) * 4, weeks: 4 };
        return obj;
    }

    g.GuiaStore = {
        K_STUD, K_ACTIVE, K_CHECKS, K_GANTT, K_ONBOARD,
        getState, setState, uid, escapeHTML, migrateState,
        getActiveScenario, studentsOf, activeId, checksOf, saveChecks,
        phaseStats, groupStats, ganttOf, ganttDefault
    };
})(window);

