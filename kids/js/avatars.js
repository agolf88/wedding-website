// Six animal heads, drawn in the same thick line as the games.
import { drawing } from './core.js';

const eyes = (y = 50, gap = 16) => `<g fill="#1d2b2a"><circle cx="${50 - gap}" cy="${y}" r="5.5"/><circle cx="${50 + gap}" cy="${y}" r="5.5"/></g>`;
const line = 'stroke="#1d2b2a" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';
const HEADS = {
  mole: `<circle cx="50" cy="56" r="36" fill="#7d6370" ${line}/><ellipse cx="50" cy="68" rx="20" ry="15" fill="#b79aa6"/><path d="M14 42C16 8 84 8 86 42Z" fill="#e8432e" ${line}/><circle cx="50" cy="26" r="9" fill="#fff6c9" ${line}/>${eyes(54)}<ellipse cx="50" cy="65" rx="8" ry="6" fill="#ff7f8e" ${line}/>`,
  fox: `<path d="M16 46 14 10 38 24h24L86 10l-2 36-34 46Z" fill="#ff8a3d" ${line}/><path d="M18 50c14 0 26 10 32 40 6-30 18-40 32-40L50 91Z" fill="#fffaf0"/><path d="M16 46 14 10 38 24h24L86 10l-2 36-34 46Z" fill="none" ${line}/>${eyes(48)}<circle cx="50" cy="84" r="7" fill="#1d2b2a"/>`,
  owl: `<path d="M16 12c8 6 16 8 34 8s26-2 34-8c4 20 4 34 2 46-3 22-18 34-36 34S17 80 14 58c-2-12-2-26 2-46Z" fill="#a9713f" ${line}/><circle cx="33" cy="46" r="17" fill="#fffaf0" ${line}/><circle cx="67" cy="46" r="17" fill="#fffaf0" ${line}/>${eyes(46, 17)}<path d="m42 60 8 14 8-14Z" fill="#ffc533" ${line}/>`,
  frog: `<circle cx="26" cy="28" r="17" fill="#6dbe45" ${line}/><circle cx="74" cy="28" r="17" fill="#6dbe45" ${line}/><path d="M8 58c0-22 18-32 42-32s42 10 42 32-18 32-42 32S8 80 8 58Z" fill="#6dbe45" ${line}/>${eyes(28, 24)}<path d="M24 60c14 18 38 18 52 0" fill="none" ${line}/>`,
  bear: `<circle cx="22" cy="24" r="14" fill="#8a5a3c" ${line}/><circle cx="78" cy="24" r="14" fill="#8a5a3c" ${line}/><circle cx="50" cy="54" r="38" fill="#8a5a3c" ${line}/><ellipse cx="50" cy="68" rx="18" ry="14" fill="#e6c39b" ${line}/>${eyes(46)}<ellipse cx="50" cy="62" rx="7" ry="5" fill="#1d2b2a"/>`,
  cat: `<path d="M14 54 16 10l24 14h20l24-14 2 44c0 24-16 36-36 36S14 78 14 54Z" fill="#8b93a6" ${line}/>${eyes(50)}<path d="m44 62h12l-6 7Zm6 7v5m0 0c-4 6-10 5-12 1m12-1c4 6 10 5 12 1M12 62 2 58m10 14L2 74m86-12 10-4M88 72l10 2" fill="#ff9d9d" ${line}/>`
};
export const AVATARS = Object.keys(HEADS);
export const head = name => drawing(HEADS[name] ?? HEADS.mole);
