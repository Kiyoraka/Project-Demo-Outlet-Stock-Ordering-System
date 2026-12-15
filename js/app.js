// Sajian Nusantara - start the demo: load the browser's copy (or the seed on a first visit), then draw the page.

window.App = window.App || {};

(function (App) {
  "use strict";

  App.store.load();
  App.router.start();
})(window.App);
