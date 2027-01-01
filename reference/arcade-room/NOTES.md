# 1990s arcade room: what to copy

Reference for the 3D main menu (see CLAUDE.md, "3D main menu"). The screenshots in this folder are
Google Images result pages saved for private study. They are git-ignored, never shipped, and never
traced or copied into the product: the room is built from our own shapes and textures.

Images:
- `01`, `02`: search "1990s video game arcade interior neon carpet cabinets" (styled, moodier)
- `03`, `04`: search "real photo 1990s video arcade interior cabinets row dark room" (closer to real rooms)

## What makes it read as a 90s arcade

1. **The room is dark; the machines are the light.** Black ceiling (often low dropped tiles), dark walls.
   Almost all light comes from screens, lit marquees and neon tubes. Colour pools spill from each screen
   onto the floor and the next cabinet.
2. **The carpet is the star.** The famous black carpet with a scatter of neon shapes: stars, circles,
   squiggles, planets, confetti, in electric blue, purple, pink, teal, orange. It carries most of the
   colour in the lower half of the picture. Do this procedurally with a canvas texture.
3. **Cabinets in rows.** Tight rows down both walls (and back to back), with one aisle, so the eye runs
   to a vanishing point. Strong repetition: many cabinets, each with a different side-art colour.
4. **Cabinet look.** Dark body, vivid painted side art, bright backlit marquee on top, a tilted glowing
   CRT, a black control panel with a joystick and coloured round buttons, a coin door with a lit slot.
5. **Mixed machines.** Pinball rows, an air hockey table, a claw machine, a racing sit-down cabinet,
   a prize counter with lit glass cases, a ticket machine.
6. **Neon signs and edge light.** Tube signs ("ARCADE", "GAME ON", "PLAY") and a pink/cyan strip of light
   along the ceiling edge or cove. A glowing wall mural (retro sun over a grid) works as a backdrop.
7. **Haze.** A slight fog so far cabinets fade into coloured darkness; this gives depth cheaply.
8. **Eye level camera.** Standing in the aisle, looking down the row. Not a bird's-eye view.

## Cheap ways to get this in low-poly three.js

- `InstancedMesh` for the repeated cabinets (one draw call, each instance tinted differently), then
  a few hand-made hero machines in front.
- Emissive marquee and screen materials, plus additive glow quads on the floor under each screen
  (fake light pools). No post-processing bloom.
- Scene `FogExp2` in deep indigo for the depth fade.
- A large canvas-generated carpet texture with the shape confetti, repeated, slightly emissive.
- Ceiling: black plane with a faint tile grid and a few warm spot quads; a pink/cyan neon strip along
  the wall/ceiling line.
- Side art: a small palette of canvas-generated stripes, stars and blobs in our colours
  (cherry #CC004B, gold #FFC700, mint #05FFA1, cobalt #3B49DF, on near-black indigo #1E1A2E).
