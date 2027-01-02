# The hero

Juno, the player character of Rooftop Shootout and Jane and Finch: a stern gentleman in a bowler hat and grey overcoat
whose umbrella is his gun.

- `hero.glb`: the player's own model, Higgsfield 3D generation `2ba2b3e5-2cc3-45e4-9b13-f1dd79039809` (17 December 2026). It has no skeleton.
- `bake-hero.mjs`: works out the bend weights (legs, free arm, umbrella and fist, coat hem) from colour and position, a mask
  for recolouring, and the fist and sleeve used in first person. Writes `hero-data.js` (about 830 KB).
- `hero.js`: the `Hero` class for three.js: `pose()` walks him and levels the umbrella, the uniforms recolour him,
  `bareHead()` takes the bowler off. Jane and Finch pastes it into its page; Rooftop Shootout imports it.
