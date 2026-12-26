// Перелік ігор. Нова гра = рядок тут + екран + сторінка телефона + назва у fy_set_game (setup.sql).
export const GAMES = {
  tree: { name: 'Фотоялинка', screen: 'screen.html', guest: 'tree.html', about: 'Гості роблять селфі та стають кульками на великій ялинці' },
  race: { name: 'Гучні гонки', screen: 'race.html', guest: 'race.html', about: 'Гості кричать у телефони, і їхні машинки мчать до фінішу' },
  wish: { name: 'Небо побажань', screen: 'wish.html', guest: 'wish.html', about: 'Побажання гостей злітають у небо паперовими ліхтариками' },
};
