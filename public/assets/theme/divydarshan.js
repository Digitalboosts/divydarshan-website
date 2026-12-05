// Divy Darshan theme script (loaded on every page by app/[[...slug]]/route.js).
// Hero "tilted moving wall": adds a third column of photos next to the site's two.
// The site only puts a photo into a frame once the frame comes into view, so the
// column is built from the photo files themselves rather than copied from the
// page. It is added only after React has rendered the hero (a photo is present),
// so it never interferes with hydration. Purely decorative: hidden from screen
// readers. If the hero isn't there, it does nothing.
(function () {
  var SELECTOR = ".h-\\[560px\\].lg\\:block > .grid";
  // Photos in /assets/home/marquee/, in a different order from the other columns.
  var PHOTOS = [7, 3, 9, 1, 5, 8];
  var tries = 0;

  function photoUrl(n) {
    return "/_next/image?url=%2Fassets%2Fhome%2Fmarquee%2F" + n + "img.webp&w=640&q=75";
  }

  function group(hidden) {
    var g = document.createElement("div");
    g.className = "flex flex-col items-center gap-6 pb-6";
    if (hidden) g.setAttribute("aria-hidden", "true");
    PHOTOS.forEach(function (n) {
      var frame = document.createElement("div");
      frame.className = "flex items-center rounded-2xl overflow-clip justify-center";
      var holder = document.createElement("div");
      holder.className = "w-fit h-fit aspect-auto";
      var img = document.createElement("img");
      img.src = photoUrl(n);
      img.alt = "";
      img.decoding = "async";
      img.className = "object-cover";
      holder.appendChild(img);
      frame.appendChild(holder);
      g.appendChild(frame);
    });
    return g;
  }

  function addThirdColumn() {
    var grid = document.querySelector(SELECTOR);
    if (!grid) return true; // not the home page
    if (grid.querySelector(".dd-wall-col3")) return true;
    if (!grid.querySelector("img")) return false; // React hasn't rendered the hero yet

    var column = document.createElement("div");
    column.className = "relative h-full overflow-hidden dd-wall-col3";
    column.setAttribute("aria-hidden", "true");
    var marquee = document.createElement("div");
    marquee.className = "flex flex-col animate-vertical-marquee";
    marquee.appendChild(group(false));
    marquee.appendChild(group(true)); // second copy makes the scroll loop seamless
    column.appendChild(marquee);
    grid.appendChild(column);
    return true;
  }

  function poll() {
    if (addThirdColumn() || ++tries > 60) return;
    setTimeout(poll, 250);
  }

  if (document.readyState === "complete") poll();
  else window.addEventListener("load", poll);
})();
