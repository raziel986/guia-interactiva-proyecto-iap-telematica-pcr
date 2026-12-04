(function (g) {
    'use strict';

    let ganttInstance = null;
    let ganttViewMode = 'Week';

    function addDaysISO(baseISO, days) {
        const d = new Date((baseISO || '2026-02-01') + 'T00:00:00');
        if (isNaN(d.getTime())) return '2026-02-01';
        d.setDate(d.getDate() + days);
        return d.toISOString().slice(0, 10);
    }

    function diffWeeks(baseISO, targetDate) {
        const b = new Date((baseISO || '2026-02-01') + 'T00:00:00');
        return Math.round((targetDate.getTime() - b.getTime()) / (7 * 86400000));
    }

    function setGanttViewMode(mode) {
        ganttViewMode = mode;
        document.querySelectorAll('[data-gantt-view]').forEach(b => b.classList.toggle('active', b.dataset.ganttView === mode));
        if (ganttInstance && typeof ganttInstance.change_view_mode === 'function') {
            ganttInstance.change_view_mode(mode);
        }
    }

    function renderGantt() {
        const { ganttDefault, ganttOf, groupStats, getState, setState, K_ONBOARD, K_GANTT } = g.GuiaStore;
        const { LINEAS_INFO, FASES } = g.GuiaData;
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        const info = LINEAS_INFO[Number(ln) - 1] || LINEAS_INFO[0];
        const cfg = Object.assign(ganttDefault(), ganttOf(ln));
        const onbd = getState(K_ONBOARD, null);
        const baseISO = (onbd && onbd.fechaInicio) ? onbd.fechaInicio : '2026-02-01';

        document.getElementById('ganttModalLinea').textContent = ln;
        const tag = document.getElementById('ganttModalTag');
        if (tag) tag.textContent = `Línea ${ln} — ${info.nombre}`;

        const tasks = [];
        document.getElementById('ganttRows').innerHTML = Array.from({ length: 7 }, (_, i) => {
            const f = i + 1;
            const item = cfg['F' + f] || { start: (f - 1) * 4, weeks: 4 };
            const gs = groupStats(ln, f);
            const startISO = addDaysISO(baseISO, item.start * 7);
            const endISO = addDaysISO(baseISO, (item.start + Math.max(1, item.weeks)) * 7);
            tasks.push({
                id: 'F' + f,
                name: `F${f}. ${FASES[i]}`,
                start: startISO,
                end: endISO,
                progress: gs.pct
            });
            return `<tr><td><strong>F${f}</strong> ${FASES[i]}</td>` +
                `<td><input type="number" min="0" max="44" value="${item.start}" style="width:64px" data-gantt-ln="${ln}" data-gantt-f="${f}" data-gantt-field="start"></td>` +
                `<td><input type="number" min="1" max="16" value="${item.weeks}" style="width:56px" data-gantt-ln="${ln}" data-gantt-f="${f}" data-gantt-field="weeks"></td>` +
                `<td style="font-size:0.78rem;color:#475569;white-space:nowrap;">${startISO} → ${endISO}</td>` +
                `<td class="gantt-pct">${gs.pct}% (${gs.done}/${gs.total})</td></tr>`;
        }).join('');

        const svgHost = document.getElementById('frappeGanttSvg');
        if (svgHost && typeof g.Gantt === 'function') {
            svgHost.innerHTML = '';
            ganttInstance = new g.Gantt('#frappeGanttSvg', tasks, {
                view_mode: ganttViewMode,
                date_format: 'YYYY-MM-DD',
                language: 'es',
                custom_popup_html: (task) => `<div style="padding:8px 10px;font-size:12px;"><strong>${task.name}</strong><br>${task.start} → ${task.end}<br>Avance: <strong>${task.progress}%</strong></div>`,
                on_date_change: (task, start, end) => {
                    const f = Number(task.id.replace('F', ''));
                    const all = getState(K_GANTT, {});
                    if (!all[ln]) all[ln] = ganttDefault();
                    const stWk = Math.max(0, diffWeeks(baseISO, start));
                    const durWk = Math.max(1, Math.round((end.getTime() - start.getTime()) / (7 * 86400000)));
                    all[ln]['F' + f] = { start: stWk, weeks: durWk };
                    setState(K_GANTT, all);
                    renderGantt();
                }
            });
        }
    }

    function setGantt(ln, f, field, val) {
        const { getState, setState, ganttDefault, K_GANTT } = g.GuiaStore;
        const all = getState(K_GANTT, {});
        if (!all[ln]) all[ln] = ganttDefault();
        if (!all[ln]['F' + f]) all[ln]['F' + f] = { start: (f - 1) * 4, weeks: 4 };
        all[ln]['F' + f][field] = Math.max(field === 'weeks' ? 1 : 0, Number(val) || 0);
        setState(K_GANTT, all);
        renderGantt();
    }

    function resetGantt() {
        const { getState, setState, ganttDefault, K_GANTT } = g.GuiaStore;
        const ln = String(g.GuiaApp ? g.GuiaApp.getActiveLinea() : 1);
        const all = getState(K_GANTT, {});
        all[ln] = ganttDefault();
        setState(K_GANTT, all);
        renderGantt();
    }

    g.GuiaGantt = { renderGantt, setGantt, resetGantt, setGanttViewMode };
})(window);

