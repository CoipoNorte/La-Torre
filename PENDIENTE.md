# PENDIENTE — Implementación de la Historia y segmentación del proyecto

## Objetivo
Trasladar la Historia de `Historia` al juego y separar el código en módulos
pequeños para poder cambiar el motor gráfico sin tocar la lógica.

## Arquitectura objetivo
- `src/types/` — tipos compartidos del dominio.
- `src/data/` — contenido del juego (clases, enemigos, objetos, habilidades, relatos, Historia).
- `src/game/` — lógica pura sin React: estado, exploración, combate, diálogo, postgame.
- `src/hooks/` — orquestación del estado con React (`useGame`).
- `src/components/` — interfaz por pantallas y paneles. Sin lógica de juego.
- `src/App.tsx` — solo monta la pantalla activa.

## Plan de trabajo

### Fase 1 — Base y tipos
- [x] Leer `Historia` completa y el código actual.
- [x] Crear `PENDIENTE.md`.
- [x] Crear `src/types/game.ts` con todos los tipos.
- [x] Crear `src/data/historia.ts` con codicia, partes del cuerpo, elementos,
      textos de diálogo, hoguera, postgame y finales.
- [x] Renombrar las 3 clases iniciales: Escudero, Aprendiz de Hechicero, Joven Ratero.

### Fase 2 — Lógica de juego (sin React)
- [x] `src/game/profile.ts`: perfil global, guardado y descubrimientos.
- [x] `src/game/status.ts`: estados por recurso (hambre, cordura, santidad, codicia).
- [x] `src/game/state.ts`: estadísticas efectivas, creación de partida, reliquias.
- [x] `src/game/exploration.ts`: avanzar, observar, meditar, hoguera, días y cordura.
- [x] `src/game/combat.ts`: partes del cuerpo, elementos, debilidades, IA y recompensas.
- [x] `src/game/social.ts`: modo diálogo (Sobornar, Intimidar, Hablar, Persuadir, Mochila).
- [x] `src/game/postgame.ts`: la sima de la torre, visitantes, construcción y descenso.

### Fase 3 — Orquestación e interfaz
- [x] `src/hooks/useGame.ts`: estado de React, guardado y acciones.
- [x] `src/components/`: Modal, barras, máquina de escribir y pantallas.
- [x] `App.tsx` reducido a un selector de pantalla.

### Fase 4 — Historia implementada en el juego
- [x] Tres clases iniciales con su tono de la Historia.
- [x] Recursos como monedas: Sangre (HP), Aliento (MP), Oro y Comida.
- [x] Codicia de los habitantes (Sangre, Aliento, Oro, Comida).
- [x] Dialogar o combatir en cualquier momento; soborno, intimidación,
      conversación y persuasión.
- [x] Los habitantes sin razón (locura) no negocian.
- [x] Objetivos de ataque por partes del cuerpo.
- [x] Elementos y debilidades (fuego, agua, santidad, malicia, electro, hielo, temporal).
- [x] Estados por condición: hambre, cordura, santidad, codicia.
- [x] Hogueras: descansar recupera cuerpo y cordura, pero avanza días y
      aumenta la locura y la violencia.
- [x] Roguelike: al caer se pierde el progreso de la partida.
- [x] Postgame: reinar en la sima, recibir visitantes, construir y descender
      hasta el piso 1 para hundirse en la oscuridad o salir y morir.
- [x] Narrativa y finales alineados con la Historia.

### Fase 5 — Verificación
- [x] Compilar con `npm run build` y corregir errores.
- [x] Revisar que `App.tsx` sea solo orquestación.

## Notas de diseño
- El motor gráfico solo se importa en `src/components/`.
- `src/game/` no importa React ni DOM. Se puede reutilizar con cualquier motor.
- Los datos viven en `src/data/`; la lógica en `src/game/`.
- El guardado usa IndexedDB (`src/lib/db.ts`) y es independiente de la vista.
