# Alta’s Arcade

Classic arcade games as a static website. No build step, no dependencies, and nothing is saved.

Open `index.html` in a browser, or upload the folder to any static host.

## Adding a game

1. Create `games/<slug>/` with an `index.html` and a 4:3 `thumbnail.svg`.
2. Add an entry to `js/games.js`. The home page picks it up from there.

Shared styles are in `css/site.css`. Copy the icon links from another game's `index.html`; the icons are in `icons/`.

## Tests

    node --test tests/*.test.js
