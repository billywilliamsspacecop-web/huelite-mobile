/* Plain-script loader for pages (the render harness, reference gallery). Keep in step with index.js. */
(function () {
  const base = document.currentScript.src.replace(/load\.js.*$/, "");
  for (const f of ["_api", "set-1", "set-2", "set-3", "set-4", "set-5", "set-6", "keep-mine", "touchups", "touchups-2", "touchups-3", "touchups-4", "touchups-5", "touchups-6", "touchups-7", "touchups-8", "drops"]) document.write('<script src="' + base + f + '.js"><\/script>');
})();
