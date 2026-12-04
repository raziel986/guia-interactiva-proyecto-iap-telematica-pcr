(function (g) {
    'use strict';
    g.GuiaData = g.GuiaData || {};
    const FASES = ['Diagnóstico', 'Marco de Referencia', 'Marco Metodológico', 'Programación', 'Ejecución', 'Interpretación', 'Reflexiones'];
    const LINEAS_INFO = [
        { id: 1, nombre: 'Diseño e Implementación de Software', esc: 'Comunitario', lugar: 'Consejo Comunal "Los Samanes"', lugarInst: 'E.T.C. "Pedro Curiel Ramírez"', stack: 'SCRUM · LAMP · ISO 25000' },
        { id: 2, nombre: 'Servicio y Soporte Técnico', esc: 'Institucional', lugar: 'E.T.C. "Pedro Curiel Ramírez"', lugarCom: 'Consejo Comunal "Los Samanes"', stack: 'ITIL v4 · GLPI · SLA' },
        { id: 3, nombre: 'Sistemas de Información', esc: 'Institucional', lugar: 'E.T.C. "Pedro Curiel Ramírez"', lugarCom: 'Consejo Comunal "Los Samanes"', stack: 'SDLC · RUP · Modelo 3FN' },
        { id: 4, nombre: 'Mantenimiento de Hardware y Software', esc: 'Institucional', lugar: 'E.T.C. "Pedro Curiel Ramírez"', lugarCom: 'Consejo Comunal "Los Samanes"', stack: 'RCM · Clonezilla · Brigadas' },
        { id: 5, nombre: 'Redes Locales', esc: 'Comunitario', lugar: 'Consejo Comunal "Los Samanes"', lugarInst: 'E.T.C. "Pedro Curiel Ramírez"', stack: 'PPDIOO · VLAN 802.1Q · MikroTik' },
        { id: 6, nombre: 'Redes de Comunicación Empresarial', esc: 'Institucional', lugar: 'E.T.C. "Pedro Curiel Ramírez"', lugarCom: 'Red Intercomunal "Los Samanes"', stack: 'VPN · Asterisk VoIP · QoS' },
        { id: 7, nombre: 'Ofimática para Bienes y Servicios', esc: 'Comunitario', lugar: 'UPC "Los Samanes"', lugarInst: 'E.T.C. "Pedro Curiel Ramírez"', stack: 'LibreOffice · Nextcloud · TAM' },
        { id: 8, nombre: 'Web y Redes Sociales Comunitarias', esc: 'Comunitario', lugar: 'Consejo Comunal "Los Samanes"', lugarInst: 'E.T.C. "Pedro Curiel Ramírez"', stack: 'WordPress · WCAG · Educomunicación' }
    ];
    g.GuiaData.FASES = FASES;
    g.GuiaData.LINEAS_INFO = LINEAS_INFO;
    g.GuiaData.getDefaultEntityForScenario = function (ln, esc) {
        const info = LINEAS_INFO[Number(ln) - 1] || LINEAS_INFO[0];
        if (esc === info.esc) return info.lugar;
        return esc === 'Institucional'
            ? (info.lugarInst || 'E.T.C. "Pedro Curiel Ramírez"')
            : (info.lugarCom || 'Consejo Comunal "Los Samanes"');
    };
})(window);
