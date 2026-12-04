(function (g) {
    'use strict';

    const K_TOUR_DONE = 'guiaTelematicaV3_tourDone';

    function startTour() {
        const Shepherd = g.Shepherd;
        if (typeof Shepherd === 'undefined') {
            g.GuiaApp?.showToast('⚠️ No se pudo cargar el tutorial');
            return;
        }

    const tour = new Shepherd.Tour({
        useModalOverlay: true,
        defaultStepOptions: {
            cancelIcon: { enabled: true },
            scrollTo: { behavior: 'smooth', block: 'center' },
            classes: 'shepherd-theme-arrows'
        }
    });

    const markDone = () => {
        try { localStorage.setItem(K_TOUR_DONE, '1'); } catch (e) {}
    };
    tour.on('complete', markDone);
    tour.on('cancel', markDone);

    const nextBtn = { text: 'Siguiente →', action: () => tour.next() };
    const backBtn = { text: '← Atrás', secondary: true, action: () => tour.back() };

    tour.addStep({
        id: 'step-banner',
        title: '🎓 Bienvenido a la Guía IAP',
        text: 'Aquí ves tu línea de investigación activa, el progreso de las 7 fases y el estudiante seleccionado. Puedes reconfigurar tu proyecto cuando quieras.',
        attachTo: { element: '#projectBanner', on: 'bottom' },
        buttons: [
            { text: 'Omitir', secondary: true, action: () => tour.cancel() },
            nextBtn
        ]
    });

    tour.addStep({
        id: 'step-topbar',
        title: '🧰 Buscador y Menú Lateral',
        text: 'Usa el buscador para encontrar temas al instante y abre el menú lateral para acceder a <b>Estudiantes</b>, <b>Gantt</b>, <b>Reporte</b>, <b>Rúbrica Tutor</b>, <b>Modo Defensa</b>, <b>Respaldo</b> y <b>QR</b>.',
        attachTo: { element: '.mobile-navbar', on: 'bottom' },
        buttons: [backBtn, nextBtn]
    });

    tour.addStep({
        id: 'step-phases',
        title: '🧭 Navegación Rápida de Fases',
        text: 'Salta directamente a cualquiera de las <b>7 fases</b> del proyecto IAP y consulta su porcentaje de avance grupal.',
        attachTo: { element: '.quick-phase-bar', on: 'bottom' },
        buttons: [backBtn, nextBtn]
    });

    tour.addStep({
        id: 'step-gantt',
        title: '📊 1. Planifica en el Gantt (Obligatorio)',
        text: 'Antes de marcar criterios en una fase, el <b>👑 Líder de grupo</b> debe definir las actividades, fechas, días y responsables (<i>conjunta</i> o <i>particular</i>) en <b>Gantt</b> y aprobar la fase.',
        attachTo: { element: () => window.innerWidth > 992 ? '#appSidebar [data-action="open-gantt"]' : '#sidebarToggleBtn', on: 'bottom' },
        buttons: [backBtn, nextBtn]
    });

    tour.addStep({
        id: 'step-qr',
        title: '📱 2. Comparte sin solapamientos',
        text: 'Usa <b>QR</b> (incluso QR Dinámico animado para paquetes grandes) o <b>Respaldo (.json)</b> desde el menú para acoplar los avances de cada compañero sin borrar el trabajo de los demás.',
        attachTo: { element: () => window.innerWidth > 992 ? '#appSidebar [data-action="open-qr"]' : '#sidebarToggleBtn', on: 'bottom' },
        buttons: [
            backBtn,
            { text: '🚀 ¡Listo, empezar!', action: () => tour.complete() }
        ]
    });

    tour.start();
}

function maybeStartFirstUseTour() {
    try {
        if (localStorage.getItem(K_TOUR_DONE) === '1') return;
    } catch (e) {}
    startTour();
}

    g.GuiaTour = { startTour, maybeStartFirstUseTour };
})(window);

