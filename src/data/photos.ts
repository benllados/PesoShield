const BY_2 = { licence: 'CC BY 2.0', licenceUrl: 'https://creativecommons.org/licenses/by/2.0/' }
const BY_3 = { licence: 'CC BY 3.0', licenceUrl: 'https://creativecommons.org/licenses/by/3.0/' }
const COMMONS = 'https://commons.wikimedia.org/wiki/File:'

/** Every photo in /public/media. The licences require this credit, so a new photo needs a line here. */
export const PHOTOS: { title: string; author: string; url: string; licence: string; licenceUrl?: string }[] = [
  { title: 'Corrientes Buenos Aires at Night', author: 'Luis Argerich', url: `${COMMONS}Corrientes_Buenos_Aires_at_Night.jpg`, ...BY_2 },
  { title: 'Buenos Aires streets', author: 'Christian Haugen', url: `${COMMONS}Buenos_Aires_streets.jpg`, ...BY_2 },
  { title: 'A Buenos Aires taxi ride', author: 'Phillip Capper', url: `${COMMONS}A_Buenos_Aires_taxi_ride....jpg`, ...BY_2 },
  { title: 'Cafe Tortoni', author: 'David Berkowitz', url: `${COMMONS}Cafe_Tortoni_-_Buenos_Aires_Argenina_(5269889806).jpg`, ...BY_2 },
  { title: 'Casas multicolores en Caminito', author: 'Alvaro Errandonea', url: `${COMMONS}Casas_multicolores_en_caminito_-_panoramio.jpg`, ...BY_3 },
  { title: 'El Ateneo Grand Splendid', author: 'Deensel', url: `${COMMONS}El_Ateneo_Grand_Splendid,_Buenos_Aires_(38796014605).jpg`, ...BY_2 },
  { title: 'Skyline Buenos Aires', author: 'Ignacio Guerra', url: `${COMMONS}Skyline_Buenos_Aires_2008-11-21.jpg`, ...BY_2 },
  { title: 'A View of Buenos Aires', author: 'U.S. Department of State', url: 'https://commons.wikimedia.org/wiki/File:A_View_of_Buenos_Aires,_Argentina,_the_Host_Site_for_the_2018_G-20_Leaders%27_Summit_(46064527682).jpg', licence: 'Public domain' },
]
