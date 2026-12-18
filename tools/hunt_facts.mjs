// Shared fact helpers for the hunt content modules.
export const URL = {
  about: 'https://snu.edu.in/about',
  sports: 'https://snu.edu.in/facilities/sports',
  arts: 'https://snu.edu.in/facilities/arts-and-culture',
  bio: 'https://snu.edu.in/site/assets/files/3875/bd_brcohure_10_march_2023_-_low_res.pdf?v=2',
  join: 'https://snu.edu.in/site/assets/files/24802/snu_freshmen_joining_letter_2026.pdf',
  aqar: 'https://snu.edu.in/site/assets/files/16490/aqar_202223.pdf',
};

export const O = (note, way) => ({ note, source: 'osm', url: `https://www.openstreetmap.org/${way}` });
export const RR = (note, file) => ({ note, source: 'repo-research', file });
export const OS = (note, url) => ({ note, source: 'official-site', url });
export const IM = (note, file) => ({ note, source: 'in-sim-model', file });
