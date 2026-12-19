// Plays a paused HyperFrames timeline on a loop for in-browser previews.
(function () {
  function start() {
    var tl = window.__timelines && window.__timelines.main;
    if (!tl) return;
    tl.eventCallback("onComplete", function () { setTimeout(function () { tl.restart(); }, 600); });
    tl.play(0);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start); else window.addEventListener("load", start);
})();
