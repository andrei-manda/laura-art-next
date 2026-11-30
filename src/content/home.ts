import type { ColorKey } from '../lib/types';
import type { Localized } from '../lib/copy';
import { img } from './types';
import type { StaticPathname } from '../i18n/routing';

/** The collection whose newest photo illustrates a home section. */
export type HomeSource = 'jewelry' | 'ecoGlass' | 'diademe' | 'decor' | 'workshops' | 'exhibitions';

export interface HomeSection {
  number: string;
  title: string;
  colorKey: ColorKey;
  summary: string;
  source: HomeSource;
  linkPath: StaticPathname;
  linkText: string;
  /** Adds a live "next" line, read from Strapi. */
  live?: 'session' | 'show';
}

/** Headline pieces; an accented piece takes that collection's colour. */
type HeadlinePart = { text: string; accent?: ColorKey };

interface HomeContent {
  hero: {
    kicker: string; headline: HeadlinePart[]; aboutLabel: string; paragraph: string;
    video: string; image: string; imageAlt: string; linkText: string;
  };
  sections: HomeSection[];
  nextSession: string;
  nextShow: string;
}

const IMAGES = {
  hero: img('home/hero.jpg'),
};

export const HOME: Localized<HomeContent> = {
  ro: {
    hero: {
      kicker: 'STUDIO BUCUREȘTI — LUCRAT MANUAL, PIESĂ CU PIESĂ',
      headline: [
        { text: "L'AUR-A", accent: 'gold' },
        { text: ' · artist vizual — bijuterii, sticlă, obiecte cu sens, lucrate manual' },
      ],
      aboutLabel: 'DESPRE MINE',
      paragraph:
        "Lucrez în București cu metal și sticlă reciclată și fac bijuterii, diademe și obiecte pentru casă. Fiecare piesă este modelată, arsă și finisată de mâna mea, în serii mici sau ca unicat — gândită să poarte un sens, nu doar o formă.",
      video: '/videos/home.mp4',
      image: IMAGES.hero,
      imageAlt: 'Diademă din alamă cu frunze forjate de mână, suspendată în lumină caldă',
      linkText: 'Descoperă colecțiile',
    },
    sections: [
      {
        number: '01', title: 'Bijuterii', colorKey: 'gold',
        summary: 'Inele, cercei, coliere și obiecte mici din alamă, argint și pietre găsite — tăiate, lipite și lustruite la banc, făcute ca să fie purtate în fiecare zi.',
        source: 'jewelry', linkPath: '/jewelry', linkText: 'Vezi bijuteriile',
      },
      {
        number: '02', title: 'Sticlă eco', colorKey: 'teal',
        summary: 'Sticle și resturi de geam, sparte și formate în cuptor în vase și fragmente translucide. Fiecare piesă păstrează o urmă din ce a fost înainte.',
        source: 'ecoGlass', linkPath: '/eco-glass', linkText: 'Vezi sticla eco',
      },
      {
        number: '03', title: 'Diademe', colorKey: 'rose',
        summary: 'Piese de cap forjate manual pentru ziua nunții, pentru scenă și pentru tot ce e între — cu perle, pietre și sticlă, atât de ușoare încât uiți că le porți.',
        source: 'diademe', linkPath: '/tiaras', linkText: 'Vezi diademele',
      },
      {
        number: '04', title: 'Decor funcțional', colorKey: 'green',
        summary: 'Lămpi, boluri, cârlige și mânere din alamă, lemn și sticlă reciclată. Obiecte făcute ca să fie folosite în fiecare zi, nu ținute în vitrină.',
        source: 'decor', linkPath: '/decor', linkText: 'Vezi decorul',
      },
      {
        number: '05', title: 'Workshop', colorKey: 'purple',
        summary: 'Grupuri mici la bancul din studio, cu sticlă și metal. Pentru majoritatea sesiunilor nu ai nevoie de experiență, iar fiecare pleacă acasă cu ceva făcut cu mâna lui.',
        source: 'workshops', linkPath: '/workshops', linkText: 'Vezi workshopurile', live: 'session',
      },
      {
        number: '06', title: 'Expoziții', colorKey: 'cobalt',
        summary: 'Acolo unde lucrările ocupă o încăpere întreagă — expoziții selectate și instalații gândite pentru spațiu, în România și în străinătate, din 2018.',
        source: 'exhibitions', linkPath: '/exhibitions', linkText: 'Toate expozițiile', live: 'show',
      },
    ],
    nextSession: 'URMĂTOAREA SESIUNE',
    nextShow: 'URMĂTOAREA EXPOZIȚIE',
  },

  en: {
    hero: {
      kicker: 'STUDIO BUCHAREST — HANDMADE, ONE AT A TIME',
      headline: [
        { text: "L'AUR-A", accent: 'gold' },
        { text: ' · visual artist — jewelry, glass, objects with meaning, made by hand' },
      ],
      aboutLabel: 'ABOUT ME',
      paragraph:
        "I work in Bucharest with metal and recycled glass, making jewelry, tiaras and objects for the home. Every piece is shaped, fired and finished by my own hands, in small series or as a one-off — made to carry meaning, not just form.",
      video: '/videos/home.mp4',
      image: IMAGES.hero,
      imageAlt: 'A brass tiara of hand-forged leaves, suspended in warm light',
      linkText: 'Explore the collections',
    },
    sections: [
      {
        number: '01', title: 'Jewelry', colorKey: 'gold',
        summary: 'Rings, earrings, necklaces and small objects in brass, silver and found stone — sawn, soldered and burnished at the bench, and made to be worn every day.',
        source: 'jewelry', linkPath: '/jewelry', linkText: 'View jewelry',
      },
      {
        number: '02', title: 'Eco Glass', colorKey: 'teal',
        summary: 'Bottles and window offcuts, crushed and kiln-formed into vessels and translucent fragments. Each piece keeps a trace of what it used to be.',
        source: 'ecoGlass', linkPath: '/eco-glass', linkText: 'View eco glass',
      },
      {
        number: '03', title: 'Tiaras', colorKey: 'rose',
        summary: 'Hand-forged headpieces for the wedding day, the stage and everything in between — set with pearl, stone and glass, light enough to forget you are wearing them.',
        source: 'diademe', linkPath: '/tiaras', linkText: 'View tiaras',
      },
      {
        number: '04', title: 'Functional Décor', colorKey: 'green',
        summary: 'Lamps, bowls, hooks and handles in brass, wood and recycled glass. Objects made to be reached for every day, not kept behind glass.',
        source: 'decor', linkPath: '/decor', linkText: 'View décor',
      },
      {
        number: '05', title: 'Workshop', colorKey: 'purple',
        summary: 'Small groups at the studio bench, in glass and metal. Most sessions need no experience, and everyone leaves with something they made themselves.',
        source: 'workshops', linkPath: '/workshops', linkText: 'See workshops', live: 'session',
      },
      {
        number: '06', title: 'Exhibitions', colorKey: 'cobalt',
        summary: 'Where the work takes a room — selected shows and site-specific installations in Romania and abroad, since 2018.',
        source: 'exhibitions', linkPath: '/exhibitions', linkText: 'All exhibitions', live: 'show',
      },
    ],
    nextSession: 'NEXT SESSION',
    nextShow: 'NEXT SHOW',
  },
};
