# Caos en la Autopista · Costa 01

[Jugar en el navegador](https://oliiveer18.github.io/Choke-choke-/) · [Plan de producción](ROADMAP.md)

Costa 01 es el único juego del proyecto. Conducción libre 3D con tráfico, nitro y daños en los guardarraíles. Requiere WebGL y conexión para cargar Three.js.

Pulsa **Conducir** para arrancar con el MAGMA V8. Usa las flechas y el rayo en móvil, o las flechas y la barra espaciadora en teclado. El botón ↻ reinicia y Ⅱ pausa.

Para probar localmente ejecuta `python3 -m http.server 8000` y abre [localhost](http://localhost:8000/). La entrada es `index.html`. La dirección antigua `costa.html` redirige a la misma partida inicial.

El modelo [MAGMA V8](assets/magma.glb) se genera con Blender 4.3 desde la raíz mediante `blender -b --python art/magma.py`. El cargador está adaptado a la exportación estática de este modelo.
