const list = document.getElementById('games');

for (const game of GAMES) {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.className = 'game-card';
  // Spelled out in full so the links also work when opened straight from disk.
  link.href = `games/${game.slug}/index.html`;

  const image = document.createElement('img');
  image.src = `games/${game.slug}/thumbnail.svg`;
  image.alt = '';
  image.width = 400;
  image.height = 300;

  const title = document.createElement('h2');
  title.textContent = game.title;

  const description = document.createElement('p');
  description.textContent = game.description;

  link.append(image, title, description);
  item.append(link);
  list.append(item);
}
