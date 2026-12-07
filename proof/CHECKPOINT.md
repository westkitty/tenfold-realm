# Terrain and rendering checkpoint

The rebuilt standalone file passed the offline journey and emulated touch replays on cloud Chrome with SwiftShader. The journey checks ten regions, all four bosses, six interior passages, the ending, and a save/reload. It uses placement at some landmarks and is not a complete natural walk.

Matched software-rendering diagnostic: 800 × 500 at device scale 1, 12 requestAnimationFrame intervals per camera. Compare these relative costs only; this is not a MacBook or phone FPS result. Previous draw counts are omitted here because its bloom pass can mask scene counters.

| View | Prior median / p95 ms | Checkpoint median / p95 ms | Checkpoint calls |
| --- | ---: | ---: | ---: |
| Vale | 1233 / 1367 | 833 / 900 | 106 |
| Elderwood | 1500 / 1567 | 1017 / 1117 | 82 |
| Crystal Deep | 1508 / 1550 | 442 / 1317 | 49 |
| Astral Reach | 467 / 900 | 300 / 800 | 23 |

Both the Three.js and OpenLife notices are included in the build and published alongside it.
