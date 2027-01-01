// What the Dev page shows: the app's versions with what changed in each, and
// notes Claude left for Bryce. Plain data, kept short on purpose: one entry
// per real release, not every commit. Add new lines at the TOP of the current
// version: the update screen shows the lines a phone hasn't seen yet.

export const APP_VERSION = "0.5.0";

export const VERSIONS = [
  {
    v: "0.5", name: "Print-Brick", dates: "Nov 22, 2026 – Jan 1, 2027", current: true,
    changes: [
      "Style kits: a big new box at the top of Prep (and a button on the main menu) redraws your photo in one of 17 print textures: cel shading, contour lines, engraving, knit, linocut, low poly and more. Every tile shows your own photo; pick an ink, the size of the marks, and light or dark. Fine lines haven't been test printed yet",
      "Bookmark flat top: the front is now one flat surface. The print is a solid slab and the lines, text and an optional frame line are colour swapped into its top layers (6 layers, about 0.5 mm, adjustable), so nothing stands up from anything else and there is no raised rim. \"Stacked relief\" brings the old stepped look back. The Solve and AR views still draw the stepped version; the 3MF and the slicer use the flat one",
      "Bookmark front: with the Bookmark size picked, Prep gets a section for a line-art design and a verse (reference + text) drawn at the top of the front in your filament colours, with sliders for design size, position, line weight, text size and position, a mirror switch, and a button to use the same design on the back. New projects: the \"bookmark\" button on New project starts one with 3 colours on and a 4th off (set colours in Solve; background = slot 1, lines = slot 2, text = slot 3)",
      "New size: Bookmark, 50 × 100 mm. Picking it makes the print thin (2 mm total, 1 mm thinnest) with a slim 3 mm rim; picking any other size puts the usual 4 / 2.5 mm and 7 mm rim back. Detail starts at 0.3 mm",
      "Solve controls are in three tabs: colours (filaments, order, repeat stack, relief, highlights), fitting (colour reach, tolerance, tones and dither, detail) and thickness & edge (foundations, border, summary, thickness, layers). The preview stays pinned above them",
      "Solve preview size button: tap to cycle normal, small, and folded away to just its buttons (phone layouts)",
      "Repeat stack: fixed a crash that blacked out Solve once it was on; a new \"white under each colour\" button builds the repeating stack in one tap (the lightest filament goes under every colour); it now says it starts as a copy of your bands, so nothing changes until you edit it",
      "If a stage fails to draw you now get its error message and the stages button, instead of a black screen",
      "Solve › repeat stack (experimental, off by default): a colour can come back in the stack, e.g. white under each colour, like hand-painted multicolour models. You set the order and the layers of each band; the colour fitting is paused while it is on",
      "Solid bands fix: a pixel that matches a band's colour now takes the whole band. Before, a 7-layer white band printed only about 2 layers, so highlights came out see-through (pale blue) and the layers setting did nothing",
      "Back-plate line art: many designs redrawn after review (rain kept as your original), a new boat wake, bridge, guitar, metronome, galaxy, oak, mushrooms, dragonfly, ladybug, bee, jar, scorpion, pear, oasis, doghouse and five Sea Life designs",
      "Back-plate line art: four designs removed (wings, seraph, eyes, curled)",
      "Orders: \"Send to HueLite\" on the site's orders page opens the print here with its size and back set",
      "The Mural: see the pieces on the back (names where they print) and a split view that pulls them apart",
      "New projects start on solid bands instead of the translucent blend (switch in Solve to compare; saved projects keep theirs)",
      "The Brick now starts with Detail at 0.3 mm (the bigger sizes stay at 0.45 mm): its picture has far fewer dots across, so it plans in finer ones to keep faces and edges",
      "Solve colour controls: colour reach (how much of the picture each filament takes) and colour tolerance (tap a colour on the photo, say how close counts, then give it less colour or fill it with a filament: stops a purple jacket taking over the print). The Solve page is now in labelled boxes",
      "Solve: a warning when a light colour on top is thinner than 0.4 mm (the colour below shows through, so white highlights print cream), with a make highlights opaque button that thickens those bands",
      "Solve › Detail: colours are planned in dots about one printed line wide (0.45 mm), so the fine specks Studio's slicer dropped (white highlights, speckled backgrounds) are no longer planned. New projects start on it; older ones keep every pixel",
      "Bug check, security and privacy pass: a Content-Security-Policy (the page can only run and load its own files), a tighter hand-off with the site's orders page, and Export shows one big preview with tabs on square screens",
      "The Brick is a 75 × 115 mm picture plus its 7 mm border (89 × 129 mm in all); new prints start at 2.5 mm thinnest, 4 mm total",
      "Project tools in one menu (Prep: project ▾, Projects: ⋯): replace the picture, duplicate, import settings from…, send settings to…",
      "Copied settings now include everything but the picture, and the colours stay exactly as copied (no re-fitting)",
      "Export: ◐ Studio look shows flat filament colours, the way Bambu Studio draws them",
      "AR: your hand in front hides the print (depth sensing), and a soft shadow on the surface below",
      "No more \"update ready\" card right after an update already loaded",
      "AR: smooth outlines and round corners (the edge no longer stair-steps)",
      "AR in high detail: the real export shape (0.4 mm), relief lighting, filament layers on the edges, raised branding",
      "AR from the projects shelf: ‹ prev / next › walks through your prints in the room; 45° angle in AR",
      "Brick comparison shows a brick's top, holes and all",
      "HueLite's own AR on Android: starts right in front of you, drag any way, flick, pinch nearer/further, twist, bump it with the phone",
      "AR fix: the screen no longer rebuilds while AR starts (that ended the session with a flash)",
      "AR: \"floating\" (30 cm, 1 m or 1.5 m up, standing) and \"spin\" so the back comes round",
      "One bundled font (JetBrains Mono), so Samsung Internet, Chrome and iPhone show the same letters",
      "AR: works in Samsung Internet too; a greyed-out AR button now says why, or offers \"try AR again\"",
      "AR fix: leaves full screen before starting, says why if it fails, and \"try AR again\" reloads back to Size",
      "Update screen shows only what's new since your last update",
      "05 Size: the print in AR at real size, measurements in inches, and next to an iPhone, a brick, a soda can",
      "Size presets: The Brick 75 × 115, The Block 150 × 150, The Signature 200 × 200 mm",
      "Rounded corners and a 7 mm full-height rim by default, against corner and edge peeling",
      "Solid prints: 4 mm total, thinnest spot at least 1 mm, on sliders (the base grows to fit)",
      "Type any slider value, even past its ends; full screen by default; stages fold into one button after Prep",
      "The Mural: prints bigger than the plate, cut into jigsaw pieces (1000 mm = 30 pieces), one zip of 3MFs",
      "Foundations slider 10× finer: 0.001 mm steps up to 0.100",
      "Stack order: swap any two colours, flip the order, or dark → light",
      "Flatter relief: 6 layers per colour by default (was 12), with a relief slider",
      "PRINT-BRICK name and logo raised on the front border",
      "Projects shelf: swipe through prints in 3D, front and back, sort and filter",
      "Stage switching: later stages stay reachable and update when you continue",
      "196-design back-plate library in 20 themes, with zoom and shift",
      "Studio-style buttons and an AMS-style spool panel",
      "Dev page: versions, changelog, notes",
      "Update screen: a ready card, and a little celebration once it installs",
      "Check for updates on the main menu: install now, or wait for the next open",
      "Sealed meshes: fixed the \"open edges\" Studio found in the back-art base layer",
    ],
  },
  {
    v: "0.4", name: "Back of the print", dates: "Nov 16 – 21, 2026",
    changes: [
      "Back stage: line art printed against the plate, read when turned over",
      "Art border: a band round the print carrying the back's design",
      "Back up every project in one .zip, and restore it",
      "Full-screen 3D view, sub-folders, plate-fit warnings",
    ],
  },
  {
    v: "0.3", name: "Sound and menu", dates: "Oct 30, 2026",
    changes: [
      "Synthesized sound effects, quieter by default",
      "Main menu",
      "3MFs that open ready to print in Bambu Studio (A1)",
    ],
  },
  {
    v: "0.2", name: "Every screen", dates: "Oct 17 – 28, 2026",
    changes: [
      "Layouts for every phone and tablet shape, finger-sized controls",
      "Colour fit, 3D view, lasso cuts, folders and album, motion",
    ],
  },
  {
    v: "0.1", name: "First phone build", dates: "Sep 27 – Oct 11, 2026",
    changes: [
      "The desktop engine on the phone: Prep, Solve, Export",
      "Shaped prints, saved projects, project zips, works offline",
    ],
  },
];

/** Notes from Claude for Bryce: things to know, and what is waiting on a decision. */
export const CLAUDE_NOTES = [
  {
    title: "Making HueLite private is half done",
    body: "Back up all projects on the phone (Projects › back up all projects) and put the .zip on the Mac. " +
      "Then Claude can take the public site down, make the GitHub repo private and run HueLite from the Mac over Wi-Fi.",
  },
  {
    title: "Peeling",
    body: "New projects use rounded 3 mm corners and a rim at 100% of the print's height. If a corner still lifts, " +
      "try 6 mm corners in Prep, or add a brim in Bambu Studio. Older projects keep their old rim until you change it in Solve.",
  },
  {
    title: "Front branding colour",
    body: "PRINT-BRICK on the front uses the filament that contrasts most with the rim's top colour. " +
      "With a white top it prints in your darkest slot.",
  },
  {
    title: "Thickness",
    body: "New projects are 4 mm tall with the thinnest spot at least 2 mm (Solve › thickness). The extra is base in slot 1, " +
      "so colours don't change. With the flatter 6-layer relief, a 2 mm base lands right at about 4 mm.",
  },
];
