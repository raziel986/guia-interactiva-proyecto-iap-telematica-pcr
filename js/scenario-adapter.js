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
        const esInst = (esc === 'Institucional');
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
            const alt11 = ALT_11_BLOCKS[String(ln)] || ALT_11_BLOCKS[Number(ln)];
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

    function applyTextScenarioRewrite(container, ln, esc, customEntity) {
        const { LINEAS_INFO, getDefaultEntityForScenario } = g.GuiaData;
        const info = LINEAS_INFO[Number(ln) - 1] || LINEAS_INFO[0];
        const esInst = (esc === 'Institucional');
        const entityDisplay = customEntity || getDefaultEntityForScenario(ln, esc);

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

        if (esc !== info.esc) {
            if (esInst) {
                pairs.push(
                    [/del Consejo Comunal [«"]Los Samanes[»"]|de la UPC [«"]Los Samanes[»"]/gi, `de la ${entityDisplay}`],
                    [/al Consejo Comunal [«"]Los Samanes[»"]|a la UPC [«"]Los Samanes[»"]/gi, `a la ${entityDisplay}`],
                    [/Consejo Comunal [«"]Los Samanes[»"]|UPC [«"]Los Samanes[»"]/gi, entityDisplay],
                    [/el consejo comunal|del consejo comunal|al consejo comunal|consejo comunal/gi, m => m.startsWith('el') ? 'la institución' : m.startsWith('del') ? 'de la institución' : m.startsWith('al') ? 'a la institución' : 'institución'],
                    [/Asamblea General de Ciudadanos|asamblea general de ciudadanos|asamblea de ciudadanos|asamblea comunitaria|asambleas populares|asambleas/gi, 'Consejo Educativo'],
                    [/\basamblea\b/gi, 'sesión del Consejo Educativo'],
                    [/voceros comunales|voceros del consejo comunal|voceros y asistentes|la vocería comunal|la vocería|los voceros|voceros/gi, 'directivos y coordinadores institucionales'],
                    [/casa comunal/gi, 'sede institucional'],
                    [/Comité de Educación|comités de trabajo|comités/gi, 'coordinaciones institucionales'],
                    [/320 familias|familias de la comunidad|vecinos participantes|vecinos de la comunidad|vecinos/gi, 'integrantes de la institución'],
                    [/\bvocer[oa]s?\b/gi, 'representante institucional'],
                    [/otras comunidades\b/gi, 'otras instituciones'],
                    [/Ley Orgánica de los Consejos Comunales/g, 'Ley Orgánica de Educación y normativa institucional vigente'],
                    [/\bcomunitarios\b/g, 'institucionales'],
                    [/\bcomunitarias\b/g, 'institucionales'],
                    [/\bcomunitario\b/g, 'institucional'],
                    [/\bcomunitaria\b/g, 'institucional'],
                    [/\bcomunidad\b(?! educativa| institucional)/gi, 'institución']
                );
            } else {
                pairs.push(
                    [/de la E\.T\.C\. [«"]?Pedro Curiel Ramírez[»"]?/gi, `del ${entityDisplay}`],
                    [/en la E\.T\.C\. [«"]?Pedro Curiel Ramírez[»"]?/gi, `en el ${entityDisplay}`],
                    [/a la E\.T\.C\. [«"]?Pedro Curiel Ramírez[»"]?/gi, `al ${entityDisplay}`],
                    [/E\.T\.C\. [«"]?Pedro Curiel Ramírez[»"]?/gi, entityDisplay],
                    [/escuela técnica comercial|escuela técnica/gi, 'comunidad organizada'],
                    [/Consejo Educativo|claustro docente/gi, 'Asamblea de Ciudadanos'],
                    [/la dirección escolar|dirección del plantel|autoridades directivas|dirección y docentes|la dirección|\bdirección\b/gi, 'la vocería del consejo comunal'],
                    [/Zona Educativa del estado Aragua/gi, 'instancia de acompañamiento comunal'],
                    [/Plan Operativo Anual \(POA\)/gi, 'plan de trabajo comunitario'],
                    [/brigadas escolares|brigada escolar/gi, 'brigadas tecnológicas comunitarias'],
                    [/equipos del plantel|del plantel|el plantel/gi, 'equipos de la comunidad'],
                    [/equipos escolares/gi, 'equipos comunitarios'],
                    [/laboratorios de computación y oficinas administrativas|oficinas administrativas|los laboratorios|laboratorios/gi, 'casa comunal e infocentro'],
                    [/docentes, administrativos y estudiantes|personal administrativo y docente|personal técnico y docente|los docentes|\bdocentes\b/gi, 'voceros y habitantes de la comunidad'],
                    [/Validado por docente/gi, 'Validado por vocero'],
                    [/satisfacción docente/gi, 'satisfacción comunitaria'],
                    [/Docente \/ Admin/gi, 'Vocero / Usuario'],
                    [/\bdocente\b(?! asesor)/gi, 'vocero'],
                    [/planificación docente/gi, 'gestión comunitaria'],
                    [/\bescolares\b/gi, 'comunitarios'],
                    [/\bescolar\b/gi, 'comunitario'],
                    [/instituciones educativas y comunitarias|otras instituciones educativas/gi, 'otras comunidades organizadas'],
                    [/\bInstitucionales\b/g, 'Comunitarios'],
                    [/\binstitucionales\b/g, 'comunitarios'],
                    [/\binstitucional\b/gi, 'comunitario'],
                    [/institución educativa|la institución|\binstitución\b(?! académica| universitaria)/gi, 'comunidad']
                );
            }
        } else if (customEntity && customEntity !== info.lugar) {
            const escRe = new RegExp(info.lugar.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
            pairs.push([escRe, entityDisplay]);
        }

        const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, null);
        let node;
        while ((node = walker.nextNode())) {
            if (!node.nodeValue || !node.nodeValue.trim()) continue;
            const p = node.parentElement;
            if (!p) continue;
            if (p.tagName === 'SCRIPT' || p.tagName === 'STYLE') continue;
            if (p.closest('.linea-header h2') || p.closest('.phase-checklist')) continue;
            let val = node.nodeValue;
            for (let i = 0; i < pairs.length; i++) val = val.replace(pairs[i][0], pairs[i][1]);
            if (val !== node.nodeValue) node.nodeValue = val;
        }
    }

    g.GuiaScenario = { getContextualGuide, applyScenarioAdaptation, applyTextScenarioRewrite };
})(window);

