# What the doorstep is made of

`public/line/ground.webp` holds three tiles in one picture: the swept ground, its grit close to, and the granite of the step. `ground.py` makes it from four scans by [Poly Haven](https://polyhaven.com), all CC0:

- [damp_sand](https://polyhaven.com/a/damp_sand), [clay_floor_001](https://polyhaven.com/a/clay_floor_001) and [dirt_floor](https://polyhaven.com/a/dirt_floor) for the ground
- [granite_tile_03](https://polyhaven.com/a/granite_tile_03) for the step

The strokes of the broom are drawn by the script. Red is how light it is, green how high, blue how damp.

`public/line/lamp.webp` is a small brass lamp, modelled from nothing in `lamp.py` with Blender. The picture has it twice: by the light of its own flame, and by the light of the sky. The page mixes the two while the day comes up.

To make them again: put the four `*.jpg` colour maps (1K) and the maps named in `ground.py` into `tex/`, then run `python3 ground.py`. For the lamp: `python3 lamp.py -- 512 128`, where Blender's Python module `bpy` is installed.
