# Emuladores para Recreo

Copia de RetroArch y de los núcleos de libretro que usa Recreo, sacada de
[buildbot.libretro.com](https://buildbot.libretro.com) sin modificar.

Recreo instala los emuladores solo, sin que nadie tenga que hacer nada. Los descarga primero
de la publicación [Emuladores](../../releases/tag/emuladores) de este repositorio y, si no
puede, del buildbot. La copia existe porque en España las operadoras bloquean el buildbot
durante los partidos de fútbol, cuando bloquean IPs compartidas de Cloudflare.

- `nucleos.json`: núcleos y plataformas que se copian (Mac con procesador Apple y Linux x86_64).
- `espejo.mjs`: descarga todo y genera `emuladores.json` con el tamaño y el SHA-256 de cada archivo.
- `.github/workflows/espejo.yml`: lo ejecuta cada lunes, al cambiar la lista o a mano desde
  **Actions → Copia de emuladores → Run workflow**, y lo publica.

GitHub pausa las tareas programadas de los repositorios sin actividad durante 60 días. Si
pasa, la copia sigue funcionando con las versiones que tenga. Para reactivarla, lánzala a mano
desde Actions.

## Licencias

RetroArch es software libre con licencia GPLv3, y su código está en
[github.com/libretro/RetroArch](https://github.com/libretro/RetroArch). Cada núcleo tiene su
propia licencia y su código está en [github.com/libretro](https://github.com/libretro). Algunos
(snes9x, genesis_plus_gx, picodrive, fbneo, mame2003_plus) solo permiten uso no comercial.
Esta copia no tiene ningún fin comercial.
