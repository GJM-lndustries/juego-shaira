# Audio 8-bit / chiptune — juego de Julián y Shaira

Juego: https://gjm-lndustries.github.io/juego-shaira/

**Todo el audio de esta carpeta fue generado originalmente por código** (`src/generate.py`, Python + numpy): ondas pulse con distintos duty, onda triangular y ruido LFSR sintetizados desde cero, y codificado con ffmpeg (libvorbis / libmp3lame). No se descargó ni se usó audio de terceros, así que **es libre de usar** sin problemas de licencias.

Formato: 44 100 Hz, mono. Cada sonido viene en `.ogg` (Vorbis, ~96 kbps) y `.mp3` (128 kbps) para que el juego use el que prefiera.

## Archivos

| Archivo | Duración | Tamaño | ¿Loop? | Sonoridad | RMS parte activa | Pico real | Descripción |
|---|---|---|---|---|---|---|---|
| `menu.ogg` | 34.286 s | 450.9 KB | Sí | -16.0 LUFS | -15.3 dB | -1.5 dBTP | Música de menú: tierna y romántica, Do mayor, 84 BPM, 12 compases |
| `menu.mp3` | 34.286 s | 536.8 KB | Sí | -16.5 LUFS | -15.8 dB | -1.8 dBTP | Música de menú: tierna y romántica, Do mayor, 84 BPM, 12 compases |
| `carrera.ogg` | 25.600 s | 332.5 KB | Sí | -16.1 LUFS | -15.2 dB | -1.5 dBTP | Música de carrera: rápida y alegre, Sol mayor, 150 BPM, 16 compases |
| `carrera.mp3` | 25.600 s | 400.9 KB | Sí | -16.5 LUFS | -15.7 dB | -1.6 dBTP | Música de carrera: rápida y alegre, Sol mayor, 150 BPM, 16 compases |
| `batalla.ogg` | 27.429 s | 357.3 KB | Sí | -16.1 LUFS | -14.7 dB | -1.3 dBTP | Música de batalla: épica pero juguetona, La menor, 140 BPM, 16 compases |
| `batalla.mp3` | 27.429 s | 429.4 KB | Sí | -16.5 LUFS | -15.2 dB | -1.7 dBTP | Música de batalla: épica pero juguetona, La menor, 140 BPM, 16 compases |
| `final.ogg` | 22.857 s | 304.2 KB | Sí | -16.0 LUFS | -15.4 dB | -2.2 dBTP | Música del final: clímax / jefe final, Re menor, 168 BPM, 16 compases |
| `final.mp3` | 22.857 s | 358.0 KB | Sí | -16.4 LUFS | -15.8 dB | -2.7 dBTP | Música del final: clímax / jefe final, Re menor, 168 BPM, 16 compases |
| `victoria.ogg` | 4.800 s | 64.5 KB | No | -15.0 LUFS | -14.8 dB | -1.6 dBTP | Jingle de victoria: celebración corta (no se repite) |
| `victoria.mp3` | 4.800 s | 76.0 KB | No | -15.4 LUFS | -15.3 dB | -2.2 dBTP | Jingle de victoria: celebración corta (no se repite) |
| `sfx_corazon.ogg` | 0.177 s | 6.5 KB | No | n/a (muy corto) | -15.1 dB | -2.8 dBTP | Efecto: corazón recogido (blip brillante ascendente) |
| `sfx_corazon.mp3` | 0.180 s | 3.7 KB | No | n/a (muy corto) | -15.4 dB | -3.6 dBTP | Efecto: corazón recogido (blip brillante ascendente) |
| `sfx_corazon_dorado.ogg` | 0.747 s | 13.5 KB | No | -12.9 LUFS | -15.8 dB | -2.4 dBTP | Efecto: corazón dorado (arpegio chispeante ascendente) |
| `sfx_corazon_dorado.mp3` | 0.750 s | 12.7 KB | No | -13.3 LUFS | -16.2 dB | -3.2 dBTP | Efecto: corazón dorado (arpegio chispeante ascendente) |
| `sfx_golpe.ogg` | 0.341 s | 6.9 KB | No | n/a (muy corto) | -16.6 dB | -1.9 dBTP | Efecto: golpe (ráfaga de ruido + caída de tono) |
| `sfx_golpe.mp3` | 0.320 s | 6.2 KB | No | n/a (muy corto) | -16.9 dB | -2.7 dBTP | Efecto: golpe (ráfaga de ruido + caída de tono) |
| `sfx_lanzar.ogg` | 0.277 s | 7.2 KB | No | n/a (muy corto) | -15.1 dB | -5.4 dBTP | Efecto: lanzar (swoosh con barrido ascendente) |
| `sfx_lanzar.mp3` | 0.280 s | 5.3 KB | No | n/a (muy corto) | -15.4 dB | -6.7 dBTP | Efecto: lanzar (swoosh con barrido ascendente) |
| `sfx_click.ogg` | 0.067 s | 4.8 KB | No | n/a (muy corto) | -15.6 dB | -6.1 dBTP | Efecto: click de botón (blip diminuto) |
| `sfx_click.mp3` | 0.070 s | 2.1 KB | No | n/a (muy corto) | -15.5 dB | -6.7 dBTP | Efecto: click de botón (blip diminuto) |
| `sfx_correcta.ogg` | 0.547 s | 10.3 KB | No | -12.4 LUFS | -15.0 dB | -2.8 dBTP | Efecto: respuesta correcta (dos notas ascendentes) |
| `sfx_correcta.mp3` | 0.550 s | 9.8 KB | No | -12.9 LUFS | -15.4 dB | -3.1 dBTP | Efecto: respuesta correcta (dos notas ascendentes) |
| `sfx_incorrecta.ogg` | 0.547 s | 11.0 KB | No | -15.1 LUFS | -15.6 dB | -3.3 dBTP | Efecto: respuesta incorrecta (zumbido descendente) |
| `sfx_incorrecta.mp3` | 0.550 s | 9.8 KB | No | -15.5 LUFS | -16.0 dB | -3.9 dBTP | Efecto: respuesta incorrecta (zumbido descendente) |
| `sfx_subir_nivel.ogg` | 1.400 s | 21.3 KB | No | -14.9 LUFS | -14.8 dB | -4.3 dBTP | Efecto: subir de nivel (fanfarria de arpegio ascendente) |
| `sfx_subir_nivel.mp3` | 1.400 s | 22.9 KB | No | -15.3 LUFS | -15.3 dB | -4.5 dBTP | Efecto: subir de nivel (fanfarria de arpegio ascendente) |
| `sfx_cuenta_regresiva.ogg` | 0.217 s | 6.1 KB | No | n/a (muy corto) | -14.9 dB | -11.5 dBTP | Efecto: cuenta regresiva (beep, La5 ≈ 880 Hz) |
| `sfx_cuenta_regresiva.mp3` | 0.220 s | 4.5 KB | No | n/a (muy corto) | -15.4 dB | -11.9 dBTP | Efecto: cuenta regresiva (beep, La5 ≈ 880 Hz) |
| `sfx_cuenta_regresiva_go.ogg` | 0.623 s | 10.8 KB | No | -13.8 LUFS | -15.0 dB | -5.2 dBTP | Efecto: "¡ya!" final de la cuenta regresiva (beep más agudo, La6 ≈ 1760 Hz) |
| `sfx_cuenta_regresiva_go.mp3` | 0.600 s | 10.2 KB | No | -14.2 LUFS | -15.4 dB | -5.3 dBTP | Efecto: "¡ya!" final de la cuenta regresiva (beep más agudo, La6 ≈ 1760 Hz) |

Notas:
- La duración es la del audio decodificado (muestras reales). Los loops son un número exacto de compases: menu 12, carrera 16, batalla 16, final 16.
- En los `.mp3` algunos lectores muestran una duración un poco mayor (p. ej. `ffprobe` dice 34.32 s para `menu.mp3`) por el relleno propio del formato MP3; al decodificar con ffmpeg sale la duración exacta y sin desfase (0 muestras). Para loops, **se recomienda `.ogg`**, que es gapless en todos los navegadores; si se usa MP3, conviene la Web Audio API (`decodeAudioData` + `loop = true`).
- Sonoridad: la música está alrededor de −16 LUFS (−15 el jingle de victoria). Los efectos cortos no se pueden medir bien en LUFS integrado (el medidor EBU necesita ≥ 400 ms), así que para compararlos se usa el RMS de la parte activa: los efectos quedan entre −14.8 y −16.9 dB, parecidos a la música (≈ −15 dB RMS) y parejos entre sí (salvo `sfx_golpe`, ~1 dB más bajo porque hubo que bajarle el pico). Ningún archivo supera −1 dBTP de pico real.
- Los loops no llevan reverb; las colas de notas y golpes que pasan del final se envuelven al inicio (como sonarían al repetirse), así que la unión final→inicio es continua y sin clic.

## Cómo regenerar o ajustar

```bash
cd /workspace/juego-shaira-assets/src
python3 generate.py     # regenera src/wav/*.wav (maestros) y los .ogg/.mp3 de la carpeta
python3 verify.py       # revisa duración, tamaño, picos, sonoridad y uniones de loop
```

Para cambiar melodías, busca en `generate.py` las funciones `menu_song`, `carrera_song`, `batalla_song`, `final_song` y `victoria_song`: las notas se escriben por semicorcheas (`C5` = nota, `-` = sostener, `.` = silencio). Los efectos están en las funciones `sfx_*`.
