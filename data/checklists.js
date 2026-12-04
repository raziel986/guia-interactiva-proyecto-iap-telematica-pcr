(function (g) {
    'use strict';
    g.GuiaData = g.GuiaData || {};
    g.GuiaData.getChecklistItems = function (ln, fnum, escOverride) {
        const LINEAS_INFO = g.GuiaData.LINEAS_INFO;
        const getActiveScenario = g.GuiaApp ? g.GuiaApp.getActiveScenario : (n => (LINEAS_INFO[Number(n) - 1] || LINEAS_INFO[0]).esc);
        const getDefaultEntityForScenario = g.GuiaData.getDefaultEntityForScenario;
            const num = Number(ln) || 1;
            const info = LINEAS_INFO[num - 1] || LINEAS_INFO[0];
            const esc = escOverride || getActiveScenario(num);
            const esInst = (esc === 'Institucional');
            const entidad = getDefaultEntityForScenario(num, esc);
            const ctxLabel = esInst ? 'institución' : 'comunidad';
    
            if (fnum === 1) {
                return [
                    esInst
                        ? '1.1. Caracterización institucional e identidad organizacional: incluye reseña histórica, ubicación geográfica, límites cardinales, identidad organizacional (misión, visión, valores y organigrama), factores socioculturales e infraestructura tecnológica.'
                        : '1.1. Caracterización comunitaria (sin identidad organizacional): incluye reseña histórica, ubicación geográfica, límites cardinales, coordenadas, factores socioeconómicos/culturales, infraestructura y estructura organizativa del poder popular (consejo comunal/vocerías); no contempla misión, visión ni organigrama institucional.',
                    esInst
                        ? '1.2.1. Proceso de abordaje institucional: documenta el aval académico, autorización de la dirección, presentación ante el Consejo Educativo o colectivo laboral y acta suscrita.'
                        : '1.2.1. Proceso de abordaje comunitario: documenta la puerta de entrada mediante carta formal ante la vocería, aprobación en Asamblea de Ciudadanos y acta con fecha y asistentes.',
                    '1.2.2. Identificación y jerarquización de necesidades: registra la votación o matriz ponderada (urgencia, factibilidad e impacto) realizada junto a los actores del contexto.',
                    '1.2.3. Análisis del diagnóstico (FODA): identifica fortalezas, debilidades, oportunidades y amenazas respaldadas con evidencia de campo.',
                    '1.2.4. Árbol del Problema y Árbol de Propósitos: convierte el 100 % de las causas en medios y las consecuencias en fines, sin dejar enunciados negativos en Propósitos.',
                    '1.3. Descripción del problema: desarrolla la secuencia Síntomas → Causas → Pronóstico → Control con cifras reales del diagnóstico e interrogante guía.',
                    '1.4. Propósitos de la investigación: formula 1 Propósito General y Propósitos Específicos con un solo verbo infinitivo investigativo/integrativo (Diagnosticar, Determinar/Analizar, Diseñar, Implementar, Evaluar), sin tareas operativas aisladas.',
                    '1.5. Justificación: presenta párrafo introductorio y desarrolla las 6 dimensiones (social, económica, política, tecnológica, científica y ecológica) con datos verificables.',
                    '1.6. Delimitación: precisa las fronteras espacial, temporal, temática y poblacional en estricta coherencia con el cronograma Gantt (4.5).'
                ];
            }
            if (fnum === 2) {
                return [
                    '2.1. Referentes de Estudio: integra al menos 3 antecedentes recientes (autor, año, título, metodología, técnicas e instrumentos, población, resultados y aporte concreto) enlazados con conectores.',
                    `2.2. Referentes Teóricos: vincula las teorías, modelos y estándares propios de ${info.nombre} (${info.stack}) con decisiones técnicas reales del proyecto.`,
                    `2.3. Referentes Legales: ordena las normas vigentes según la Pirámide de Kelsen (CRBV → Leyes → Decretos → Normas técnicas) citando artículos y su aplicación directa en la ${ctxLabel}.`
                ];
            }
            if (fnum === 3) {
                return [
                    `3.1. Epistemología de la investigación: fundamenta con citas el Paradigma (sociocrítico), Enfoque (cualitativo participativo) y Método (IAP articulada con ${info.stack}).`,
                    '3.2. Informantes clave y sujetos significantes: distingue roles, responsabilidades y criterios intencionales de selección entre quienes informan y quienes participan activamente.',
                    '3.3. Técnicas e instrumentos de recolección: relaciona cada técnica participativa y técnica con su instrumento validado y propósito en el proyecto.',
                    '3.4. Técnicas de análisis de la información: explica categorización cualitativa, métricas técnicas, triangulación temporal, contrastación conceptual y devolución participativa.'
                ];
            }
            if (fnum === 4) {
                return [
                    '4.1. Plan de acción: establece correspondencia 1:1 entre los Propósitos Específicos (PE1–PE5) y sus acciones, responsables, recursos, duración y metas verificables.',
                    '4.2. Justificación del plan: fundamenta la racionalidad operativa y secuencia lógica de las acciones a partir de los medios del Árbol de Propósitos.',
                    `4.3. Beneficiarios: cuantifica y caracteriza por separado a los beneficiarios directos e indirectos dentro del escenario (${entidad}).`,
                    '4.4. Metas SMART: define una meta por propósito específico con cifra o porcentaje medible, indicador verificable y plazo exacto en semanas.',
                    '4.5. Cronograma de actividades (Gantt) y presupuesto: distribuye fases, hitos y recursos/costos en total concordancia con la delimitación temporal (1.6).'
                ];
            }
            if (fnum === 5) {
                return [
                    '5.1. Descripción de las actividades ejecutadas (PE1–PE5): sistematiza en tiempo pasado cada actividad ejecutada indicando fecha, participantes, procedimiento técnico, dificultad resuelta y acuerdos validados.',
                    `5.1. Evidencias técnicas, figuras APA y ficha de sistematización: incorpora artefactos propios de ${info.nombre}, figuras numeradas consecutivamente con nota APA y ficha de cierre.`
                ];
            }
            if (fnum === 6) {
                return [
                    '6.1. Triangulación de los resultados: cruza fuentes (actores, registros documentales, mediciones técnicas) en tres momentos (Antes, Durante, Después) para problema y solución, destacando convergencias y divergencias.',
                    '6.2. Contrastación de los resultados: confronta los hallazgos empíricos frente a los referentes teóricos, legales y antecedentes de la Fase II, cerrando cada tabla con síntesis crítica.'
                ];
            }
            if (fnum === 7) {
                return [
                    '7.1. Conclusiones: presenta una conclusión por cada Propósito Específico (PE1–PE5) respaldada con alcance, evidencia cuantitativa y grado de cumplimiento.',
                    '7.2. Aprendizajes del investigador: redacta en primera persona la reflexión crítica técnica, metodológica y humana derivada de la praxis IAP.',
                    `7.3. Recomendaciones: formula acciones factibles con responsable y plazo dirigidas a la ${ctxLabel}, a la universidad y a futuros investigadores.`,
                    'Referencias Bibliográficas: incluye el 100 % de autores, leyes, decretos y normas técnicas citadas en orden alfabético bajo norma APA 7.ª edición.',
                    'Anexos: ordena alfabéticamente (Anexo A, B, C...) todos los instrumentos, actas, artefactos técnicos y registros fotográficos citados en el cuerpo.'
                ];
            }
            return [];
    };
})(window);
