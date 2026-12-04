(function (g) {
    'use strict';

    function getContextualGuide(sk, esc) {
        const base = g.GuiaData.SECTION_GUIDES[sk];
        if (!base) return null;
        const out = { pasos: base.pasos.slice(), warn: base.warn, tpl: base.tpl };
        const esInst = (esc === 'Institucional');
        if (sk === 'sec11') {
            if (esInst) {
                out.pasos[2] = 'Caracteriza la identidad organizacional (misión, visión, valores y organigrama), factores socioculturales e infraestructura tecnológica disponible (equipos, red, software).';
                out.tpl = out.tpl.replace(
                    'Organización: [consejo comunal / consejo educativo / UBCh / CLAP] con [N] comités y [N] voceros.',
                    'IDENTIDAD ORGANIZACIONAL\nMisión: [...]. Visión: [...]. Valores: [...].\nOrganigrama: [dirección, coordinaciones, departamentos y consejo educativo].'
                );
            } else {
                out.pasos[2] = 'Caracteriza factores sociales, económicos, infraestructura comunitaria disponible (equipos, red, software) y estructura organizativa del poder popular (consejo comunal, comités y vocerías), sin exigir identidad organizacional (misión, visión ni organigrama).';
                out.tpl = out.tpl.replace(
                    'Organización: [consejo comunal / consejo educativo / UBCh / CLAP] con [N] comités y [N] voceros.',
                    'Estructura organizativa del poder popular: [consejo comunal / UPC / mesa técnica] con [N] comités y [N] voceros (no contempla identidad organizacional).'
                );
            }
        } else if (sk === 'sec12') {
            out.pasos[0] = esInst
                ? '1.2.1 Documenta el ingreso institucional: oficio avalado por la coordinación, autorización directiva y presentación formal ante el Consejo Educativo o colectivo laboral (con acta).'
                : '1.2.1 Documenta la puerta de entrada comunitaria: carta formal ante la vocería, convocatoria y aprobación en Asamblea de Ciudadanos (con acta y asistentes).';
            out.tpl = esInst
                ? out.tpl.replace('ante [vocería/dirección] y se aprobó en [asamblea/consejo educativo]', 'ante [dirección institucional] y se aprobó en [Consejo Educativo / colectivo laboral]')
                : out.tpl.replace('ante [vocería/dirección] y se aprobó en [asamblea/consejo educativo]', 'ante [vocería del consejo comunal] y se aprobó en [Asamblea de Ciudadanos]');
        }
        return out;
    }

    function applyScenarioAdaptation(container, ln, esc, customEntity, customLoc) {
        const { LINEAS_INFO, ALT_11_BLOCKS, SCENARIO_121, getDefaultEntityForScenario } = g.GuiaData;
        const { escapeHTML } = g.GuiaStore;
        const info = LINEAS_INFO[Number(ln) - 1] || LINEAS_INFO[0];
        const esInst = (esc === 'Institucional');
        const crossScenario = (esc !== info.esc);
        const entityDisplay = customEntity || getDefaultEntityForScenario(ln, esc);

        const badgeEsc = container.querySelector('.linea-header .badge-esc');
        if (badgeEsc) badgeEsc.textContent = esInst ? '🏫 Institucional' : '🏘️ Comunitario';
        const lineEscP = container.querySelector('.linea-header .linea-esc');
        if (lineEscP) {
            lineEscP.textContent = `Escenario ${esInst ? 'institucional' : 'comunitario'}: ${entityDisplay} — ${customLoc || 'Maracay'}`;
        }

        const sec11 = container.querySelector(`#L${ln}_sec11`);
        if (sec11) {
            const h3 = sec11.querySelector('h3');
            if (h3) {
                h3.innerHTML = esInst
                    ? '1.1. Caracterización de la institución <span class="badge">Teoría + Práctica</span>'
                    : '1.1. Caracterización de la comunidad <span class="badge">Teoría + Práctica</span>';
            }
            const teoria11 = sec11.querySelector('.teoria');
            if (teoria11) {
                teoria11.innerHTML = esInst
                    ? '<strong>Teoría:</strong> Consiste en describir de manera detallada y objetiva la institución donde se realizará la investigación. Debe cubrir: reseña histórica, ubicación geográfica, <strong>identidad organizacional (misión, visión, valores y organigrama)</strong>, factores socioculturales e infraestructura tecnológica y de servicios.'
                    : '<strong>Teoría:</strong> Consiste en describir de manera detallada y objetiva la comunidad donde se realizará la investigación. Debe cubrir: ubicación geográfica, factores sociales y culturales, factores económicos, infraestructura comunitaria y <strong>estructura organizativa del poder popular</strong> (sin requerir misión, visión ni organigrama institucional).';
            }
            // Variante específica del escenario (p. ej. "4_inst") y, si no
            // existe, el bloque alterno histórico de la línea.
            const alt11 = ALT_11_BLOCKS[`${ln}_${esInst ? 'inst' : 'com'}`]
                || ALT_11_BLOCKS[String(ln)] || ALT_11_BLOCKS[Number(ln)];
            if (alt11 && alt11.esc === esc) {
                const children = Array.from(sec11.children);
                const pracP = children.find(el => el.tagName === 'P' && el.textContent.includes('Práctica en esta línea:'));
                const figDiv = children.find(el => el.textContent.includes('Figura 1.'));
                if (pracP && figDiv) {
                    let cur = pracP;
                    while (cur && cur !== figDiv) {
                        const nxt = cur.nextElementSibling;
                        cur.remove();
                        cur = nxt;
                    }
                    const tmp = document.createElement('div');
                    tmp.innerHTML = alt11.html;
                    while (tmp.firstChild) sec11.insertBefore(tmp.firstChild, figDiv);
                    figDiv.innerHTML = figDiv.innerHTML.replace(
                        /Consejo Comunal "Los Samanes"|E\.T\.C\. "Pedro Curiel Ramírez"|UPC "Los Samanes"/g,
                        escapeHTML(entityDisplay)
                    );
                }
            }
        }

        // Cuando una línea institucional se trabaja como comunidad, los bloques
        // de identidad organizacional (misión/visión y organigrama) no pueden
        // "traducirse" palabra por palabra: se sustituyen por la estructura del
        // poder popular, que es lo que corresponde al escenario elegido.
        if (!esInst && crossScenario) {
            const identityBlocks = [
                {
                    re: /^Misión y visión:/i,
                    html: '<strong>Estructura organizativa del poder popular:</strong> la comunidad se organiza en una asamblea de ciudadanos, una vocería general y comités de trabajo (salud, educación, infraestructura y contraloría social), que aprueban los planes de acción en asamblea.'
                },
                {
                    re: /^Estructura y dependencias:/i,
                    html: '<strong>Estructura y organización comunitaria:</strong> la comunidad agrupa a las familias de varios sectores; su estructura del poder popular se compone de asamblea de ciudadanos → vocería general → comités de trabajo → mesas técnicas por sector.'
                },
                {
                    re: /^Valores y organización:/i,
                    html: '<strong>Valores y organización comunitaria:</strong> responsabilidad, honestidad, trabajo en equipo, solidaridad, respeto a la diversidad y sentido de pertenencia comunitaria. Estructura del poder popular: asamblea de ciudadanos → vocería general → comités de educación, salud, infraestructura y contraloría social → mesas técnicas por sector.'
                }
            ];
            Array.from(container.querySelectorAll('.p-m')).forEach(p => {
                const strong = p.querySelector('strong');
                const label = strong ? strong.textContent.trim() : '';
                if (!label) return;
                const match = identityBlocks.find(b => b.re.test(label));
                if (match) p.innerHTML = match.html;
            });
        }

        const sec12 = container.querySelector(`#L${ln}_sec12`);
        if (sec12) {
            const teoria121 = sec12.querySelector('.teoria');
            if (teoria121) {
                teoria121.innerHTML = esInst
                    ? '<strong>Teoría:</strong> El abordaje institucional comprende la gestión del aval académico, la autorización directiva, la presentación ante el colectivo o Consejo Educativo, la inserción progresiva y el co-diagnóstico acordado en actas y articulado al calendario.'
                    : '<strong>Teoría:</strong> El abordaje comunitario es el proceso mediante el cual el investigador se acerca y se inserta en la comunidad para construir confianza y acordar la participación: <strong>acercamiento a la vocería</strong>, <strong>presentación en Asamblea de Ciudadanos</strong>, <strong>inserción progresiva</strong> y <strong>co-diagnóstico</strong>.';
            }
            const ex121 = sec12.querySelector('.ejemplo');
            const btn121 = ex121 ? ex121.nextElementSibling : null;
            const extra121 = (btn121 && btn121.classList.contains('btn-ejemplo')) ? btn121.nextElementSibling : null;
            if (ex121 && btn121 && extra121 && extra121.classList.contains('ejemplo-extra')) {
                const wrap = document.createElement('div');
                wrap.innerHTML = SCENARIO_121[esc] || '';
                const newKids = Array.from(wrap.children);
                if (newKids.length >= 3) {
                    ex121.replaceWith(newKids[0]);
                    btn121.replaceWith(newKids[1]);
                    extra121.replaceWith(newKids[2]);
                }
            }
        }
    }

    function escapeRegExp(str) {
        return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    function applyTextScenarioRewrite(container, ln, esc, customEntity) {
        const { LINEAS_INFO, getDefaultEntityForScenario } = g.GuiaData;
        const info = LINEAS_INFO[Number(ln) - 1] || LINEAS_INFO[0];
        const esInst = (esc === 'Institucional');
        const crossScenario = (esc !== info.esc);
        const entityDisplay = customEntity || getDefaultEntityForScenario(ln, esc);
        // Concordancia de artículo: "el Consejo Comunal", "la UPC", "la Red Intercomunal".
        const entityIsFem = !/^(Consejo|Comit[eé]|Centro|Club|Instituto|Colegio|Liceo|Grupo|N[uú]cleo|Frente|Movimiento|Sindicato|Equipo|C[ée]lula|Comando|Casa|Ministerio|Hospital|Ateneo)\b/i.test(entityDisplay);

        // 1) Frases que nombran ambos escenarios: se resuelven siempre hacia el elegido.
        const pairs = esInst ? [
            [/de la comunidad o institución/gi, 'de la institución'],
            [/la comunidad o institución/gi, 'la institución'],
            [/comunidad o institución/gi, 'institución'],
            [/la comunidad o el colectivo institucional/gi, 'el colectivo institucional'],
            [/comunidad o el colectivo institucional/gi, 'colectivo institucional'],
            [/comunidades o instituciones/gi, 'instituciones'],
            [/comunidad\/institución/gi, 'institución'],
            [/comunidad\/equipo/gi, 'colectivo institucional'],
            [/asamblea\/consejo educativo/gi, 'Consejo Educativo'],
            [/vocería\/dirección/gi, 'dirección institucional'],
            [/comunitario o institucional/gi, 'institucional'],
            [/comunitaria o institucional/gi, 'institucional'],
            [/a la comunidad antes de pasar/gi, 'al colectivo institucional antes de pasar']
        ] : [
            [/de la comunidad o institución/gi, 'de la comunidad'],
            [/la comunidad o institución/gi, 'la comunidad'],
            [/comunidad o institución/gi, 'comunidad'],
            [/la comunidad o el colectivo institucional/gi, 'la comunidad'],
            [/comunidad o el colectivo institucional/gi, 'comunidad'],
            [/comunidades o instituciones/gi, 'comunidades'],
            [/comunidad\/institución/gi, 'comunidad'],
            [/comunidad\/equipo/gi, 'comunidad'],
            [/asamblea\/consejo educativo/gi, 'Asamblea de Ciudadanos'],
            [/vocería\/dirección/gi, 'vocería del consejo comunal'],
            [/comunitario o institucional/gi, 'comunitario'],
            [/comunitaria o institucional/gi, 'comunitaria'],
            [/al colectivo institucional antes de pasar/gi, 'a la comunidad antes de pasar']
        ];

        // 2) El nombre por defecto de la línea siempre cede ante la entidad configurada.
        if (info.lugar && entityDisplay && entityDisplay !== info.lugar) {
            pairs.push([new RegExp(escapeRegExp(info.lugar), 'g'), entityDisplay]);
        }
        if (crossScenario) {
            const altName = esInst ? info.lugarInst : info.lugarCom;
            if (altName && entityDisplay && altName !== entityDisplay && altName !== info.lugar) {
                pairs.push([new RegExp(escapeRegExp(altName), 'g'), entityDisplay]);
            }
        }

        // 3) Conversión de vocabulario según el escenario elegido.
        if (esInst) {
            pairs.push(
                // Frases residuales del enfoque comunitario. Van antes del
                // vocabulario genérico para no perder matices ni nombres propios.
                [/ver diferencias con el escenario comunitario/gi, 'ver criterios de validación institucional'],
                [/diferencia clave con el escenario comunitario/gi, 'criterio clave del abordaje institucional'],
                [/comunidad o de una institución/gi, 'institución'],
                [/una comunidad o una institución/gi, 'una institución'],
                [/la comunidad o la institución/gi, 'la institución'],
                [/instituciones educativas y comunitarias/gi, 'instituciones educativas'],
                [/a la comunidad, la institución y los investigadores/gi, 'a la institución y los investigadores'],
                [/la comunidad no es objeto/gi, 'el colectivo institucional no es objeto'],
                [/las estructuras del poder popular/gi, 'las estructuras organizativas institucionales'],
                [/estructuras del poder popular/gi, 'estructuras organizativas institucionales'],
                [/marco del poder popular/gi, 'marco organizacional institucional'],
                [/voceros del consejo comunal del entorno/gi, 'representantes del colectivo laboral del entorno'],
                [/vocero del consejo comunal del entorno/gi, 'representante del colectivo laboral del entorno'],
                [/consejo comunal del entorno/gi, 'colectivo laboral del entorno'],
                [/consejo comunal de su entorno/gi, 'colectivo laboral de su entorno'],
                [/consejos comunales/gi, 'instituciones'],
                [/las asambleas de ciudadanos/gi, 'las sesiones del Consejo Educativo'],
                [/asambleas de ciudadanos/gi, 'sesiones del Consejo Educativo'],
                [/asamblea general de ciudadanos|asamblea de ciudadanos/gi, 'Consejo Educativo'],
                [/asambleas populares|asambleas comunitarias/gi, 'sesiones del Consejo Educativo'],
                // Concordancia de artículo y número al convertir "asamblea"
                // (femenino) en "Consejo Educativo" (masculino).
                [/\bde la Consejo Educativo\b/g, 'del Consejo Educativo'],
                [/\bDe la Consejo Educativo\b/g, 'Del Consejo Educativo'],
                [/\ba la Consejo Educativo\b/g, 'al Consejo Educativo'],
                [/\bA la Consejo Educativo\b/g, 'Al Consejo Educativo'],
                [/\bla Consejo Educativo\b/g, 'el Consejo Educativo'],
                [/\bLa Consejo Educativo\b/g, 'El Consejo Educativo'],
                // "Ministerio del Poder Popular" es un nombre oficial: se conserva.
                [/(?<!Ministerio del )\bpoder popular\b/gi, 'organización institucional'],
                [/iniciativa de la comunidad/gi, 'iniciativa de la colectividad'],
                [/comunidad organizada/gi, 'colectivo organizado'],
                [/saber popular/gi, 'conocimiento del colectivo institucional'],
                [/apropiación tecnológica comunitaria e institucional/gi, 'apropiación tecnológica institucional'],
                [/memoria institucional y comunitaria/gi, 'memoria institucional'],
                [/proyectos sociocomunitarios/gi, 'proyectos institucionales'],
                // Etiquetas de caso (no son títulos de obras citadas).
                [/Respaldo Comunitario/gi, 'Respaldo Institucional'],
                [/Sistema Web Comunitario/gi, 'Sistema Web Institucional'],
                [/emprendimientos comunales/gi, 'emprendimientos institucionales'],
                // Identificadores del esquema de datos de ejemplo.
                [/beneficio_clap/gi, 'beneficio_institucional'],
                [/id_vocero/gi, 'id_representante'],
                [/sede comunal/gi, 'sede institucional'],
                [/casa comunal/gi, 'sede institucional'],
                [/voceros y asistentes/gi, 'directivos y asistentes'],
                [/\bUBCh\b|\bCLAP\b/g, 'instancias institucionales'],
                // Nombres de la entidad por defecto.
                [/del Consejo Comunal [«"]Los Samanes[»"]|de la UPC [«"]Los Samanes[»"]|de la Red Intercomunal [«"]Los Samanes[»"]/gi, `de la ${entityDisplay}`],
                [/al Consejo Comunal [«"]Los Samanes[»"]|a la UPC [«"]Los Samanes[»"]|a la Red Intercomunal [«"]Los Samanes[»"]/gi, `a la ${entityDisplay}`],
                [/Consejo Comunal [«"]Los Samanes[»"]|UPC [«"]Los Samanes[»"]|Red Intercomunal [«"]Los Samanes[»"]/gi, entityDisplay],
                // Términos organizativos comunitarios.
                [/el consejo comunal|del consejo comunal|al consejo comunal|consejo comunal/gi, m => m.startsWith('el') ? 'la institución' : m.startsWith('del') ? 'de la institución' : m.startsWith('al') ? 'a la institución' : 'institución'],
                [/\basambleas\b/gi, 'sesiones del Consejo Educativo'],
                [/\basamblea ciudadana\b/gi, 'sesión del Consejo Educativo'],
                [/\basamblea\b/gi, 'sesión del Consejo Educativo'],
                [/representantes y representantes/gi, 'representantes'],
                [/comité de vigilancia y contraloría social/gi, 'comisión de vigilancia y contraloría interna'],
                [/contraloría social/gi, 'contraloría interna'],
                [/voceros comunales|voceros del consejo comunal|la vocería comunal|la vocería|los voceros|voceros/gi, 'directivos y coordinadores institucionales'],
                [/\bvocer[oa]s?\b/gi, 'representante institucional'],
                [/\bvocería\b/gi, 'dirección institucional'],
                [/Comité de Educación|comités de trabajo|comités/gi, 'coordinaciones institucionales'],
                [/320 familias|familias de la comunidad|vecinos participantes|vecinos de la comunidad|vecinos/gi, 'integrantes de la institución'],
                [/\bhabitantes\b/gi, 'integrantes'],
                [/otras comunidades\b/gi, 'otras instituciones'],
                [/Ley Orgánica de los Consejos Comunales/g, 'Ley Orgánica de Educación y normativa institucional vigente'],
                // Planificación y espacios comunitarios que aparecen en varias líneas.
                [/planes de desarrollo comunal/gi, 'planes de desarrollo institucional'],
                [/gobernanza vecinal/gi, 'gobernanza institucional'],
                [/sala comunal/gi, 'sala de reuniones'],
                [/computadora comunal/gi, 'computadora institucional'],
                [/Sistema Comunal/gi, 'Sistema Institucional'],
                [/Review Comunal/gi, 'Revisión institucional'],
                [/rol_comunal/gi, 'rol_institucional'],
                [/id_habitante/gi, 'id_integrante'],
                [/\bcomunitarios\b/g, 'institucionales'],
                [/\bcomunitarias\b/g, 'institucionales'],
                [/\bcomunitario\b/g, 'institucional'],
                [/\bcomunitaria\b/g, 'institucional'],
                [/\bcomunidad\b(?! educativa| institucional| universitaria| escolar)/gi, 'institución']
            );
        } else if (crossScenario) {
            pairs.push(
                [/ver criterios de validación institucional/gi, 'ver pasos concretos de abordaje comunitario'],
                [/criterio clave del abordaje institucional/gi, 'diferencia clave del abordaje comunitario'],
                [/identidad organizacional/gi, 'identidad comunitaria'],
                [/misión, visión, valores y organigrama/gi, 'estructura organizativa del poder popular'],
                [/marco organizacional institucional/gi, 'marco del poder popular'],
                [/memoria institucional y comunitaria/gi, 'memoria comunitaria'],
                [/apropiación tecnológica comunitaria e institucional/gi, 'apropiación tecnológica comunitaria'],
                [/proyectos institucionales/gi, 'proyectos comunitarios'],
                [/colectivo laboral/gi, 'asamblea de ciudadanos'],
                [/de la E\.T\.C\. [«"]?Pedro Curiel Ramírez[»"]?/gi, `del ${entityDisplay}`],
                [/en la E\.T\.C\. [«"]?Pedro Curiel Ramírez[»"]?/gi, `en el ${entityDisplay}`],
                [/a la E\.T\.C\. [«"]?Pedro Curiel Ramírez[»"]?/gi, `al ${entityDisplay}`],
                [/E\.T\.C\. [«"]?Pedro Curiel Ramírez[»"]?/gi, entityDisplay],
                // Bloques de identidad organizacional: respaldo textual si no se
                // sustituyeron por elemento en applyScenarioAdaptation.
                [/Misión y visión:/gi, 'Estructura organizativa del poder popular:'],
                [/Misión:\s*"[^"]*"\s*Visión:\s*"[^"]*"/gi, 'la comunidad se organiza en una asamblea de ciudadanos, una vocería general y comités de trabajo (salud, educación, infraestructura y contraloría social), que aprueban los planes de acción en asamblea.'],
                [/Su organigrama:[\s\S]*?jefaturas de sede\./gi, 'Su estructura organizativa del poder popular: asamblea de ciudadanos → vocería general → comités de trabajo → mesas técnicas por sector.'],
                [/Valores y organización:/gi, 'Valores y organización comunitaria:'],
                [/Organigrama:[\s\S]*?centro de estudiantes\./gi, 'Estructura organizativa del poder popular: asamblea de ciudadanos → vocería general → comités de educación, salud, infraestructura y contraloría social → mesas técnicas por sector.'],
                [/asociación de representantes/gi, 'comité de familias'],
                [/centro de estudiantes/gi, 'comité de jóvenes'],
                // Jerarquía escolar convertida en estructura del poder popular.
                [/jefes de dependencia/gi, 'voceros de los comités'],
                [/jefaturas de sede/gi, 'mesas técnicas por sector'],
                [/subdirecciones?/gi, 'comités de trabajo'],
                [/coordinaciones de carrera/gi, 'mesas técnicas de formación'],
                [/coordinación de secretaría y control de estudios/gi, 'comité de registro y control'],
                [/coordinación de recursos/gi, 'comité de recursos'],
                [/coordinación pedagógica/gi, 'mesa técnica de formación'],
                [/\buna dependencia\b/gi, 'un sector'],
                [/\bla dependencia\b/gi, 'el sector'],
                [/\blas dependencias\b/gi, 'los sectores'],
                [/\bdependencias\b/gi, 'sectores'],
                [/\bdependencia\b/gi, 'sector'],
                [/\blas 3 sedes\b/gi, 'los 3 sectores'],
                [/\blas tres sedes\b/gi, 'los tres sectores'],
                [/\blas sedes\b/gi, 'los sectores'],
                [/\bla sede\b/gi, 'el sector'],
                [/\buna sede\b/gi, 'un sector'],
                [/\bsedes\b/gi, 'sectores'],
                [/\bsede\b/gi, 'sector'],
                [/\bclaustro\b/gi, 'asamblea de ciudadanos'],
                [/\bdirectivos\b/gi, 'voceros'],
                [/\bdirectivo\b/gi, 'vocero'],
                [/escuela técnica comercial|escuela técnica/gi, 'comunidad organizada'],
                [/Consejo Educativo|claustro docente/gi, 'Asamblea de Ciudadanos'],
                // "dirección" como órgano de gobierno (no "direccionamiento", que no
                // coincide por el límite de palabra) se traduce a la vocería.
                [/\bdirección técnica\b/gi, 'vocería técnica'],
                [/\bdirección escolar\b|\bdirección del plantel\b/gi, 'vocería del consejo comunal'],
                [/\ba la dirección\b/gi, 'a la vocería del consejo comunal'],
                [/\bde la dirección\b/gi, 'de la vocería del consejo comunal'],
                [/\bpor la dirección\b/gi, 'por la vocería del consejo comunal'],
                [/\bla dirección\b/gi, 'la vocería del consejo comunal'],
                [/\bdirección\b/gi, m => /^D/.test(m) ? 'La vocería del consejo comunal' : 'la vocería del consejo comunal'],
                [/Zona Educativa del estado Aragua/gi, 'instancia de acompañamiento comunal'],
                [/Plan Operativo Anual \(POA\)|plan operativo anual \(POA\)|POA/gi, 'plan de trabajo comunitario'],
                [/brigadas escolares|brigada escolar/gi, 'brigadas tecnológicas comunitarias'],
                [/equipos del plantel/gi, 'equipos de la comunidad'],
                [/\bdel plantel\b/gi, 'de la comunidad'],
                [/\bel plantel\b/gi, m => /^E/.test(m) ? 'La comunidad' : 'la comunidad'],
                [/equipos escolares/gi, 'equipos comunitarios'],
                [/laboratorios de computación|laboratorios de informática/gi, 'infocentros'],
                [/laboratorio de computación|laboratorio de informática/gi, 'infocentro'],
                [/\blos laboratorios\b/gi, 'los infocentros'],
                [/\blaboratorios\b/gi, 'infocentros'],
                [/\blaboratorio\b/gi, 'infocentro'],
                [/oficinas administrativas/gi, 'áreas administrativas de la casa comunal'],
                [/\bsala de profesores\b/gi, 'sala de reuniones'],
                [/docentes, administrativos y estudiantes|personal administrativo y docente|personal técnico y docente|los docentes|\bdocentes\b/gi, 'voceros y habitantes de la comunidad'],
                [/Validado por docente/gi, 'Validado por vocero'],
                [/satisfacción docente/gi, 'satisfacción comunitaria'],
                [/Docente \/ Admin/gi, 'Vocero / Usuario'],
                [/\bdocente\b(?! asesor)/gi, 'vocero'],
                [/planificación docente/gi, 'gestión comunitaria'],
                [/\bescolares\b/gi, 'comunitarios'],
                [/\bescolar\b/gi, 'comunitario'],
                // E.T.C. suelto (sin el nombre propio) también cede ante la entidad.
                [/E\.T\.C\./g, entityDisplay],
                [/instituciones educativas venezolanas/gi, 'comunidades organizadas venezolanas'],
                [/instituciones educativas y comunitarias|otras instituciones educativas/gi, 'otras comunidades organizadas'],
                [/otras instituciones/gi, 'otras comunidades'],
                [/\binstituciones\b/gi, 'comunidades'],
                [/\bescuelas técnicas\b/gi, 'comunidades organizadas'],
                [/\bescuelas\b/gi, 'comunidades'],
                [/\bescuela\b/gi, 'comunidad'],
                [/institucionalización/gi, 'comunitarización'],
                [/institucionalizar/gi, 'comunitarizar'],
                [/institucionalizó/gi, 'comunitarizó'],
                // Concordancia de género al sustituir "consejo educativo" por
                // "Asamblea de Ciudadanos" en frases ya existentes.
                [/\bdel Asamblea de Ciudadanos\b/g, 'de la Asamblea de Ciudadanos'],
                [/\bDel Asamblea de Ciudadanos\b/g, 'De la Asamblea de Ciudadanos'],
                [/\bel Asamblea de Ciudadanos\b/g, 'la Asamblea de Ciudadanos'],
                [/\bEl Asamblea de Ciudadanos\b/g, 'La Asamblea de Ciudadanos'],
                [/\bal Asamblea de Ciudadanos\b/g, 'a la Asamblea de Ciudadanos'],
                [/\bAl Asamblea de Ciudadanos\b/g, 'A la Asamblea de Ciudadanos'],
                [/\bun Asamblea de Ciudadanos\b/g, 'una Asamblea de Ciudadanos'],
                [/\bUn Asamblea de Ciudadanos\b/g, 'Una Asamblea de Ciudadanos'],
                [/\bInstitucionales\b/g, 'Comunitarios'],
                [/\binstitucionales\b/g, 'comunitarios'],
                [/\binstitucional\b/gi, 'comunitario'],
                [/institución educativa|la institución|\binstitución\b(?! académica| universitaria)/gi, 'comunidad']
            );
        } else {
            // Misma línea comunitaria: solo se limpian frases mixtas, sin tocar
            // referencias legítimas a la institución académica que acompaña.
            pairs.push(
                [/memoria institucional y comunitaria/gi, 'memoria comunitaria'],
                [/apropiación tecnológica comunitaria e institucional/gi, 'apropiación tecnológica comunitaria'],
                [/institucional y comunitaria/gi, 'comunitaria'],
                [/institucional y comunitario/gi, 'comunitario'],
                [/comunitaria e institucional/gi, 'comunitaria'],
                [/comunitario e institucional/gi, 'comunitario']
            );
        }

        // La línea 6 está redactada sobre una unidad de producción comunal.
        // Cuando el estudiante elige el escenario institucional, su vocabulario
        // productivo y asociativo se traduce al de una institución educativa
        // para que el proyecto conserve coherencia en todo el recorrido.
        if (esInst && Number(ln) === 6) {
            pairs.push(
                [/Unidad de Producción Comunal\s*[«"]?Los Samanes[»"]?/gi, entityDisplay],
                [/UPC\s*[«"]?Los Samanes[»"]?/gi, entityDisplay],
                [/\bUPC\b/gi, entityDisplay],
                [/unidad de producción comunal/gi, 'institución'],
                [/unidad productiva comunal/gi, 'institución'],
                [/unidades de producción comunales|unidades productivas comunales/gi, 'instituciones'],
                [/unidades de producción social/gi, 'organizaciones productivas'],
                [/unidad de producción comunal|unidad productiva comunal|unidad económica/gi, 'institución'],
                [/unidad de producción/gi, 'institución'],
                [/modelo asociativo/gi, 'modelo organizativo institucional'],
                [/asamblea de asociados/gi, 'asamblea del personal'],
                [/miembros de la directiva/gi, 'miembros del consejo directivo'],
                [/consejo de administración/gi, 'consejo directivo'],
                [/comité de vigilancia y contraloría social/gi, 'comisión de vigilancia y contraloría interna'],
                [/contraloría social/gi, 'contraloría interna'],
                [/\basociados\b/gi, 'trabajadores'],
                [/\basociado\b/gi, 'trabajador'],
                [/\bsocios\b/gi, 'trabajadores'],
                [/\bsocio\b/gi, 'trabajador'],
                [/Registro de producción, ventas, inventario de insumos y facturación/gi, 'Registro académico, compras, inventario de materiales y emisión de constancias'],
                [/registro de producción por tipo de hortaliza/gi, 'registro de trámites por tipo de servicio'],
                [/registro diario de producción/gi, 'registro diario de trámites'],
                [/registros? de producción/gi, 'registros administrativos'],
                [/registro productivo/gi, 'registro administrativo'],
                [/procesos productivos y administrativos/gi, 'procesos administrativos'],
                [/procesos productivos/gi, 'procesos administrativos'],
                [/jornadas productivas/gi, 'jornadas administrativas'],
                [/flujo productivo/gi, 'flujo administrativo'],
                [/variables productivas/gi, 'variables administrativas'],
                [/requerimientos productivos/gi, 'requerimientos administrativos'],
                [/costos de producción/gi, 'costos operativos'],
                [/precios de venta/gi, 'tasas administrativas'],
                [/facturas y recibos/gi, 'constancias y recibos'],
                [/facturación/gi, 'emisión de constancias'],
                [/informes mensuales de producción/gi, 'informes mensuales de gestión'],
                [/informes históricos de producción/gi, 'informes históricos de gestión'],
                [/históricos de producción/gi, 'históricos administrativos'],
                [/proceso productivo agrícola/gi, 'proceso administrativo institucional'],
                [/producción, ventas y nómina/gi, 'registros académicos, compras y nómina'],
                [/inventario de semillas e insumos/gi, 'inventario de materiales e insumos'],
                [/semillas, fertilizantes/gi, 'papelería, tóner'],
                [/cosechas de hortalizas/gi, 'registros académicos'],
                [/cosechas/gi, 'registros'],
                [/entorno económico comunal/gi, 'entorno económico institucional'],
                [/productores comunales/gi, 'trabajadores de la institución'],
                [/sus propias facturas/gi, 'sus propias constancias'],
                [/BalanceAsamblea/gi, 'BalanceInstitucional'],
                [/Secretaria voluntaria/gi, 'Secretaría administrativa'],
                [/familias del consejo comunal/gi, 'trabajadores de la institución'],
                [/emprendimientos socioproductivos/gi, 'proyectos institucionales'],
                [/unidades productivas comunales/gi, 'instituciones'],
                [/unidades productivas/gi, 'instituciones'],
                [/unidad productiva/gi, 'institución']
            );
        }

        const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, null);
        let node;
        while ((node = walker.nextNode())) {
            if (!node.nodeValue || !node.nodeValue.trim()) continue;
            const p = node.parentElement;
            if (!p) continue;
            if (p.tagName === 'SCRIPT' || p.tagName === 'STYLE') continue;
            if (p.closest('.linea-header h2') || p.closest('.linea-header .linea-esc')) continue;
            if (p.closest('.phase-checklist') || p.closest('.ref-p')) continue;
            let val = node.nodeValue;

            // Los títulos de obras citadas van entre « » y son nombres propios:
            // se protegen para que ninguna sustitución los altere. Las citas que
            // solo enmarcan el nombre de la entidad institucional se dejan pasar.
            const titles = [];
            val = val.replace(/«[^»]*»/g, (m, offset, full) => {
                if (/Pedro Curiel Ramírez/i.test(m)) return m;
                // Título de un proyecto propio (no una obra citada): si no va
                // seguido de la referencia "(Autor, año)", se deja traducir para
                // que el escenario elegido gobierne también el nombre del sistema.
                if (esInst && /Consejos Comunales/i.test(m)) {
                    const after = full.slice(offset + m.length);
                    if (!/^\s*\(/.test(after)) return m;
                }
                titles.push(m);
                return '\u0000' + (titles.length - 1) + '\u0000';
            });

            for (let i = 0; i < pairs.length; i++) val = val.replace(pairs[i][0], pairs[i][1]);

            // Concordancia del artículo con la entidad configurada.
            const ent = escapeRegExp(entityDisplay);
            if (ent) {
                if (entityIsFem) {
                    val = val
                        .replace(new RegExp(`\\bdel (${ent})`, 'g'), 'de la $1')
                        .replace(new RegExp(`\\bal (${ent})`, 'g'), 'a la $1')
                        .replace(new RegExp(`\\bel (${ent})`, 'g'), 'la $1')
                        .replace(new RegExp(`\\ben el (${ent})`, 'g'), 'en la $1');
                } else {
                    val = val
                        .replace(new RegExp(`\\bde la (${ent})`, 'g'), 'del $1')
                        .replace(new RegExp(`\\ba la (${ent})`, 'g'), 'al $1')
                        .replace(new RegExp(`\\ben la (${ent})`, 'g'), 'en el $1')
                        .replace(new RegExp(`\\b([Ll])a (${ent})`, 'g'), (m, l) => `${l === 'L' ? 'El' : 'el'} ${entityDisplay}`);
                }
            }

            val = val.replace(/\u0000(\d+)\u0000/g, (m, i) => titles[Number(i)] || m);
            if (val !== node.nodeValue) node.nodeValue = val;
        }
    }

    g.GuiaScenario = { getContextualGuide, applyScenarioAdaptation, applyTextScenarioRewrite };
})(window);

