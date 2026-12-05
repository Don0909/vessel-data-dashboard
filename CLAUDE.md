# Vessel Data Dashboard

Proyecto de portfolio para la candidatura a Hefring Marine (Product Engineer). Todos los datos son simulados y las embarcaciones son ficticias.

## Estructura

- generator/: Python 3.12, solo biblioteca estándar (tests con unittest, sin dependencias). Genera los JSON en web/public/data
- web/: React + TypeScript + Vite + Tailwind v4 + TanStack Query + React Router + MapLibre GL + d3-scale/d3-shape
- mobile/: app móvil con Expo + React Native + Expo Router; lee los JSON publicados e importa tipos y funciones de web/src (alias @web)
- Demo pública: GitHub Pages, web estática que lee los JSON generados; la app móvil se publica en /mobile

## Comandos

- generator/: `python3 -m unittest` y `python3 -m vessel_data --seed 42` (escribe web/public/data, que no está en git)
- Si el cambio del generador es a propósito: `python3 -m vessel_data --seed 42 --write-manifest data-manifest.json`
- web/: npm run data, npm run format, npm run lint, npm run test, npm run build, npm run size (tras el build), npm run e2e (Playwright; necesita los datos generados)
- mobile/: npm run format, npm run lint, npm run typecheck, npm run test, npm run build:web; añadir paquetes con npx expo install
- Notas de producto: docs/product.md

## Reglas

- La web está en inglés; mis explicaciones, en español
- Nunca datos personales reales, credenciales ni afirmaciones falsas; nada que imite a Hefring ni a otra empresa real
- Colores solo con los tokens del tema (text-ink, bg-surface, etc.), nunca colores de Tailwind sueltos
- Las alertas se calculan en Python (fuente de verdad); la web solo las muestra
- Mismos datos con la misma semilla: los hashes de generator/data-manifest.json deben seguir cuadrando
- Antes de dar algo por hecho: tests de Python, format, lint, test, build, size y e2e en verde
- La página Live y Helm con ?live=1 reproducen el mes con el reloj de hoy; decirlo siempre en pantalla («Simulated»)
- Un cambio por commit, con mensaje claro
