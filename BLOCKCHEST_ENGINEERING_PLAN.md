# BLOCKCHEST

## Plan maestro de ingeniería --- Next.js + Neon

**Documento:** `BLOCKCHEST_ENGINEERING_PLAN.md`\
**Estado:** Planificación aprobada para iniciar desarrollo\
**Producción:** `https://blockchest.falconit.xyz`\
**Hosting:** Vercel\
**Base de datos:** Neon PostgreSQL\
**Acceso:** un único usuario maestro; sin registro público\
**Objetivo:** Construir un dashboard privado de seguimiento de
patrimonio cripto mediante wallets *watch-only*.

------------------------------------------------------------------------

## 1. Visión del producto

BlockChest es una aplicación web personal para consultar y analizar el
patrimonio distribuido en wallets de Bitcoin, Ethereum, Solana y BNB
Chain.

La aplicación consolidará balances y cotizaciones en USD, mostrará la
composición del portfolio y almacenará snapshots históricos para
representar la evolución del valor de los activos a lo largo del tiempo.

### Principios del producto

1.  **Watch-only:** únicamente se registran direcciones públicas.
2.  **Privacidad:** el dashboard requiere autenticación; no debe ser
    accesible públicamente.
3.  **Precisión financiera:** cantidades y valores monetarios se manejan
    con precisión decimal.
4.  **Independencia de proveedores:** cada blockchain y proveedor de
    mercado se integra mediante adaptadores.
5.  **Responsive real:** la aplicación debe funcionar en escritorio,
    tablet y navegador móvil.
6.  **Interfaz ligera:** CSS resuelve estilos, responsive y
    microinteracciones. No se incorpora GSAP.
7.  **Componentes contenidos:** crear componentes reutilizables solo
    cuando exista una responsabilidad clara.

------------------------------------------------------------------------

## 2. Alcance funcional

### 2.1 Portfolio Overview

-   Patrimonio total consolidado en USD.
-   Valor actual por blockchain y por activo.
-   Variación de valor en 24 horas, cuando el proveedor ofrezca datos
    fiables.
-   Distribución porcentual del portfolio.
-   Resumen de balances por wallet.
-   Fecha y estado de la última sincronización.
-   Indicadores de datos desactualizados o de sincronización fallida.

### 2.2 Wallet Manager

-   Añadir y eliminar direcciones públicas.
-   Asignar nombre y categoría a cada wallet.
-   Seleccionar la red correspondiente.
-   Validar formato de dirección antes de guardarla.
-   Consultar balances y activos asociados.
-   Agrupar wallets por categorías como Cold Storage, Trading o Savings.
-   Evitar registrar dos veces la misma dirección en la misma red, salvo
    que exista una razón funcional documentada.

### 2.3 Asset Holdings

-   Símbolo y nombre del activo.
-   Red y, cuando aplique, dirección de contrato.
-   Cantidad disponible.
-   Precio unitario en USD.
-   Valor total en USD.
-   Porcentaje de participación en el portfolio.
-   Identificación de activos sin cotización disponible.

### 2.4 Market Overview

-   Precio actual de BTC, ETH, SOL y BNB.
-   Variación porcentual de 24 horas.
-   Máximo y mínimo de 24 horas, si están disponibles.
-   Histórico de precios para los períodos soportados.
-   Caché para evitar llamadas excesivas a APIs externas.

### 2.5 Portfolio Analytics

-   Evolución histórica del valor total.
-   Evolución por activo.
-   Filtros de 24H, 7D, 30D, 90D, 1Y y ALL, según disponibilidad.
-   Distribución por blockchain, wallet y activo.
-   Indicadores de cobertura del histórico.

**Advertencia financiera:** la variación del valor del portfolio no
equivale automáticamente al rendimiento de la inversión. Depósitos,
retiros y transferencias pueden modificar el valor observado. Para
calcular rendimiento ajustado por flujos de capital se necesitará
identificar y clasificar movimientos, y posteriormente implementar
métricas como TWR.

------------------------------------------------------------------------

## 3. Stack tecnológico

  -----------------------------------------------------------------------
  Área                    Tecnología              Responsabilidad
  ----------------------- ----------------------- -----------------------
  Framework               Next.js App Router      Aplicación web y
                                                  backend

  Lenguaje                TypeScript              Tipado estático

  Base de datos           Neon PostgreSQL         Persistencia cloud

  ORM                     Prisma                  Modelado y acceso a
                                                  datos

  Validación              Zod                     Validación de entradas
                                                  y respuestas

  Gráficos                Recharts                Visualización
                                                  financiera

  Iconos                  Lucide                  Iconografía

  Estilos                 CSS Modules / CSS       Diseño y responsive
                          global                  

  Animaciones             CSS transitions /       Microinteracciones
                          keyframes               

  Deployment              Vercel                  Hosting web en blockchest.falconit.xyz

  Market data             CoinGecko u otro        Cotizaciones e
                          proveedor evaluado      históricos

  Blockchain data         RPC, exploradores e     Balances y movimientos
                          indexadores             
  -----------------------------------------------------------------------

### Dependencias y criterio de uso

No instalar librerías de animación. GSAP queda fuera del proyecto.

Usar Recharts únicamente para los gráficos que aporten información
financiera. No incorporar una librería global de componentes visuales
pesada si los componentes requeridos pueden construirse con CSS y React.

Las versiones de paquetes deben ser estables y compatibles entre sí al
momento de inicializar el repositorio. Registrar las versiones
efectivamente instaladas y conservar el lockfile.

------------------------------------------------------------------------

## 4. Arquitectura de alto nivel

``` text
Browser (desktop / mobile)
        |
        v
Next.js App Router
        |
        +-- Protected UI
        |     +-- Dashboard
        |     +-- Wallet Manager
        |     +-- Assets
        |     +-- Analytics
        |     +-- Settings
        |
        +-- Server-side API / Server Actions
                |
                +-- Authentication & Authorization
                +-- Portfolio Service
                +-- Wallet Service
                +-- Blockchain Adapters
                |     +-- Bitcoin
                |     +-- Ethereum
                |     +-- Solana
                |     +-- BNB Chain
                |
                +-- Market Data Service
                |
                +-- Neon PostgreSQL
```

### Reglas arquitectónicas

-   El navegador nunca consulta directamente APIs privadas de
    proveedores.
-   Las claves API de proveedores se guardan en variables de entorno del
    servidor.
-   La conexión a Neon se realiza desde el servidor.
-   No exponer secretos mediante variables `NEXT_PUBLIC_*`.
-   El frontend consume datos normalizados, no respuestas específicas de
    cada proveedor.
-   Las operaciones de sincronización deben ejecutarse en backend.
-   Los endpoints deben validar autenticación, autorización, parámetros
    y límites de uso.
-   Las tareas programadas deben ser idempotentes y tolerar reintentos.

------------------------------------------------------------------------

## 5. Neon PostgreSQL y acceso móvil

Neon será la base de datos PostgreSQL cloud. Esto permite que los datos
estén disponibles desde distintos dispositivos, siempre que la
aplicación esté desplegada y el usuario se autentique.

**Neon no sustituye la autenticación de la aplicación.** La base de
datos almacena la información; Next.js controla el acceso. No se debe
conectar el navegador directamente a Neon ni publicar la cadena de
conexión.

### Flujo esperado

1.  Desplegar la aplicación en un hosting accesible por HTTPS.
2.  Configurar la conexión de servidor a Neon mediante `DATABASE_URL`.
3.  Implementar autenticación privada.
4.  El usuario inicia sesión desde el navegador del móvil.
5.  Next.js valida la sesión y consulta los datos autorizados en Neon.
6.  El usuario maestro puede consultar las mismas wallets y snapshots
    desde cualquier dispositivo.

### Variables de entorno orientativas

``` env
DATABASE_URL="postgresql://..."
DIRECT_URL="postgresql://..."

AUTH_SECRET="..."
MARKET_DATA_API_KEY="..."
BLOCKCHAIN_PROVIDER_API_KEY="..."
```

Los nombres definitivos dependerán de las librerías y proveedores
seleccionados. Nunca introducir valores reales en el repositorio ni en
documentación versionada.

### Neon: consideraciones

-   Usar la URL pooled para las conexiones normales de la aplicación
    serverless cuando corresponda.
-   Reservar la conexión directa para migraciones si la configuración de
    Prisma lo requiere.
-   Configurar correctamente `DATABASE_URL` y `DIRECT_URL` según la
    versión de Prisma y la guía vigente de Neon.
-   Aplicar migraciones mediante un flujo controlado.
-   No ejecutar migraciones automáticamente en cada petición.
-   Usar backups y controles de acceso disponibles en el plan de Neon.
-   No habilitar acceso público irrestricto a la base de datos.

------------------------------------------------------------------------

## 6. Seguridad y modelo watch-only

BlockChest no debe solicitar, recibir, derivar ni almacenar:

-   Claves privadas.
-   Seed phrases.
-   Keystore files.
-   Credenciales de wallets.
-   Permisos de firma o conexión para ejecutar transacciones.

Solo se almacenarán direcciones públicas, etiquetas y metadatos
necesarios para consultar balances.

Aunque las direcciones sean públicas, la asociación entre una dirección
y el usuario puede ser información sensible. BlockChest tendrá un único
usuario maestro y no ofrecerá registro público, invitaciones ni soporte
multiusuario en esta versión.

### Cuenta maestra y contraseñas

-   El correo maestro será proporcionado por el propietario durante la
    configuración inicial.
-   La contraseña maestra será definida por el propietario y nunca se
    incluirá en el código fuente, repositorio Git, prompts del agente,
    documentación ni archivos `.env.example`.
-   No almacenar contraseñas en texto plano.
-   No cifrar contraseñas de forma reversible: almacenar únicamente un
    hash generado con **Argon2id**, usando una implementación mantenida
    y parámetros seguros apropiados para el entorno de producción.
-   Verificar contraseñas con la función de verificación de la librería;
    nunca comparar hashes manualmente ni implementar criptografía propia.
-   Guardar el hash en la base de datos, asociado al único registro de
    usuario maestro.
-   Crear la cuenta mediante un script de inicialización/seed ejecutado
    de forma controlada. El script debe ser idempotente y no sobrescribir
    una cuenta existente sin una acción administrativa explícita.
-   Preferir suministrar al proceso de inicialización un hash Argon2id
    precomputado mediante una herramienta local segura. Si se utiliza
    temporalmente una contraseña para generar el hash, no dejarla
    persistida en Vercel, logs, terminales compartidos ni archivos.
-   No crear una ruta pública de registro ni una ruta pública para
    cambiar el correo maestro.
-   Definir un procedimiento administrativo de cambio de contraseña:
    generar un nuevo hash localmente y actualizar la cuenta mediante un
    comando controlado, invalidando las sesiones existentes.
-   No implementar recuperación por correo automáticamente en el MVP.
    Cualquier recuperación inicial será un procedimiento administrativo
    documentado y protegido.

### Sesiones y protección de acceso

-   Utilizar una solución de autenticación mantenida y compatible con la
    versión elegida de Next.js; no implementar un sistema criptográfico
    propio.
-   Una opción a evaluar es Auth.js con proveedor de credenciales y
    sesiones JWT, verificando la compatibilidad y configuración vigente
    antes de implementarlo.
-   Usar cookies de sesión `HttpOnly`, `Secure` en producción y `SameSite`
    apropiado; limitar su duración y permitir cerrar sesión.
-   Mantener el secreto de sesión en una variable de entorno fuerte,
    aleatoria y exclusiva del entorno.
-   Aplicar rate limiting y retrasos progresivos o controles equivalentes
    frente a intentos repetidos de inicio de sesión.
-   No revelar si el correo existe; usar mensajes de error genéricos.
-   Proteger todas las páginas y todos los endpoints en el servidor.
-   Aplicar autorización en cada operación de lectura y escritura. No
    confiar únicamente en middleware o controles visuales del frontend.
-   Validar direcciones en servidor y cliente.
-   Evitar registrar contraseñas, hashes, cookies, tokens o datos
    innecesarios en logs.
-   No devolver secretos ni detalles internos de proveedores al cliente.
-   Invalidar las sesiones al cambiar la contraseña o rotar el secreto
    de sesión.

La aplicación no tendrá funcionalidades de envío, compra, venta, firma o
transferencia.

------------------------------------------------------------------------

## 7. Integración blockchain

Las redes tienen formatos, métodos de consulta y modelos de activos
distintos. Implementar un adaptador por red.

``` text
src/services/blockchain/
  bitcoin/
    bitcoin.adapter.ts
    bitcoin.service.ts
  ethereum/
    ethereum.adapter.ts
    ethereum.service.ts
  solana/
    solana.adapter.ts
    solana.service.ts
  bnb/
    bnb.adapter.ts
    bnb.service.ts
```

### Bitcoin

Consultar UTXOs, balance confirmado y, si se decide mostrarlo, balance
no confirmado. Definir claramente qué balance se utiliza para el valor
del portfolio.

Proveedor candidato: Blockstream API o mempool.space. Evaluar límites,
disponibilidad y condiciones de uso antes de elegir.

### Ethereum

Consultar balance nativo y tokens ERC-20. Un RPC estándar puede
consultar balances nativos y contratos conocidos, pero enumerar todos
los tokens de una dirección normalmente requiere un indexador o servicio
especializado.

Proveedor candidato: Alchemy u otro proveedor compatible.

### Solana

Consultar balance SOL y tokens SPL. Para descubrir holdings de tokens de
una wallet puede ser conveniente una API indexada.

Proveedor candidato: Helius o RPC/indexador compatible.

### BNB Chain

Consultar BNB nativo y tokens BEP-20. Evaluar RPC de BNB Chain y un
indexador para descubrir holdings de tokens.

### Interfaz normalizada

``` ts
export interface WalletAssetBalance {
  walletId: string;
  walletAddress: string;
  network: "BTC" | "ETH" | "SOL" | "BNB";
  assetId: string;
  symbol: string;
  name: string;
  contractAddress?: string | null;
  decimals: number;
  balance: string;
  balanceUsd: string | null;
  priceUsd: string | null;
  fetchedAt: Date;
}
```

Usar strings decimales en los límites de datos y `Decimal` en la lógica
financiera. Evitar convertir cantidades grandes o de alta precisión a
`number` sin una razón explícita.

### Identidad de activos

No identificar un activo únicamente por su símbolo. Su identidad debe
incluir la red y, cuando corresponda, la dirección del contrato. Para
activos nativos usar un identificador interno estable por red.

------------------------------------------------------------------------

## 8. Market Data

Implementar un `MarketDataService` separado de los adaptadores
blockchain.

Proveedor inicial a evaluar: CoinGecko. Antes de fijarlo, comprobar
límites de API, cobertura histórica, disponibilidad de los activos y
condiciones del plan.

Datos requeridos:

-   Precio actual USD.
-   Cambio porcentual 24H.
-   High / low 24H cuando esté disponible.
-   Series históricas.
-   Timestamp de la cotización.
-   Fuente del dato.

### Caché inicial propuesta

  Dato                        Frecuencia inicial
  ----------------------- ----------------------
  Cotización de mercado          30--60 segundos
  Balance de wallets                1--5 minutos
  Snapshot de portfolio           15--60 minutos
  Histórico de precios      Bajo demanda y caché

Estos intervalos son configurables y deben respetar los límites reales
de cada proveedor. Mostrar la hora de actualización y no presentar datos
antiguos como si fueran actuales.

Si falla un proveedor, conservar el último dato válido identificándolo
como desactualizado; no sustituir silenciosamente datos faltantes por
cero.

------------------------------------------------------------------------

## 9. Historial: snapshots

El histórico no puede depender únicamente del balance actual.
Implementar snapshots persistentes.

### Flujo de sincronización

1.  Obtener las wallets activas.
2.  Consultar balances de cada red.
3.  Normalizar los activos.
4.  Obtener precios disponibles.
5.  Calcular valor por activo.
6.  Calcular valor consolidado.
7.  Guardar snapshots con timestamps y referencias de origen.
8.  Actualizar estado de sincronización.

### Datos que deben persistirse

-   Cantidad por wallet y activo.
-   Precio utilizado y timestamp de precio.
-   Valor calculado.
-   Valor total del portfolio.
-   Estado de sincronización.
-   Fuente de datos.
-   Errores relevantes, sin secretos.

Guardar cantidades y precios por separado. No almacenar únicamente el
total en USD, porque impediría reconstruir correctamente el histórico
por activo.

### Primera versión del histórico

La primera sincronización crea el punto inicial. Los gráficos solo
mostrarán el período durante el cual existan datos registrados.

No inventar datos anteriores ni interpolar puntos como si fueran
observaciones reales.

### Reconstrucción histórica posterior

Una fase futura puede consultar movimientos históricos y precios pasados
para intentar reconstruir balances anteriores. Esta reconstrucción debe
etiquetarse como estimada y documentar límites de cobertura, movimientos
no identificados y transferencias entre wallets propias.

------------------------------------------------------------------------

## 10. Modelo de datos inicial

Diseñar el esquema Prisma con estas entidades:

  Entidad                 Responsabilidad
  ----------------------- ------------------------------------------
  User                    Única cuenta maestra (un solo registro)
  Wallet                  Dirección pública y metadatos
  Network                 Red blockchain
  Asset                   Identidad del activo
  WalletBalanceSnapshot   Cantidad por wallet y activo a una fecha
  AssetPriceSnapshot      Precio de un activo a una fecha
  PortfolioSnapshot       Valor consolidado del portfolio
  SyncRun                 Ejecución y estado de sincronización
  UserSettings            Preferencias de interfaz de la cuenta maestra

### Reglas de integridad

-   Direcciones normalizadas según las reglas de cada red.
-   La tabla `User` tendrá una única cuenta maestra en el MVP; no
    implementar registro ni creación de usuarios desde la interfaz.
-   Restricción única apropiada para red + dirección + usuario.
-   Activos únicos mediante red + identificador de activo/contrato.
-   Índices para consultas por usuario, wallet, activo y timestamp.
-   Fechas almacenadas en UTC.
-   Relaciones y borrados explícitos; no eliminar históricos
    accidentalmente al borrar una wallet.
-   Definir si una wallet eliminada se archiva o se elimina lógicamente
    para preservar el histórico.

El esquema definitivo debe revisarse antes de generar migraciones.

------------------------------------------------------------------------

## 11. Diseño frontend

### Dirección visual

**Cyberpunk Financial Terminal:** interfaz oscura, técnica, limpia y
enfocada en lectura de datos.

Paleta inicial:

``` css
:root {
  color-scheme: dark;

  --bg-primary: #08090D;
  --bg-surface: #11141B;
  --bg-elevated: #171B24;

  --accent-primary: #D7192D;
  --accent-secondary: #FF4655;

  --text-primary: #F2F3F5;
  --text-secondary: #9299A7;

  --border-subtle: #242A35;

  --color-positive: #00D68F;
  --color-negative: #FF4655;
}
```

### Temas configurables

Incluir presets:

-   Crimson Protocol (predeterminado).
-   Cyber Green.
-   Electric Blue.
-   Violet Matrix.
-   Amber Terminal.

Implementar los temas mediante CSS custom properties. Persistir la
preferencia en `UserSettings` y cargarla de forma que se minimice el
flash del tema predeterminado al abrir la aplicación.

### Responsive con CSS clamp()

``` css
.dashboard-title {
  font-size: clamp(1.5rem, 2.5vw, 2.5rem);
}

.dashboard-grid {
  gap: clamp(0.75rem, 1.5vw, 1.5rem);
}

.dashboard-container {
  padding: clamp(1rem, 3vw, 2.5rem);
}
```

Usar CSS Grid y Flexbox con breakpoints definidos por necesidades reales
del layout. `clamp()` complementa los breakpoints; no los sustituye.

### Microinteracciones CSS

-   Transiciones de hover y focus.
-   Cambios de estado de botones.
-   Entrada discreta de paneles.
-   Indicadores de carga.
-   Transiciones de color entre temas.
-   Animación de valores solo cuando aporte legibilidad.

No incorporar GSAP. Evitar animaciones continuas, parallax excesivo,
blur pesado y fondos que comprometan rendimiento o legibilidad.

Respetar `prefers-reduced-motion`.

### Componentes visuales principales

-   `AppShell`
-   `Sidebar`
-   `Topbar`
-   `PortfolioSummary`
-   `AssetPriceCard`
-   `PortfolioPerformanceChart`
-   `AssetAllocationChart`
-   `WalletList`
-   `WalletForm`
-   `HoldingsTable`
-   `SyncStatus`
-   `ThemeSelector`

No crear componentes genéricos prematuramente. Extraerlos cuando exista
reutilización o una responsabilidad claramente independiente.

------------------------------------------------------------------------

## 12. Estructura de carpetas propuesta

``` text
blockchest/
├── public/
│   └── icons/
├── prisma/
│   └── schema.prisma
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   ├── (protected)/
│   │   │   ├── dashboard/
│   │   │   ├── wallets/
│   │   │   ├── assets/
│   │   │   ├── analytics/
│   │   │   └── settings/
│   │   ├── api/
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── ui/
│   │   ├── layout/
│   │   ├── dashboard/
│   │   ├── charts/
│   │   └── wallets/
│   ├── features/
│   │   ├── auth/
│   │   ├── portfolio/
│   │   ├── wallets/
│   │   ├── assets/
│   │   ├── market/
│   │   ├── analytics/
│   │   └── settings/
│   ├── services/
│   │   ├── blockchain/
│   │   ├── market/
│   │   ├── portfolio/
│   │   └── sync/
│   ├── lib/
│   │   ├── auth/
│   │   ├── db/
│   │   ├── validators/
│   │   └── utils/
│   ├── hooks/
│   ├── styles/
│   └── types/
├── .env.example
├── package.json
└── README.md
```

Ajustar la estructura a las convenciones de la versión de Next.js
elegida. Evitar carpetas vacías y abstracciones que no tengan una
implementación real.

------------------------------------------------------------------------

## 13. Roadmap de implementación

### Fase 01 --- Foundation & Infrastructure

**Objetivo:** establecer una base ejecutable, segura y mantenible.

Tareas:

-   Crear proyecto Next.js con App Router y TypeScript.
-   Configurar linting, formato y scripts.
-   Crear proyecto Neon PostgreSQL.
-   Configurar Prisma y conexión segura.
-   Definir variables de entorno y `.env.example`.
-   Implementar autenticación privada para una única cuenta maestra.
-   Crear la cuenta maestra mediante seed/script administrativo seguro.
-   Implementar hash Argon2id, sesiones seguras y rate limiting del login.
-   Deshabilitar registro público y recuperación pública de contraseña.
-   Definir estructura modular.
-   Crear layout protegido inicial.
-   Documentar comandos de desarrollo, build y migraciones.

**Criterios de aceptación:**

-   La aplicación inicia localmente.
-   La conexión a Neon funciona desde el servidor.
-   Las migraciones se ejecutan correctamente.
-   Las páginas y endpoints privados requieren sesión válida.
-   No existe registro público ni es posible crear un segundo usuario.
-   La contraseña nunca se almacena en texto plano; solo su hash Argon2id.
-   Ningún secreto aparece en el bundle del navegador o en Git.
-   `npm run build` finaliza sin errores.

### Fase 02 --- Design System & Dashboard UI

**Objetivo:** construir la interfaz completa usando datos mock
claramente identificados.

Tareas:

-   Implementar AppShell, navegación y layout.
-   Crear tokens CSS.
-   Implementar los cinco temas.
-   Construir tarjetas, tablas y gráficos.
-   Implementar responsive desktop y mobile.
-   Añadir estados loading, empty, error y stale.
-   Implementar microinteracciones CSS.
-   Verificar accesibilidad básica y reduced motion.

**Criterios de aceptación:**

-   Diseño consistente en las rutas principales.
-   Cambio de tema funcional y persistente.
-   No hay overflow horizontal en móvil.
-   Los datos mock están claramente separados de servicios reales.
-   No existe dependencia de GSAP.

### Fase 03 --- Wallet Management

**Objetivo:** permitir registrar y administrar wallets públicas.

Tareas:

-   Crear modelo Wallet.
-   Implementar formulario de alta.
-   Validar direcciones por red.
-   Implementar categorías y etiquetas.
-   Listar, editar, archivar y eliminar wallets.
-   Aplicar autorización en backend.

**Criterios de aceptación:**

-   Se pueden registrar múltiples wallets por red.
-   Direcciones inválidas son rechazadas.
-   Un usuario no puede acceder a wallets ajenas.
-   No se solicita información privada de wallet.

### Fase 04 --- Blockchain Integration

**Objetivo:** consultar y normalizar balances reales.

Tareas:

-   Implementar adaptador Bitcoin.
-   Implementar adaptador Ethereum.
-   Implementar adaptador Solana.
-   Implementar adaptador BNB Chain.
-   Añadir soporte para activos nativos.
-   Añadir descubrimiento de tokens según proveedores seleccionados.
-   Normalizar errores, timestamps y precisión.
-   Implementar caché y límites de llamadas.

**Criterios de aceptación:**

-   Los balances se contrastan con el proveedor correspondiente.
-   Los errores de una red no bloquean el resto del portfolio.
-   No se confunde ausencia de datos con balance cero.
-   Se identifica proveedor y momento de consulta.

### Fase 05 --- Market Data

**Objetivo:** obtener cotizaciones fiables.

Tareas:

-   Evaluar y seleccionar proveedor.
-   Implementar MarketDataService.
-   Consultar precios USD.
-   Obtener variación 24H.
-   Implementar caché y control de cuota.
-   Persistir precios históricos.
-   Manejar activos sin precio.

**Criterios de aceptación:**

-   Los precios muestran timestamp.
-   Los datos desactualizados se identifican.
-   Los fallos del proveedor no generan valores ficticios.
-   Las llamadas respetan los límites del proveedor.

### Fase 06 --- Portfolio Analytics & Snapshots

**Objetivo:** construir el histórico del patrimonio.

Tareas:

-   Implementar proceso de sincronización.
-   Guardar balances históricos.
-   Guardar precios históricos.
-   Calcular valores por activo y total.
-   Implementar snapshots programados.
-   Construir gráficos por período.
-   Implementar distribución y rendimiento descriptivo.

**Criterios de aceptación:**

-   Cada punto histórico procede de datos persistidos.
-   Se conserva la cantidad y el precio usados en cada valoración.
-   Se identifica la cobertura temporal real.
-   No se etiqueta variación de valor como rendimiento ajustado por
    flujos.

### Fase 07 --- Hardening & Deployment

**Objetivo:** preparar BlockChest para uso cotidiano desde escritorio y
móvil.

Tareas:

-   Pruebas unitarias y de integración.
-   Pruebas de autorización.
-   Revisión de secretos y variables de entorno.
-   Optimización de consultas y caché.
-   Configuración de tareas programadas.
-   Despliegue HTTPS.
-   Verificación móvil.
-   Logs y monitorización de sincronizaciones.
-   Documentación operativa.

**Criterios de aceptación:**

-   La app funciona desde navegador móvil.
-   El acceso requiere autenticación de la única cuenta maestra.
-   No existe registro público ni exposición de información privada.
-   Los jobs pueden reintentarse sin duplicar snapshots.
-   Se puede diagnosticar una sincronización fallida.
-   Build y pruebas críticas pasan.

------------------------------------------------------------------------

## 14. Estrategia de sincronización

La sincronización debe estar separada de la carga de páginas.

No ejecutar consultas a cuatro blockchains y al proveedor de precios
cada vez que el usuario abre el dashboard.

Implementar un servicio de sincronización que:

1.  Seleccione wallets activas.
2.  Consulte redes con límites de concurrencia.
3.  Normalice balances.
4.  Consulte precios en lote cuando sea posible.
5.  Persista snapshots.
6.  Registre estado, duración y errores.
7.  Actualice la fecha de última sincronización.

La ejecución programada puede realizarse mediante un mecanismo cron del
hosting o un servicio de jobs. Proteger el endpoint de cron con un
secreto de servidor. Implementar idempotencia, control de concurrencia y
reintentos limitados.

La frecuencia definitiva dependerá de los límites del plan de hosting,
Neon y proveedores externos.

------------------------------------------------------------------------

## 15. Estrategia de testing

-   Unit tests para validadores de direcciones.
-   Unit tests para normalización de balances.
-   Unit tests para cálculos decimales.
-   Unit tests para valoración del portfolio.
-   Integration tests para repositorios y servicios.
-   Tests de autorización entre usuarios.
-   Tests para respuestas incompletas o fallidas de proveedores.
-   Tests de idempotencia de snapshots.
-   Tests responsive y smoke tests de rutas principales.

Los servicios blockchain deben poder probarse con fixtures y respuestas
simuladas sin depender de llamadas reales en cada ejecución de test.

------------------------------------------------------------------------

## 16. Instrucciones de trabajo para Antigravity

Antigravity debe actuar como agente implementador siguiendo este
documento como fuente de requisitos.

### Reglas obligatorias

1.  Leer el documento completo antes de modificar el repositorio.
2.  Trabajar una fase a la vez.
3.  Antes de cada fase, presentar un breve plan de archivos, cambios y
    dependencias.
4.  No implementar funcionalidades de fases futuras sin autorización.
5.  No inventar datos de wallets, precios, transacciones ni resultados
    de APIs.
6.  Los mocks deben estar identificados y aislados.
7.  No introducir claves privadas ni funciones de firma.
8.  No exponer claves API o conexión Neon en el cliente.
9.  No instalar dependencias sin justificar su necesidad.
10. No usar GSAP.
11. No sustituir decisiones arquitectónicas sin explicar impacto y
    solicitar aprobación.
12. Ejecutar lint, tests disponibles y build al cerrar cada fase.
13. Corregir errores introducidos por la implementación antes de
    declarar una fase completada.
14. Mantener este documento y el README actualizados si se aprueban
    cambios.
15. Entregar un resumen de archivos modificados, decisiones, pruebas y
    pendientes al terminar cada fase.

### Protocolo de finalización de fase

Antigravity debe informar:

-   Qué se implementó.
-   Qué archivos se crearon o modificaron.
-   Qué dependencias se agregaron y por qué.
-   Qué comandos se ejecutaron.
-   Resultado de lint, tests y build.
-   Qué criterios de aceptación se verificaron.
-   Qué limitaciones o decisiones quedan pendientes.

No declarar una fase completada si sus criterios de aceptación no fueron
comprobados.

------------------------------------------------------------------------

## 17. Dominio y despliegue de producción

El dominio oficial de producción será:

`https://blockchest.falconit.xyz`

El dominio principal `falconit.xyz` permanece independiente. BlockChest
se desplegará como un proyecto separado de Vercel asociado al subdominio.

### Configuración de Vercel

1. Crear un proyecto Vercel para el repositorio de BlockChest.
2. Conectar el repositorio Git y configurar el framework Next.js.
3. Añadir `blockchest.falconit.xyz` en la configuración de dominios del
   proyecto Vercel.
4. Configurar el registro DNS solicitado por Vercel en el proveedor que
   gestione la zona DNS de `falconit.xyz`. No asumir que el DNS se
   administra en Vercel solo porque el dominio principal se utiliza allí.
5. Esperar la verificación del dominio y el certificado HTTPS.
6. Configurar variables de entorno separadas para Development, Preview y
   Production.
7. Configurar Neon y proveedores externos únicamente en el entorno de
   servidor.
8. Verificar que el dashboard redirige al login cuando no existe sesión.

No publicar el dashboard como contenido estático ni confiar en que un
subdominio difícil de adivinar sea una medida de seguridad.

### Variables de entorno orientativas

```env
DATABASE_URL="..."
DIRECT_URL="..."
AUTH_SECRET="..."
BLOCKCHEST_ADMIN_EMAIL="..."
BLOCKCHEST_ADMIN_PASSWORD_HASH="..."
MARKET_DATA_API_KEY="..."
BLOCKCHAIN_PROVIDER_API_KEY="..."
CRON_SECRET="..."
```

`BLOCKCHEST_ADMIN_PASSWORD_HASH` representa un hash Argon2id, nunca la
contraseña original. Los nombres definitivos se ajustarán a las
herramientas elegidas. No incluir valores reales en Git ni en
`.env.example`. Si el seed utiliza un hash generado localmente, eliminar
la necesidad de una contraseña en texto plano en el entorno de
producción.

### Criterios de despliegue

-   La URL canónica de producción es `https://blockchest.falconit.xyz`.
-   HTTPS está activo y las cookies de sesión son seguras.
-   Las variables sensibles solo están disponibles en el servidor.
-   Las rutas privadas no son accesibles sin autenticación.
-   El sitio no debe indexarse en buscadores; configurar `noindex` como
    defensa adicional, sin considerarlo un control de acceso.
-   La app debe poder abrirse y utilizarse desde navegador móvil.

---

## 18. Orden recomendado de inicio

No comenzar conectando cuatro blockchains simultáneamente.

Primero completar la Fase 01. Después desarrollar la Fase 02 con datos
mock, para validar el lenguaje visual y la experiencia responsive antes
de introducir complejidad de proveedores.

A continuación, implementar Wallet Management y conectar una blockchain
piloto. Validar el patrón de adaptadores y después replicarlo para las
demás redes.

**Primera tarea autorizada:** Fase 01 --- Foundation & Infrastructure.

**No iniciar Fase 02 hasta que la Fase 01 esté validada.**

------------------------------------------------------------------------

## 19. Decisiones de alcance pendientes de confirmar

Estas decisiones deben quedar explícitas antes de implementar las fases
correspondientes:

-   Alcance de tokens: solo activos nativos o también ERC-20, SPL y
    BEP-20.
-   Proveedor definitivo para cada blockchain.
-   Proveedor definitivo de precios y cobertura histórica.
-   Frecuencia real de sincronización.
-   Política de archivo y conservación de wallets eliminadas.
-   Si se requiere reconstrucción histórica anterior al primer snapshot.

No bloquear la configuración inicial por decisiones que todavía no sean
necesarias. Registrar las alternativas y avanzar únicamente con
decisiones reversibles.

------------------------------------------------------------------------

**Fin del documento --- BLOCKCHEST Engineering Plan**
