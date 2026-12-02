// Horizontal centers of the ten stars in the original 2172px sprite sheets.
const STAR_CENTERS = [151, 362, 573, 780, 986, 1192, 1398, 1605, 1812, 2019];

export function createStarRow(container) {
  const stars = STAR_CENTERS.map(center => {
    const star = document.createElement('span');
    star.className = 'game-star';
    star.style.setProperty('--star-position', ((center - 103) / 1966 * 100) + '%');
    return star;
  });
  container.replaceChildren(...stars);
  return encounters => {
    stars.forEach((star, index) => star.classList.toggle('served', Boolean(encounters[index]?.served)));
    container.setAttribute('aria-label', encounters.filter(encounter => encounter.served).length + ' of 10 customers served');
  };
}
