# Alta’s Arcade

Classic arcade games as a static website. No build step, no dependencies, and nothing is saved.

Run `python3 -m http.server 8124` and open http://localhost:8124, or upload the folder to any static host. Opening `index.html` straight from disk shows the home page, but its game links need a server.

## Adding a game

1. Create `<slug>/` with an `index.html` and a 4:3 `thumbnail.svg`.
2. Add an entry to `js/games.js`. The home page picks it up from there.

Shared styles are in `css/site.css`. Canvas games also load `js/touch.js`, which stops iOS zooming on a double tap. Copy the icon links from another game's `index.html`; the icons are in `icons/`.

The pages in `games/` only redirect old links to the games' new addresses. New games don't need one.

## Tests

    node --test tests/*.test.js
