# Nuestro Juego 💘 — Edición Arcade v2

Juego en línea para dos, cada uno desde su celular. Pixel art, música y efectos tipo arcade.

**Jugar:** https://gjm-lndustries.github.io/juego-shaira/

## Niveles
1. ¿Qué tanto me conoces? (preguntas sin repetir)
2. Carrera de corazones (con poderes y bombas)
3. Preguntas del corazón (calificas con corazones; si coinciden, ¡match!)
4. Guerra de almohadas y besitos (mejor de 3)
5. La gran final (carrera ×4 + pregunta final) y boleto dorado 🎟️

## Cosas
- 9 personajes originales (incluye Omni-Papá, Patria-Man y Scary), pantalla de selección arcade.
- **Modo Stand**: cada personaje invoca su stand con habilidad especial (barrera, ráfaga, tiempo detenido, láser, grito fantasma…).
- Poderes: imán, escudo, velocidad, congelar, x2, curación y triple tiro.
- Reacciones con emojis, marcador entre niveles, resultados con estadísticas, modo rápido.
- Audio de Henry (`assets/audio`, ogg/mp3) + sonidos generados por WebAudio para lo que falte. Botón de volumen arriba.
- Reconexión automática: si alguien recarga o se le cae el internet, vuelve donde iba; si el que manda se desconecta, el otro toma el control.

## Técnico
HTML/CSS/JS estático, sin build. Supabase Realtime + tabla `juego_rooms` (solo la llave pública va en el frontend).
