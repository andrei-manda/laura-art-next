import type { Localized } from '../lib/copy';
import { img } from './types';

/** Studio-wide details that read the same in every language. */
export const SITE = {
  name: 'LAURA',
  /** Round mark, transparent outside the circle. Header, footer (inverted) and favicon. */
  logo: img('logo.png'),
  email: 'continuumartdesign@gmail.com',
  phone: '+40 722 558 425',
  instagramUrl: '',
  pinterestUrl: '',
  mapsUrl: 'https://maps.google.com/?q=Strada+Fabrica+de+Chibrituri+24-25,+Sector+5,+Bucure%C8%99ti',
  /**
   * The studio as a place, for structured data (workshops are held there).
   * Keep in step with `address` below; empty fields (the postcode, for now)
   * are left out.
   */
  studio: {
    name: 'Atelier L·AUR·A',
    streetAddress: 'Str. Fabrica de Chibrituri 24-25',
    postalCode: '',
    addressLocality: 'București',
    addressCountry: 'RO',
  },
  copyrightLine: `© ${new Date().getFullYear()} LAURA · L-AUR-A.ART`,
};

const en = {
  utilityLeft: 'L·AUR·A.ART — STUDIO BUCHAREST',
  utilityRight: 'EST. 2014',
  footerTagline:
    'Handmade jewelry, recycled glass and objects for everyday use. Studio visits in Bucharest by appointment.',
  locationLine: 'BUCHAREST, RO · 44.43°N 26.10°E',
  address: ['Atelier L·AUR·A', 'Str. Fabrica de Chibrituri 24-25', 'Bucharest, Sector 5', 'Romania'],
  hours: [
    { day: 'MON — WED', time: 'By appointment', isOpen: false },
    { day: 'THU — FRI', time: '11:00 — 19:00', isOpen: true },
    { day: 'SAT', time: '11:00 — 16:00', isOpen: true },
    { day: 'SUN', time: 'Closed', isOpen: false },
  ],
  hoursNote:
    'Thursday to Saturday the door is open. Other days I’m at the bench or the kiln — write ahead and we’ll find a time.',
};

/** Studio-wide copy: utility bar, footer, contact page. */
export const SITE_COPY: Localized<typeof en> = {
  en,
  ro: {
    utilityLeft: 'L·AUR·A.ART — STUDIO BUCUREȘTI',
    utilityRight: 'DIN 2014',
    footerTagline:
      'Bijuterii lucrate manual, sticlă reciclată și obiecte pentru fiecare zi. Vizite în studioul din București, cu programare.',
    locationLine: 'BUCUREȘTI, RO · 44.43°N 26.10°E',
    address: ['Atelier L·AUR·A', 'Str. Fabrica de Chibrituri 24-25', 'București, Sector 5', 'România'],
    hours: [
      { day: 'LUN — MIE', time: 'Cu programare', isOpen: false },
      { day: 'JOI — VIN', time: '11:00 — 19:00', isOpen: true },
      { day: 'SÂM', time: '11:00 — 16:00', isOpen: true },
      { day: 'DUM', time: 'Închis', isOpen: false },
    ],
    hoursNote:
      'De joi până sâmbătă ușa e deschisă. În celelalte zile sunt la banc sau la cuptor — scrie-mi dinainte și găsim o oră.',
  },
};
