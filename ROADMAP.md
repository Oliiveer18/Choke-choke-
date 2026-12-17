# Caos en la Autopista — Burnout Night

**Plan maestro de producción · 17 de diciembre de 2026 · Rama de trabajo `main`**

**Estado inicial** — Dirección provisional elegida. Fase 01 en pruebas. Las características y cifras de este documento son objetivos de producción, salvo donde se describe expresamente la versión actual.

En cinco segundos de juego vertical tiene que entenderse qué coche controlas, qué peligro se acerca y por qué ha salido volando ese paragolpes. La prueba decisiva será una grabación de partida en el móvil, con los controles visibles y a velocidad normal.

## Primer hito jugable

Construir un tramo urbano nocturno de **300 metros** que pueda repetirse sin cortes. Llevar a calidad final un coche protagonista, tres modelos de tráfico, la calzada, la iluminación, la cámara, la conducción, un choque destructivo, el sonido y los controles esenciales. Propuesta de reparto inicial para probar siluetas y masas distintas — deportivo, compacto, furgoneta y cisterna.

**Secuencia de prueba** — El deportivo pasa bajo una farola, esquiva un compacto por centímetros y carga nitro. Al acelerar, alcanza la esquina trasera derecha de una furgoneta y la empuja al guardarraíl. Se rompe el piloto de ese lado, se suelta el paragolpes y saltan chispas. El jugador todavía puede ver el carril libre junto a la cisterna. Repetir la maniobra por la izquierda para comprobar que los daños cambian de lado.

Antes de ampliar el catálogo, revisar una captura sin efectos, otra en pleno choque, un vídeo de la secuencia y las mediciones en móvil. Si la escena solo funciona en una imagen fija, revisar cámara, respuesta y movimiento.

## Hoja de ruta

Marcar cada fase al reunir la evidencia indicada. Las fases 0–8 construyen la primera muestra. La medición de rendimiento, las pruebas táctiles y la protección del modo online acompañan todo el desarrollo.

| Hecho | Fase y prioridad | Entrega | Criterio de aceptación |
|---|---|---|---|
| [ ] | 00 · Crítica | Cuatro conceptos y guía de arte | Comparar el mismo fotograma en A, B, C y D. Registrar la elección de Venyi y la referencia aprobada. |
| [ ] | 01 · Crítica | Base técnica y prueba 3D | Medir la versión actual y una escena WebGL equivalente en móvil. Verificar controles, reinicio y acceso a los modos existentes. Decidir la migración con esos datos. |
| [ ] | 02 · Crítica | Primer coche definitivo | Revisar silueta, materiales, ruedas, luces y piezas separables desde la cámara real y en primer plano. |
| [ ] | 03 · Crítica | 300 m de autopista | Recorrer tres vueltas sin huecos, saltos de textura, objetos flotantes ni apariciones bruscas. |
| [ ] | 04 · Crítica | Luz, materiales y cámara | Grabar el paso bajo farolas y un puente. Conservar lectura del coche, el tráfico y los cuatro carriles. |
| [ ] | 05 · Crítica | Conducción y velocidad | Probar esquiva, frenada, derrape, nitro y recuperación con pulgares. Revisar la respuesta a distintas tasas de fotogramas. |
| [ ] | 06 · Crítica | Colisiones y destrucción | Repetir golpes frontales, laterales y traseros a dos intensidades. Verificar zona, masa, restos y una sola eliminación por víctima. |
| [ ] | 07 · Alta | Efectos y audio | Distinguir roce, golpe y destrucción por imagen y por sonido. Mantener visible la salida durante una explosión. |
| [ ] | 08 · Alta | Tráfico, IA y muestra integrada | Completar la secuencia de prueba en móvil con tres modelos de tráfico, HUD básico y resultados de rendimiento. Revisar calidad antes de ampliar. |
| [ ] | 09 · Alta | Interfaz completa | Entrar, jugar, consultar resultados y pedir revancha en vertical sin solapamientos ni controles bloqueados. |
| [ ] | 10 · Alta | Multijugador 1 contra 1 | Probar con dos dispositivos, latencia y desconexión. Comparar impactos, salud, puntuación, ganador y revancha. |
| [ ] | 11 · Media | Vehículos y cinco ambientes | Recorrer todas las transiciones sin pausas. Identificar cada vehículo por silueta y comportamiento. |
| [ ] | 12 · Media | Garaje, progresión y modos | Desbloquear, equipar, cerrar y volver a abrir. Verificar persistencia, estadísticas previas y equilibrio competitivo. |
| [ ] | 13 · Crítica | Pulido y validación | Completar la matriz de dispositivos y modos, revisar los defectos abiertos y documentar versión, límites y recuperación. |

## 00 · Dirección artística

Preparar cuatro conceptos de gameplay en **9:16**. Fijar en todos el mismo encuadre superior ligeramente inclinado, tamaño del protagonista, carriles, tráfico, punto de impacto, HUD y controles. Así se podrá comparar el tratamiento artístico por separado.

| Opción | Tratamiento | Qué observar |
|---|---|---|
| A · Cinematic Realism | Noche oscura, materiales realistas y golpes secos | Separación entre coche oscuro y asfalto |
| B · Stylized AAA | Proporciones deportivas exageradas con moderación, materiales detallados y luz cinematográfica | Identidad, volumen y lectura en pantalla pequeña |
| C · Neon Destruction | Contrastes eléctricos, ciudad futurista y destrucción expansiva | Visibilidad de peligros entre luces y partículas |
| D · Premium Arcade | Formas contundentes, colores vivos y superficies limpias | Legibilidad y sensación de peso al chocar |

**Referencia provisional — A diurna de la segunda comparativa, con formas más animadas y color más marcado.** Validar con capturas del motor. La guía resultante fijará paleta, escala, proporciones, altura e inclinación de cámara, respuesta de materiales, tipografía, intensidad de luces y ejemplos de daños. Comparar cada nueva captura con la referencia en el tamaño real de un teléfono.

## 01 · Arquitectura y continuidad

La versión de partida usa Canvas 2D, coordenadas lógicas de 420 × 760 y cuatro carriles. [game.js](js/game.js) concentra simulación y dibujo mediante formas y degradados. [index.html](index.html) carga la interfaz, el audio y PeerJS. Conservar los controles, las estadísticas guardadas y los modos individual, contra IA y online durante la transición.

- Trabajar directamente en `main` con cambios pequeños y reversibles. Anotar el commit estable antes de sustituir componentes. Evitar romper la versión jugable entre entregas.
- Separar entrada táctil y teclado, simulación de paso fijo, renderizado interpolado, cámara, audio, HUD, persistencia y red. Emitir eventos compartidos de impacto, daño y eliminación.
- Probar Three.js con WebGL en una escena representativa. Conservar temporalmente la ruta 2D para comparar y recuperar el juego si falla la inicialización. No ejecutar ambos renderizadores a la vez.
- Medir el coste de geometría, sombras, reflejos simulados, partículas 3D y posprocesado por separado antes de extender el cambio. Ante un problema, aislar primero el componente responsable.

## 02 · Vehículos

Producir modelos GLB originales o con licencia documentada. Usar geometría provisional para validar escala. El acabado final necesita curvas de carrocería, pasos de rueda, paragolpes, capó con volumen, alerón, retrovisores, matrícula, escape e interior simplificado. Detallar llantas, neumáticos con relieve y pinzas de freno de acuerdo con su tamaño visible.

Separar pintura metalizada, cristal tintado, goma, plástico, carbono y metal. Preparar luces LED, pilotos de freno y cristales con reflejos. Definir escala y ejes comunes, pivotes de ruedas y puertas, puntos de escape, zonas de daño, colisionadores sencillos y niveles de detalle. Comprobar que la forma visible coincida con la zona de impacto.

| Familia | Comportamiento y función |
|---|---|
| Muscle car | Pesado, estable al embestir y lento al corregir |
| Deportivo japonés | Ágil y preciso entre carriles |
| Superdeportivo | Gran velocidad punta y poco margen de reacción |
| SUV | Resiste golpes y ocupa más espacio |
| Todoterreno preparado | Agresivo en el contacto lateral |
| Compacto | Nervioso y fácil de desplazar |
| Policía | Persigue, coordina cierres y señala peligro con luces |
| Camión cisterna | Amenaza explosiva y origen de reacciones en cadena |
| Autobús | Obstáculo largo que condiciona adelantamientos |
| Furgoneta | Tráfico civil de masa intermedia |

## 03 · Autopista y mundo destructible

**La destrucción del entorno es parte central del primer hito.** La trayectoria de un accidente debe poder reconstruirse mirando la carretera después del golpe. Una valla doblada, una farola apagada, un surco de metal y los restos sobre el arcén deben contar el mismo accidente.

### Construcción del escenario

Combinar asfalto de tonos distintos, grietas, parches, manchas de aceite, pintura desgastada, reflectores, alcantarillas, juntas, humedad, charcos y huellas antiguas. Superponer las frenadas, arañazos y quemaduras de la partida. Los márgenes incluirán guardarraíles, barreras de hormigón, vegetación, palmeras, farolas, señales, paneles luminosos, anuncios ficticios, edificios, gasolineras, puentes, obras y conos.

Organizar el tramo en módulos conectados. Distinguir objetos móviles, elementos deformables por secciones y estructuras sólidas con daños superficiales. Reservar la zona de conducción para obstáculos cuya posición y tamaño se puedan anticipar.

### Respuesta de cada material

| Elemento | Roce o golpe leve | Impacto fuerte y consecuencia visible |
|---|---|---|
| Guardarraíl | Arañazo continuo, chispas y vibración metálica | El perfil se hunde entre postes, se doblan soportes y saltan reflectores. Queda una línea de metal expuesto. |
| Hormigón y pilares | Polvo gris y transferencia de pintura | Desconchones, árido visible, fisuras locales y fragmentos pesados al pie. El elemento estructural permanece firme. |
| Farolas | Oscilación del poste y parpadeo | Se dobla la base, cae la luminaria y se apagan su haz y su reflejo. Los faros del coche pasan a iluminar ese hueco. |
| Señales y paneles | Chapa vibrando y tornillos sueltos | El poste cede en la dirección del golpe, la placa gira y rebota. Los módulos luminosos afectados dejan de emitir. |
| Conos, balizas y barreras de obra | Goma flexible y vuelco | Se dispersan en abanico según el impulso, giran, rebotan y terminan tumbados o arrastrados. |
| Vallas, cajas y mobiliario | Traqueteo, astillas o pintura levantada | Los anclajes se rompen por tramos. Madera, plástico y chapa producen restos y sonidos distintos. |
| Cristales y marquesinas | Grieta localizada y tintineo | Se rompe el panel alcanzado, cae una lluvia breve de fragmentos y queda el marco dañado. |
| Palmeras y vegetación | Hojas desplazadas por el paso | Ramas rotas y hojas arrastradas. Los troncos grandes resisten. |
| Asfalto, charcos y arcenes | Huellas, polvo, agua pulverizada | Surcos de llanta, raspaduras de bajos, restos, hollín y marcas de incendio alineadas con el recorrido. |

### Cómo se propaga el accidente

1. **Contacto.** Obtener punto, normal, velocidad relativa, masa y material. Un roce largo dibuja una línea continua. Un golpe perpendicular concentra la deformación.
2. **Rotura.** Aplicar umbrales por material y daño acumulado. Pasar de intacto a marcado, deformado y roto cuando proceda. El segundo golpe actúa sobre el estado existente.
3. **Movimiento.** Proyectar piezas según el impulso. Dar peso, giro, rozamiento, rebote y sonido propios a cada una. Las piezas pesadas se asientan antes de convertirse en decoración estática.
4. **Reacción.** Una cisterna puede tirar balizas, romper cristales cercanos, sacudir carteles e incendiar restos. Atenuar por distancia y obstáculos. Limitar propagación y evitar que el mismo evento explote dos veces.
5. **Secuela.** Disipar humo y polvo antes de retirar huellas, fragmentos o daños. Conservar cada cambio en coordenadas del mundo mientras el tramo pueda volver a verse. Reiniciar al empezar otra partida o reciclar una sección definitivamente fuera de alcance.

Los objetos que puedan cambiar la conducción tendrán colisión coherente con su estado, identificador estable y actualización compartida en online. La IA tendrá en cuenta los obstáculos grandes. Los fragmentos pequeños serán visuales y no desviarán coches. Si una señal cae, retirar su colisión vertical. Si bloquea un carril, representar la nueva forma y conservar una salida jugable.

**Prueba obligatoria del primer tramo** — Rozar un guardarraíl, empujar una furgoneta contra una farola, barrer conos y detonar una cisterna cerca de una barrera de hormigón. Grabar antes, durante y después. Verificar metal doblado, cambio real de luz, goma desplazada, desconchones, marcas persistentes y audio por material. Volver a golpear la misma sección y comprobar que el daño continúa, sin duplicar restos ni restaurar elementos a la vista. Repetir con dos jugadores en la fase 10.

## 04–05 · Luz, cámara y conducción

- Combinar ambiente azul, farolas cálidas, faros blancos y frenos rojos proyectados sobre el suelo. Añadir sombras de contacto, oclusión ambiental simulada, niebla suave, destellos controlados y bloom selectivo. Reflejar sirenas y destellos de explosiones en coches y pavimento.
- Hacer que la iluminación recorra capó, parabrisas y techo al pasar bajo una farola. Verificar la misma pasada con la farola rota. La pintura debe conservar volumen en ambos casos.
- Seguir al coche desde arriba con perspectiva ligera, anticipación de trayectoria, suavizado y apertura progresiva al acelerar o usar nitro. Modular vibración por dirección y fuerza. Reservar la cámara lenta breve para derribos decisivos sin alterar el reloj compartido online.
- Mostrar compresión de suspensión, inclinación en curva, morro bajo al frenar y elevado al acelerar, giro de ruedas, derrape progresivo, pérdida y recuperación de agarre, rebote e inercia según masa. El coche debe responder de inmediato aunque la cámara tarde en estabilizarse.

## 06 · Destrucción del vehículo

Combinar deformaciones preparadas por zonas y físicas simplificadas. La salud orienta la gravedad global. El contacto determina la pieza afectada. Un golpe trasero derecho empieza en ese piloto y esa aleta. Evitar daños simétricos automáticos.

| Salud de referencia | Lectura visual |
|---|---|
| 100 % | Pintura y cristales intactos |
| 80 % | Arañazos y abolladuras pequeñas |
| 60 % | Cristales agrietados y ópticas dañadas en la zona alcanzada |
| 40 % | Paneles deformados, capó levantado si procede y humo de avería |
| 20 % | Piezas desprendidas y motor averiado |
| 5 % | Chispas, fuego localizado e inestabilidad |
| 0 % | Destrucción final acorde con la causa del accidente |

Puertas, capó, paragolpes, cristales, ruedas y fragmentos metálicos se desprenden con pivotes y velocidades propias. Una rueda puede rodar por el arcén y golpear conos. Vincular averías funcionales a señales claras para el jugador. Diferenciar un vuelco, un impacto contra hormigón y una explosión.

## 07 · Efectos y diseño sonoro

| Acción | Imagen | Sonido |
|---|---|---|
| Aceleración y cambio | Vibración, escape y transferencia de peso | Capas de motor por revoluciones, transmisión, turbo y descarga |
| Frenada y derrape | Pilotos intensos, marcas y humo de neumático | Chirrido según adherencia y superficie |
| Roce lateral | Chispas direccionales, pintura y virutas | Raspado continuo que termina al separarse |
| Golpe | Deformación, sacudida y fragmentos | Ataque breve, cuerpo grave y caída de piezas según material |
| Nitro y adelantamiento al límite | Llamas, estelas, apertura de cámara, ráfaga y puntuación | Empuje, viento y paso Doppler |
| Charco | Salpicadura desde las ruedas y estela húmeda | Agua desplazada según velocidad |
| Destrucción rival | Breve énfasis de cámara, restos y confirmación de eliminación | Acento de puntuación que deja oír el accidente |
| Explosión | Destello, fuego con volumen, humo, onda de restos y hollín | Grave inicial, reverberación y caída escalonada de escombros |

Ajustar origen, dirección, duración, intensidad y desaparición. Alejar sonidos con distancia, aplicar reverberación en túneles y priorizar avisos cercanos cuando coincidan varios accidentes. Explorar una banda sonora original de Detroit Trap, electrónica oscura y Drum & Bass con capas según intensidad.

## 08 · Tráfico, combate e IA

Implementar IA local de videojuego sin servicios generativos ni costes por partida. Combinar percepción de carriles y distancias, predicción de riesgo, decisiones de maniobra y control de dirección.

- Alternar conductores prudentes y agresivos. Señalizar cambios de carril y justificar frenadas por tráfico, obstáculos o accidentes. Permitir errores, pérdida de control y choques en cadena.
- Hacer que los rivales anticipen huecos, intenten encerrar al jugador y usen el peso de camiones o barreras. Coordinar patrullas para perseguir y cerrar rutas con margen de reacción.
- Premiar conducción arriesgada con nitro, adelantamientos ajustados, embestidas laterales, derribos contra el tráfico, combos, eliminaciones encadenadas y supervivencia. Atribuir cada eliminación una sola vez, incluso si interviene el entorno.
- Introducir eventos aleatorios con aviso y ruta de escape. Registrar una semilla para reproducir situaciones difíciles durante las pruebas.

## 09 · Experiencia móvil

**Menú y garaje.** Presentar el coche en 3D sobre suelo reflectante, con cámara ambiental lenta, luz nocturna, humo sutil y botones con respuesta inmediata. Priorizar jugar y elegir modo. Usar transiciones breves.

**Partida.** Velocímetro deportivo, nitro animado, estado de daños, marcador de eliminaciones, dirección de rivales, peligros próximos y combos breves. Reservar el centro para la circulación. Ajustar zonas de pulgar, áreas seguras del iPhone y pantallas altas. Comprobar dirección y nitro simultáneos, interrupciones de toque y regreso desde segundo plano. Ofrecer reducción de sacudidas y destellos.

**Resultados.** Mostrar el coche con los daños de la ronda, estadísticas, mejores eliminaciones, experiencia, dinero, desbloqueos y revancha inmediata. Conservar los daños de presentación hasta abandonar esta pantalla.

## 10 · Online

Mantener el 1 contra 1 durante la migración. Definir una autoridad de partida que resuelva colisiones, salud, puntuación y estado de objetos destructibles. Numerar eventos y descartar duplicados. Interpolar movimiento y corregir discrepancias con instantáneas de estado. Sincronizar la farola caída, el carril bloqueado y la cisterna destruida. Cada cliente puede dibujar sus propias chispas.

Probar partida privada, latencia, mensajes repetidos, pérdida de conexión, retorno al menú y revancha. Comparar ambos dispositivos tras una colisión simultánea y una explosión en cadena. Comprobar que la nueva ronda limpia daños, obstáculos, temporizadores y conexiones anteriores.

## 11 · Ruta completa

Conectar los ambientes mediante módulos precargados y transiciones graduales de luz, densidad, sonido y paisaje. Mantener el avance continuo sin pantallas de carga.

| Ambiente | Identidad | Accidente característico |
|---|---|---|
| Centro urbano | Rascacielos, luces, tráfico denso y pasos elevados | Marquesina rota y calle parcialmente a oscuras |
| Distrito industrial | Fábricas, humo, luces naranjas y obras | Vallas arrancadas y balizas dispersas |
| Túneles | Luz secuencial, paredes cercanas y eco | Raspado largo, reflectores rotos y luminarias apagadas por secciones |
| Puerto | Contenedores, grúas y vehículos pesados | Cajas abiertas y carga desplazada cerca del arcén |
| Autopista costera | Palmeras, mar, viento y ciudad distante | Guardarraíl doblado y hojas arrastradas por el tráfico |

## 12 · Progresión

Añadir garaje personal, coches desbloqueables, pintura, llantas, alerones, vinilos, luces y mejoras mecánicas con ventajas y costes comparables. Incorporar misiones, desafíos diarios, clasificaciones, estadísticas, partidas privadas y modos adicionales. Diseñar recompensas alrededor de maniobras dominadas. Versionar el guardado y comprobar la migración de estadísticas existentes antes de publicar cambios.

## 13 · Rendimiento y validación continua

**Objetivo de diseño** — 60 FPS estables, equivalentes a unos 16,67 ms por fotograma. Referencia inicial en Safari del iPhone 11 Pro y contraste en Chrome de Android. Pendiente de medición física. Una prueba de escritorio no demuestra estabilidad en iOS.

- Instanciar elementos repetidos, agrupar materiales en atlas, comprimir texturas, precalcular luz estática y reservar luz dinámica para efectos cercanos. Separar las contribuciones de farolas rompibles para apagarlas sin dejar reflejos fijos.
- Reutilizar vehículos, partículas, huellas y fragmentos. Usar niveles de detalle, descarte fuera de cámara, carga progresiva y liberación de recursos. Mantener estados compactos del daño al retirar geometría.
- Medir CPU y GPU donde sea posible, tiempos de fotograma mediano, p95 y p99, pausas superiores a 50 ms, llamadas de dibujo, objetos activos y memoria disponible para observación. Registrar también pérdida de contexto WebGL, recargas inesperadas y fase de partida.
- Comparar capturas idénticas antes y después de optimizar. Priorizar cálculo redundante, asignaciones y trabajo invisible. Revisar cualquier pérdida visible de detalle, luz o persistencia antes de aceptar el cambio.

### Protocolo propuesto de pruebas

| Prueba | Evidencia que guardar |
|---|---|
| Inicio en frío, menú y primera carrera | Tiempo de carga, versión, dispositivo, navegador y errores |
| Tres recorridos con la misma semilla | Capturas de referencia, vídeo vertical y tiempos de fotograma |
| Tráfico denso, nitro y explosiones encadenadas | Peor pausa, objetos activos, restos, visibilidad y recuperación |
| 20 minutos de conducción y 10 reinicios | Evolución del rendimiento, recursos retenidos y reinicios inesperados |
| Segundo plano, retorno y cambio de orientación | Recuperación de audio, lienzo, controles y estado |
| Solo, IA y online con dos dispositivos | Registro de daños, puntuaciones, fin de ronda y revancha |

### Seguimiento en main

En cada entrega actualizar la fase, enlazar el commit y las pruebas, describir qué se ve y qué queda pendiente. Distinguir las comprobaciones automáticas, la inspección visual y las pruebas en dispositivos físicos. Si aparece una regresión, documentar cómo reproducirla y recuperar el último estado funcional mediante una reversión del cambio afectado.

**Primera prueba — [Costa 01](costa.html)** · Conducción libre con cuatro carriles, coupé amarillo procedural, tráfico, nitro, conos y deformación local del guardarraíl. Se conserva el juego anterior. Prueba en Chromium con WebGL por software y entrada táctil simulada. Pendientes la revisión visual, las mediciones en Safari y Android y la comparación con Canvas. El circuito modular es provisional. Faltan los modelos definitivos, daños de carrocería, sonido, objetivos y red en 3D.
