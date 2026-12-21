/* "Keep mine": designs where the owner chose the original drawing over the redraw.
 * Runs after the redraws (set-1..6) and before drops.js, so a kept original also stays out of the drop list. */
(function (root) {
  // "Anchor of hope" was a redraw of "Be still"; the owner keeps the original Be still and wants the anchor as its own design
  root.PBArt.copyAs("still", "anchor-hope", { name: "Anchor of hope", note: "An anchor in a round frame over three wave lines." });
  // Bible: the owner keeps the originals for "Burning bush" and "Parted sea" and wants the redraws (scroll, olive wreath) as extra designs
  root.PBArt.copyAs("bush", "open-scroll", { name: "Open scroll", note: "An open scroll with rolled ends." });
  root.PBArt.copyAs("sea", "olive-wreath", { name: "Olive wreath", note: "A wreath of olive branches." });
  // Woodland: the owner keeps the original "Forest trail" and wants the log cabin redraw as its own design
  root.PBArt.copyAs("trail", "log-cabin", { name: "Log cabin", note: "A log cabin in the woods." });
  root.PBArt.restore([
    // Original theme (owner picked the originals over the redraws)
    "topo", "hex", "voronoi", "halftone", "ridges", "circuit", "peaks", "guilloche", "ripples",
    // Printer
    "bedmesh",
    // Faith
    "ichthys", "still", "golgotha", "star", "flames",
    // Feathers
    "feather1", "fan-feathers", "down", "drift",
    // Weather
    "clouds", "rain", "snow", "lightning", "autumn",
    // Boats
    "galleon", "longship", "hooks", "wake",
    // Workout
    "barbell", "activity",
    // Bible
    "ark", "bush", "tablets", "ladder", "sea", "babel",
    // Tech
    "pixels", "radar", "chip", "sprites", "eq",   // binary and network are blends now (set-6.js), so they are not restored
    // Angels (wings was dropped at the owner's request, so it is no longer restored)
    // Space
    "orbits", "galaxy", "eclipse", "comets",
    // Nordic
    "stave", "fjord", "vegvisir", "shields",
    // Sea Life
    "jelly", "coral", "school", "turtle", "starfish",
    // Woodland
    "pines", "oak", "shrooms", "fern", "acorns", "trail", "campfire", "canopy",
    // Music
    "guitar", "vinyl", "staff", "wave", "phones", "drums", "metro",
    // Geometry
    "spiro", "hexcells", "star8", "polyspin",
    // Insects
    "dragonfly", "web", "snail", "jar", "ants",
    // Desert (canyon was one of the removed designs; keeping the original also keeps it out of drops.js)
    "saguaro", "dunes", "mesa", "agave", "skull", "scorpion", "canyon", "pear", "oasis",
    // Dogs
    "pawtrail", "bones", "fetch",
    // Cities (streetmap was one of the removed designs; keeping the original brings it back)
    "skyline", "bridge", "isocity", "streetmap", "metro-cities", "lookup", "rooftops", "ferris", "traffic",
  ]);
})(typeof window !== "undefined" ? window : globalThis);
