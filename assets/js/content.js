/* =====================================================================
   CONTENT — the one file you edit to change what the site says.

   FILMS: paste YouTube or Instagram links, newest first. YouTube forms:
     https://www.youtube.com/watch?v=…   https://youtu.be/…
     https://www.youtube.com/shorts/…    (shown upright, 9:16)
   Then run   node tools/build.mjs   — it downloads each still and the
   YouTube title. Anything you type here (title, client…) wins over YouTube.

   Per film, all optional except url:
     title, client, type ("Music video", "Commercial"…), role, year,
     credits ("DOP Name · Edit Name"), loop ("images/loops/x.mp4", a short
     muted clip shown on hover), still ("images/films/custom.jpg")

   PHOTOS: drop files into  originals/photos/  and run the same command.
   Alt text is typed into assets/js/photos.js afterwards (it is kept).
   ===================================================================== */

window.OLJEV = {
  name: "oljev",
  role: "Video & Photography",
  timezone: "Europe/Berlin",   // his Instagram bio says Berlin
  email: "",                   // empty = not shown
  instagram: "oljev",          // handle without @, empty = not shown
  statement: "[Two or three sentences in oljev's own words: what he films, who for, what it should feel like.]",
  services: ["Music videos", "Commercials", "Short film", "Photography"],
  clients: [],                 // e.g. ["Nike", "Universal Music"] — empty = section hidden
  placeholder: true,           // shows the "placeholder content" badge + noindex; set false at launch

  // His Instagram reels (Dec 2026). `type` = category tab, max 8 films per category
  // (newest first wins). Categories are guessed from his hashtags — confirm with him.
  // Instagram links open on Instagram; swap a url for his YouTube link to play it on the site
  // (keep the `still` if you prefer the Instagram frame).
  films: [
    { url: "https://www.instagram.com/reel/Dg-6tChI0wI/", still: "images/films/ig-Dg-6tChI0wI.jpg", title: "Krumme Lanke", type: "Documentary", year: "2026", credits: "With @zhlndrf · Sony ZV-E1" },
    { url: "https://www.instagram.com/reel/Dg4bFnvow-U/", still: "images/films/ig-Dg4bFnvow-U.jpg", title: "Switch Flip", type: "Skate", year: "2026", credits: "@makko.hatdichlieb · @wachstumsschmerzen___" },
    { url: "https://www.instagram.com/reel/DgiuA5YuXMJ/", still: "images/films/ig-DgiuA5YuXMJ.jpg", title: "Nightvision City Lights", type: "Documentary", year: "2026", credits: "Camcorder" },
    { url: "https://www.instagram.com/reel/DgddyYhIWl-/", still: "images/films/ig-DgddyYhIWl-.jpg", title: "Anotha Day in Berlin", type: "Documentary", year: "2026", credits: "iPhone" },
    { url: "https://www.instagram.com/reel/DgVd11SI2fO/", still: "images/films/ig-DgVd11SI2fO.jpg", title: "U1 Night Rides", type: "Documentary", year: "2026" },
    { url: "https://www.instagram.com/reel/DfnMWeIocGo/", still: "images/films/ig-DfnMWeIocGo.jpg", client: "aris", title: "Kann nicht schlafen", type: "Music", year: "2026", credits: "Edit with @bastimowka" },
    { url: "https://www.instagram.com/reel/DfflyTSoghi/", still: "images/films/ig-DfflyTSoghi.jpg", title: "Digicam Nightlife", type: "Documentary", year: "2026", credits: "Digicam" },
    { url: "https://www.instagram.com/reel/DfZ9N4UIr9T/", still: "images/films/ig-DfZ9N4UIr9T.jpg", title: "Rote Gesichter", type: "Documentary", year: "2026", credits: "Digicam" }
  ]
};
