# BLOCKCHEST — FRONTEND VISUAL OVERHAUL
## Plan de Ingeniería de Estilo
**Dirección visual:** Cyberpunk Industrial + Financial HUD  
**Estado:** Propuesta lista para revisión e implementación controlada  
**Alcance:** Rediseño visual del frontend existente, sin alterar la lógica funcional.

## 1. Objetivo

Elevar BlockChest desde un dashboard oscuro funcional hacia una terminal financiera privada con identidad cyberpunk industrial. Mejorar identidad, jerarquía de datos, profundidad visual, consistencia, legibilidad y experiencia responsive.

Principio rector: **cyberpunk controlado, no saturación de neón**. La estética debe surgir de la composición, el contraste, los bordes técnicos, la iluminación ambiental y la visualización de datos.

Distribución orientativa: 75 % superficies oscuras, 15 % estructura y contraste, 10 % acentos e iluminación. Es una guía, no una regla rígida.

## 2. Alcance y límites

### Incluido
- Auditoría del frontend y sus estilos actuales.
- Design tokens, paleta, tipografía y temas.
- App shell, sidebar y topbar.
- Dashboard, tarjetas, tablas, gráficos y formularios.
- Estados loading, empty, error, stale, synced y offline.
- Microinteracciones CSS, responsive y accesibilidad.

### Fuera de alcance
No modificar autenticación, Argon2id, sesiones, autorización, Neon, Prisma, esquema de datos, servicios/adaptadores blockchain, APIs de proveedores, sincronización, snapshots, fórmulas financieras, endpoints ni contratos API.

No añadir acciones de compra, venta, envío, firma o transferencia. BlockChest sigue siendo una aplicación **watch-only**.

Si una incompatibilidad funcional obliga a considerar un cambio fuera del alcance, detenerse y solicitar autorización.

## 3. Dirección de arte

**Cyberpunk Industrial + Financial HUD**

Referencias conceptuales:
- Terminal financiera de ciencia ficción.
- Consola de monitorización de activos digitales.
- Arquitectura industrial oscura.
- Interfaces HUD con geometría técnica.
- Paneles densos, pero legibles.
- Iluminación crimson localizada y acentos cyan limitados.

La interfaz debe transmitir precisión, control, privacidad y monitorización.

### 3.1 Paleta propuesta

```css
:root {
  color-scheme: dark;

  --bc-bg: #07090D;
  --bc-bg-elevated: #0B0E14;
  --bc-surface: #10151D;
  --bc-surface-raised: #151C26;
  --bc-surface-hover: #1A2330;

  --bc-crimson: #F0203D;
  --bc-crimson-bright: #FF304F;
  --bc-crimson-deep: #A90F2A;
  --bc-crimson-soft: rgba(240, 32, 61, 0.14);

  --bc-cyan: #36D9F5;
  --bc-cyan-soft: rgba(54, 217, 245, 0.12);

  --bc-positive: #00D69A;
  --bc-negative: #FF4058;
  --bc-warning: #FFB84D;
  --bc-info: #62B8FF;

  --bc-text-primary: #F3F5F8;
  --bc-text-secondary: #A1ACBC;
  --bc-text-muted: #697587;
  --bc-text-disabled: #46505E;

  --bc-border: #242D3A;
  --bc-border-strong: #354255;
  --bc-border-crimson: rgba(240, 32, 61, 0.55);
  --bc-border-cyan: rgba(54, 217, 245, 0.35);

  --bc-shadow-panel: 0 12px 36px rgba(0, 0, 0, 0.28);
  --bc-glow-crimson: 0 0 18px rgba(240, 32, 61, 0.16);
  --bc-glow-cyan: 0 0 16px rgba(54, 217, 245, 0.12);
}
```

Los tokens son una propuesta inicial. Antigravity debe contrastarlos con el CSS real, comprobar contraste y evitar duplicar variables equivalentes.

Reglas semánticas:
- Crimson: marca, selección activa, bordes de énfasis y acciones primarias.
- Cyan: datos técnicos, timestamps y detalles HUD.
- Verde: variaciones positivas y estados correctos de conexión/sincronización.
- Rojo semántico: variaciones negativas y errores.
- Ámbar: advertencias o datos incompletos.
- Neutros: superficies, texto y estructura.

No comunicar estados únicamente mediante color.

## 4. Sistema de diseño

### 4.1 Tipografía
Familias sugeridas:
- Rajdhani: títulos y encabezados puntuales.
- Inter: texto general, navegación y controles.
- JetBrains Mono: cantidades, precios, porcentajes, timestamps y datos técnicos.

Reutilizar fuentes ya instaladas si son equivalentes. No añadir dependencias tipográficas innecesarias.

Escalas orientativas:
| Token | Uso | Escala |
|---|---|---|
| `--bc-font-display` | Títulos principales | `clamp(1.65rem, 2.4vw, 2.35rem)` |
| `--bc-font-heading` | Títulos de panel | `clamp(1rem, 1.2vw, 1.2rem)` |
| `--bc-font-body` | Interfaz | `0.875rem` |
| `--bc-font-caption` | Metadata | `0.75rem` |
| `--bc-font-metric` | Valor principal | `clamp(2rem, 3.4vw, 3rem)` |
| `--bc-font-mono` | Datos numéricos | `0.8125rem` |

No sacrificar legibilidad para conseguir una apariencia de terminal.

### 4.2 Espaciado
Usar una escala basada en múltiplos de 4 px:

```css
:root {
  --bc-space-1: 0.25rem;
  --bc-space-2: 0.5rem;
  --bc-space-3: 0.75rem;
  --bc-space-4: 1rem;
  --bc-space-5: 1.25rem;
  --bc-space-6: 1.5rem;
  --bc-space-8: 2rem;
  --bc-space-10: 2.5rem;
  --bc-space-12: 3rem;
}
```

### 4.3 Radios y geometría
- Paneles: 8–12 px.
- Inputs y botones: 5–8 px.
- Badges pill cuando corresponda.
- Bordes finos y visibles.
- Esquinas diagonales solo en elementos de marca seleccionados.

No aplicar `clip-path` indiscriminadamente: puede recortar contenido y focus rings.

### 4.4 Profundidad
Tres niveles: background, surface y elevated. Diferenciarlos mediante pequeñas variaciones de luminosidad, bordes de 1 px, sombras suaves y gradientes radiales muy sutiles. Evitar blur excesivo, glassmorphism intenso y fondos que compitan con los datos.

## 5. App Shell

### Sidebar
- Fondo `--bc-bg-elevated` y separador vertical fino.
- Identidad BlockChest y símbolo geométrico.
- Iconos Lucide consistentes.
- Estado activo con fondo crimson translúcido y borde de énfasis.
- Hover discreto.
- Zona inferior para sincronización y recordatorio watch-only.
- En móvil, convertir a drawer o navegación compacta según la arquitectura existente.

No cambiar rutas ni permisos.

### Topbar
- Etiqueta `WATCH-ONLY TERMINAL`.
- Estado de conexión/sincronización.
- Usuario maestro y cierre de sesión.
- Mantener solo controles que ya existan. No añadir funciones ficticias.

### Área de contenido
- Ancho útil optimizado para dashboard.
- Márgenes adaptables con `clamp()`.
- Jerarquía consistente de títulos y subtítulos.
- Espaciado uniforme entre secciones.

## 6. Dashboard: rediseño de componentes

### Portfolio Overview
Título principal con mayor presencia, descripción secundaria y acción de sincronización conservando su comportamiento. El estado de snapshots debe ser visible, pero no dominar la pantalla.

### Portfolio Summary / Net Worth
Debe ser el componente de mayor jerarquía:
- Panel elevado con borde crimson localizado.
- Patrimonio en tipografía monoespaciada grande.
- Variación observada 24h en badge semántico.
- Metadata de origen y timestamp.
- Submétricas: wallets activas, redes cubiertas, activos con precio y activos sin precio.

No alterar cálculos ni significado de las variaciones. Si existe una preferencia para ocultar valores, conservarla en todas las vistas.

### Portfolio Valuation History
- Título, subtítulo y selector de período.
- Línea crimson y área bajo curva discreta.
- Gridlines tenues.
- Tooltip legible con timestamp y valor.
- Ejes en tipografía mono.
- Estado vacío cuando no existan suficientes snapshots.

No fabricar puntos históricos ni presentar interpolaciones como observaciones reales.

### Allocation
- Donut chart y leyenda con nombre, porcentaje y valor.
- Colores distinguibles.
- Conservar agrupaciones existentes (Network, Asset, Wallet).
- Tooltips accesibles.
- Usar exclusivamente los datos reales.

### Persisted Holdings & Valuation
- Tabla compacta y legible.
- Símbolo/nombre, red, cantidad, precio, valor, peso y fuente/timestamp.
- Números alineados y con tipografía mono.
- Hover de fila discreto.
- En móvil, scroll horizontal controlado o presentación alternativa sin perder campos.

### Market Overview
- Cards uniformes para BTC, ETH, SOL y BNB.
- Símbolo, nombre, precio, variación 24h, máximos/mínimos si existen, proveedor y hora.
- Mini sparkline solo si hay una serie real disponible. No crear gráficos decorativos con datos inventados.

## 7. Páginas secundarias

### Wallets
Listado agrupado por red cuando aplique; categorías Cold Storage, Trading y Savings con badges; dirección pública en mono; acciones existentes; estados activa, archivada o error. Evitar desbordamientos de direcciones.

### Assets
Identificación por símbolo y red; cantidad, precio y valoración; estado explícito para activos sin precio; conservar filtros existentes.

### Analytics
Gráficos modulares, selectores consistentes, tooltips y leyendas coherentes. Distinguir valoración observada de rendimiento ajustado por flujos. Mostrar estados vacíos si no hay historial suficiente.

### Settings
Secciones agrupadas en paneles, inputs y toggles con estados completos, selector de tema y mecanismos de guardado actuales.

## 8. Sistema de temas

Conservar los cinco temas:
1. Crimson Protocol — predeterminado.
2. Cyber Green.
3. Electric Blue.
4. Violet Matrix.
5. Amber Terminal.

Cada tema debe cambiar tokens semánticos de acento y estados relacionados, no reescribir cada componente. Mantener fondos y superficies compartidos para conservar la identidad de BlockChest.

Requisitos:
- Un punto central de definición por tema.
- Contraste revisado.
- Persistencia existente intacta.
- Evitar flash del tema incorrecto al cargar.
- No duplicar hojas CSS completas.

## 9. Motion design

Usar CSS transitions y keyframes. **No incorporar GSAP.**

```css
:root {
  --bc-motion-fast: 140ms;
  --bc-motion-normal: 200ms;
  --bc-motion-slow: 280ms;
  --bc-ease-standard: cubic-bezier(0.2, 0.7, 0.2, 1);
}
```

Permitido: hover de botones/cards, cambios de borde y color, focus, entradas discretas si no afectan rendimiento, indicador de sync mientras una operación real está en curso.

Evitar: parallax continuo, fondos pesados, glows pulsantes en todos los componentes, animaciones que distraigan, contadores que alteren la percepción de cifras financieras.

Respetar movimiento reducido:

```css
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    scroll-behavior: auto !important;
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

## 10. Responsive

Breakpoints orientativos, ajustar tras auditar:

```css
@media (max-width: 639px) {}
@media (min-width: 640px) and (max-width: 1023px) {}
@media (min-width: 1024px) {}
@media (min-width: 1440px) {}
```

Reglas:
- `clamp()` para tipografía, espacios y métricas cuando aporte valor.
- Grid para composición y Flexbox para alineación local.
- Sidebar adaptada al viewport.
- Cards reorganizadas por columnas.
- Estrategia móvil explícita para tablas.
- Controles táctiles de tamaño suficiente.
- Sin overflow horizontal accidental.
- No ocultar información financiera importante solo para simplificar móvil.

## 11. Accesibilidad

- Contraste suficiente.
- Focus visible y navegación por teclado.
- Labels asociados a inputs.
- Botones con nombres accesibles.
- Iconos decorativos ocultos a tecnologías asistivas cuando corresponda.
- No depender solo del color para estados.
- Zoom y tamaños de texto utilizables.
- Respetar `prefers-reduced-motion`.

## 12. Arquitectura de estilos

Antigravity debe inspeccionar la estructura real. Organización orientativa, no mandato de crear carpetas si ya existe una convención:

```text
src/
  styles/
    tokens.css
    themes.css
    base.css
    utilities.css
  components/
    layout/
    dashboard/
    charts/
    wallets/
    assets/
    ui/
```

Reglas:
- Reutilizar componentes y convenciones actuales.
- No duplicar componentes.
- No instalar otra biblioteca UI sin justificación y aprobación.
- No reemplazar Recharts ni librerías existentes por motivos estéticos.
- Mantener el enfoque CSS actual (Modules/global) salvo justificación técnica.
- Evitar selectores globales frágiles y `!important` como solución habitual.
- No introducir estilos inline masivos.

## 13. Fases de ejecución

### Fase 00 — Frontend Audit & Visual Baseline
1. Leer README y documentación.
2. Inspeccionar layouts, páginas y componentes.
3. Identificar sistema de estilos y tokens.
4. Identificar librerías de iconos y gráficos.
5. Mapear páginas y componentes compartidos.
6. Revisar cinco temas y persistencia.
7. Identificar estados visuales existentes.
8. Tomar capturas de referencia desktop y móvil.
9. Documentar archivos y riesgos.

**Entregable:** informe de auditoría con archivos reales que se modificarían. No hacer cambios todavía.

**Aceptación:** inventario fiel al repositorio; no presupone archivos inexistentes.

### Fase 01 — Design Tokens & Visual Foundation
Definir tokens de color, tipografía, escalas, espaciado, radios, bordes, sombras, niveles de superficie y estados. Integrar Crimson Protocol y adaptar los otros cuatro temas. Verificar contraste.

**Aceptación:** tokens funcionales; temas y persistencia intactos.

### Fase 02 — App Shell & Navigation
Rediseñar sidebar, topbar, identidad, estado de sync y área de contenido. Adaptar navegación móvil.

**Aceptación:** rutas y logout funcionan; layout usable en escritorio y móvil.

### Fase 03 — Dashboard Visual Overhaul
Aplicar el sistema al encabezado, net worth, submétricas, historial, allocation, holdings y market overview.

**Aceptación:** cifras, períodos, timestamps, tooltips, estados y acciones coinciden con la implementación funcional previa. Ningún dato demo se introduce en producción.

### Fase 04 — Secondary Pages
Rediseñar Wallets, Assets, Analytics y Settings, además de formularios, tablas, filtros y estados compartidos.

**Aceptación:** todas las páginas mantienen jerarquía y responsive coherentes.

### Fase 05 — Motion, Responsive & Accessibility
Añadir microinteracciones CSS, focus, reduced motion, responsive y validación de overflow, tablas y contraste de temas.

**Aceptación:** no hay regresiones de usabilidad ni movimiento innecesario.

### Fase 06 — Visual QA & Regression
Ejecutar lint, tests y build; revisar consola, hidratación, capturas antes/después, navegación, auth/logout, sincronización, datos reales y móvil.

**Aceptación:** build correcto, funcionalidades intactas y documentación actualizada.

## 14. Protocolo de Antigravity

1. Leer este documento completo y auditar el repositorio.
2. Trabajar una fase a la vez.
3. Antes de cada fase, presentar archivos a modificar, componentes afectados y riesgos.
4. Esperar autorización antes de iniciar cada fase.
5. No avanzar fases por iniciativa propia.
6. No asumir nombres de archivos, rutas, componentes o variables.
7. No cambiar lógica de negocio, APIs, modelos, DB ni proveedores.
8. No modificar autenticación ni seguridad.
9. No añadir botones ni funciones ficticias.
10. No introducir datos falsos en producción.
11. No usar GSAP ni animaciones pesadas.
12. Justificar dependencias nuevas.
13. Preservar los cinco temas y su persistencia.
14. Ejecutar validaciones al finalizar cada fase.
15. Corregir errores antes de declarar completada una fase.
16. Mantener documentación actualizada.

Informe obligatorio al finalizar cada fase:
- Archivos modificados.
- Componentes afectados.
- Decisiones visuales y técnicas.
- Pruebas ejecutadas y resultados.
- Criterios cumplidos.
- Problemas pendientes.
- Confirmación de que no se alteró lógica funcional.

## 15. Checklist global

### Visual
- [ ] Identidad Cyberpunk Industrial + Financial HUD aplicada.
- [ ] Crimson como acento de marca; cyan técnico y limitado.
- [ ] Estados semánticos distinguibles.
- [ ] Jerarquía de cifras y títulos mejorada.
- [ ] Profundidad sin exceso de efectos.
- [ ] Sidebar, topbar, tablas y gráficos coherentes.

### Funcional
- [ ] Login, logout y protección de rutas intactos.
- [ ] Wallets conservan operaciones actuales.
- [ ] Dashboard usa datos reales.
- [ ] Sync conserva comportamiento.
- [ ] Gráficos conservan datos y filtros.
- [ ] Market Overview conserva proveedor y datos.
- [ ] Settings y temas conservan persistencia.
- [ ] No hay acciones de compra, venta o transferencia.

### Técnico
- [ ] Sin cambios de esquema de DB.
- [ ] Sin cambios de endpoints o contratos API.
- [ ] Sin secretos expuestos al cliente.
- [ ] Sin dependencias innecesarias.
- [ ] Responsive y reduced motion validados.
- [ ] Lint y build correctos.
- [ ] Sin errores de hidratación o consola atribuibles al rediseño.

## 16. Primera tarea autorizada

**Comenzar únicamente por Fase 00 — Frontend Audit & Visual Baseline.**

Antigravity debe presentar:
1. Estructura frontend real.
2. Inventario de páginas y componentes.
3. Sistema de estilos actual.
4. Implementación de temas.
5. Librerías de gráficos e iconos.
6. Archivos que propone modificar por fase.
7. Riesgos de regresión.
8. Plan de pruebas visuales y funcionales.

No debe modificar archivos durante esta auditoría. La Fase 01 queda pendiente de aprobación expresa tras revisar el informe.

---

**Resultado esperado:** BlockChest conserva su producto y comportamiento, pero adquiere una identidad visual distintiva, refinada y coherente: una terminal privada de activos digitales con estética cyberpunk industrial.
