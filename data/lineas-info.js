(function (g) {
    'use strict';
    g.GuiaData = g.GuiaData || {};
    const FASES = ['Diagnóstico', 'Marco de Referencia', 'Marco Metodológico', 'Programación', 'Ejecución', 'Interpretación', 'Reflexiones'];
    const LINEAS_INFO = [
        {
            id: 1,
            nombre: 'Redes Locales y Cableado Estructurado',
            esc: 'Comunitario',
            lugar: 'Consejo Comunal "Los Samanes"',
            lugarInst: 'E.T.C. "Pedro Curiel Ramírez"',
            stack: 'PPDIOO · Cableado UTP · VLAN 802.1Q',
            descripcion: 'Diseño, instalación y optimización de redes de área local (LAN) cableadas e inalámbricas para garantizar conectividad estable.',
            alcance: 'Levantamiento topográfico, ponchado de cableado UTP, configuración de routers/switches, segmentación VLAN básica y documentación de red.'
        },
        {
            id: 2,
            nombre: 'Telecomunicaciones, Enlaces y Servicios de Red',
            esc: 'Institucional',
            lugar: 'E.T.C. "Pedro Curiel Ramírez"',
            lugarCom: 'Red Intercomunal "Los Samanes"',
            stack: 'Enlaces PtP · VoIP · Monitoreo',
            descripcion: 'Implementación de enlaces de comunicación punto a punto, servicios de voz sobre IP y monitoreo de disponibilidad de red.',
            alcance: 'Estudio de línea de vista, enlace inalámbrico entre sedes, configuración básica de VoIP/servicios internos y pruebas de latencia y cobertura.'
        },
        {
            id: 3,
            nombre: 'Soporte Técnico y Mantenimiento de Equipos',
            esc: 'Institucional',
            lugar: 'E.T.C. "Pedro Curiel Ramírez"',
            lugarCom: 'Consejo Comunal "Los Samanes"',
            stack: 'ITIL · Mantenimiento Preventivo · Inventario',
            descripcion: 'Gestión integral de soporte técnico, diagnóstico de fallas y mantenimiento preventivo y correctivo de hardware y software.',
            alcance: 'Inventario de parque tecnológico, limpieza e intervención física, instalación/clonación de sistemas operativos y mesa de ayuda con bitácoras.'
        },
        {
            id: 4,
            nombre: 'Desarrollo Web y Sistemas de Información',
            esc: 'Comunitario',
            lugar: 'Consejo Comunal "Los Samanes"',
            lugarInst: 'E.T.C. "Pedro Curiel Ramírez"',
            stack: 'SCRUM · LAMP · Base de Datos',
            descripcion: 'Creación de aplicaciones web y sistemas de información en software libre para automatizar procesos administrativos y comunitarios.',
            alcance: 'Levantamiento de requerimientos, diseño de base de datos relacional, desarrollo de módulos CRUD, pruebas de aceptación y manual de usuario.'
        },
        {
            id: 5,
            nombre: 'Seguridad Informática y Respaldo de Datos',
            esc: 'Institucional',
            lugar: 'E.T.C. "Pedro Curiel Ramírez"',
            lugarCom: 'Consejo Comunal "Los Samanes"',
            stack: 'Control de Acceso · Firewall · Backups',
            descripcion: 'Protección de la información, control de accesos y establecimiento de políticas de respaldo para prevenir pérdida o vulneración de datos.',
            alcance: 'Diagnóstico de vulnerabilidades básicas, configuración de firewall/antivirus, esquema automatizado de copias de seguridad y guía de buenas prácticas.'
        },
        {
            id: 6,
            nombre: 'Alfabetización Tecnológica y Servicios Digitales',
            esc: 'Comunitario',
            lugar: 'UPC "Los Samanes"',
            lugarInst: 'E.T.C. "Pedro Curiel Ramírez"',
            stack: 'Software Libre · Nube Local · Portales Web',
            descripcion: 'Formación comunitaria en herramientas digitales libres, gestión de archivos en red local y presencia web para el entorno local.',
            alcance: 'Talleres prácticos de ofimática libre y herramientas colaborativas, despliegue de nube local o portal informativo y formación de multiplicadores.'
        }
    ];
    g.GuiaData.FASES = FASES;
    g.GuiaData.LINEAS_INFO = LINEAS_INFO;
    g.GuiaData.getDefaultEntityForScenario = function (ln, esc) {
        const info = LINEAS_INFO[Number(ln) - 1] || LINEAS_INFO[0];
        if (esc === info.esc) return info.lugar;
        return esc === 'Institucional'
            ? (info.lugarInst || '')
            : (info.lugarCom || '');
    };
})(window);
