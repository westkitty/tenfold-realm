# The Tenfold Realm
*A Stinky Weasel Productions chronicle*

## Play
Download **The Tenfold Realm.html** and open it in a browser with WebGL. No server, account, installation or download of dependencies is needed. Click **Begin the journey**. If Safari will not open a saved HTML attachment, save it to Finder and open it in Chrome or Brave. The game uses local browser storage, so keep launching the same copy in the same browser to continue a save.

Follow the compass to **Mara Vell** in the Gilded Vale. Use Force to free the mill’s bronze brake. Visit the coast after doing that: the change is not just a line in the journal. Open the atlas for discovered regions, active connections and return travel.

**WASD / arrows** move; **mouse / drag** looks; **Q / C** turn; **Space** jumps; **Shift** sprints. **E** interact; **Z** or left click attack; **R** block; **X** evade; **F** cast; **1–6** select a spell; **Tab** switches between owned weapons; **V** drinks a tonic; **H** resets to the last safe place. **M** Atlas, **J** Journal, **I** Pack, **Esc** Pause, **P** Photo. On touch, drag the view and use the onscreen controls. Pause → Settings → Migraine Mode reduces movement and intensity. There is no autosave in private browsers that prohibit file-origin local storage; the save action reports when storage is unavailable.

## What is in this build
Eight connected surface regions, the Crystal Deep with two surface connections, and a playable Astral Reach. Ten regional quests, three inhabited settlements, six interiors, twenty smaller sites, ten overlooks and ten hidden discoveries. Nine regional mechanism quests take you into the finale; collect any three inscriptions along the way. Restorations change actual scenery, accessibility or gates in other regions. The four major fights comprise three regional guardians and the Keeper. The choice at the First Chord leaves the world open afterward.

Six working spells, directional melee/ranged/spell combat with warnings and guarding, three upgrade tracks, equipment and a trading/brewing loop. Original procedural visual assets and locally synthesized music/atmospheres. All essential spells are available early so no upgrade path can lock a player out.

## What was tested
- The actual standalone artifact, opened from disk in Chromium. No HTTP requests, console errors or page errors in the completed journey.
- Ordinary keyboard movement and jumping; actual letter-key interactions, spells and combat. Test placement was used to reach each landmark efficiently; this was not a nonstop keyboard walk across every hill.
- Nine regional mechanisms, all six spells, four boss defeats, six interior entries and exits, discovery in all ten regions, the Astral crossing, reaching the ending, fast travel and reloading saved progress.
- Merchant purchase, material gathering, alchemy, training, atlas and persistent Migraine Mode. Some of the world changes were checked directly on the scene (exposed routes, the forge-powered bridge and renewed garden).
- Emulated 390×844 touch movement, touch-opened atlas, responsive layout, 143 unique interaction objects, 20 smaller sites, 10 secrets and 10 overlooks. Physical MacBook, Safari and physical phone performance were not measured.
- Browser transcripts and rendered screenshots are included in the source-and-proof archive. Renderer snapshot reached 858 calls, 313,306 triangles and 67 geometries at the Vale return; that is not an FPS benchmark.

## Scope and limitations
This is a compact low-poly browser RPG, not a Skyrim-sized production. Quests center on regional mechanism puzzles rather than extended dialogue trees, and NPCs have bounded local routines rather than a full settlement simulation. Collision covers terrain, key buildings and boundaries, not every decorative object. Visuals, weather, auroras, water/lava shaders, PBR textures, and convolution-reverb soundscapes/foley are all procedurally generated with no external asset requests. The photo mode hides the HUD and changes field of view; capture with the browser or OS. The two endings vary the epilogue and immediate result rather than branching into separate post-games. Some individual secret searches, second ending, exhaustive spatial paths and physical-device performance were not tested.

Source rebuild is optional: in the source archive use Node.js, install the pinned dev dependencies with npm install, then npm run build. The browser regression scripts optionally use a bundled Playwright test browser after npx playwright install chromium. None of those are needed to play the supplied HTML. Three.js and the adapted OpenLife GLB models and wildlife behaviors (sourced via Museum of Me) are included under MIT; see [Three.js notice](THREE-LICENSE.txt) and the separate [OpenLife notice](OPENLIFE-LICENSE.txt). The adapted OpenLife models came through Museum of Me from [the pinned Life_Sim source](https://github.com/westkitty/Life_Sim/tree/2e8255d6743ebfbb8e51ab7b8dc3f9ca1e665d3b). Both notices are embedded in the standalone HTML.
