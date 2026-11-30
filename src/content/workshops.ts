import type { Localized } from '../lib/copy';

/** Mirrors the server's limit on the notes field. */
export const NOTES_MAX = 2000;

const en = {
  heroAccentLabel: '05 / WORKSHOP',
  heroTitle: 'Workshop',
  heroParagraph:
    'Small groups at the studio bench — glass, metal and the slow parts in between. Most sessions need no experience, and every one ends with something you made yourself.',

  heroFacts: { next: 'NEXT DATE', nextFallback: 'ON REQUEST', count: 'WORKSHOPS', where: 'WHERE', whereValue: 'STUDIO, BUCHAREST' },

  upcomingLabel: 'UPCOMING WORKSHOPS',
  upcomingHeadline: 'Pick a workshop and save your place.',
  datesLabel: 'Available dates',
  signUp: 'Sign up',
  readAll: 'Read all',
  noDates: 'No dates available right now.',
  full: 'full',
  spots: (n: number) => (n === 1 ? '1 place left' : `${n} places left`),
  form: { name: 'Name', email: 'Email', phone: 'Phone', notes: 'Notes (optional)' },
  submit: 'Send sign-up',
  sendingText: 'Sending…',
  success: 'Thank you! You will be contacted to confirm your place and to settle the remaining details by phone.',
  conflict: 'That place was just taken. Please choose another date.',
  gone: 'This date is no longer available. Please choose another.',
  another: 'Sign up another person',
  empty: 'New workshops will appear here soon.',

  pastLabel: 'PAST',
  pastHeadline: 'Workshops that have already happened.',
  viewWorkshop: 'See the workshop',
  detail: {
    accentLabel: 'WORKSHOP',
    breadcrumbLabel: 'Breadcrumb',
    pastCrumb: 'PAST',
    galleryLabel: 'GALLERY',
    photosUnit: 'PHOTOS & CLIPS',
    photosEmpty: '— PHOTOS COMING SOON —',
    viewPhoto: (n: number) => `View photo ${n}`,
    signUpLinkText: 'Dates and sign-up',
    footerBackText: '← Back to workshops',
    notFound: 'This workshop was not found.',
    notFoundLinkText: 'Back to all workshops',
    /** The heading when the workshop could not be read from Strapi (not a 404: the page retries). */
    notLoadedTitle: 'This workshop can’t be shown right now',
  },
  errors: {
    name: 'Please enter your name (120 characters max).',
    email: 'Please enter a valid email address.',
    phone: 'Please enter a valid phone number.',
    notes: `Notes are too long (${NOTES_MAX} characters max).`,
    tooMany: 'Too many sign-ups — please try again later.',
    generic: (email: string) => `Something went wrong sending your sign-up. Please email the studio directly at ${email}.`,
  },

  howLabel: 'HOW A SESSION RUNS',
  howSteps: [
    { number: '01', title: 'Arrive & choose', paragraph: 'Coffee, aprons, and a look through the material bins to pick what you’ll work with.' },
    { number: '02', title: 'Demo at the bench', paragraph: 'I walk through the whole process once, slowly, before anyone picks up a tool.' },
    { number: '03', title: 'Make', paragraph: 'The long stretch. Four to eight people, a bench each, and help whenever you want it.' },
    { number: '04', title: 'Kiln & collect', paragraph: 'Glass needs a night in the kiln — collect your piece later that week, or I’ll post it.' },
  ],

  cta: {
    kicker: 'SIT DOWN · MAKE · TAKE IT HOME',
    headline: 'Want a date of your own?',
    paragraph: 'For groups, private sessions or a date that is not listed, write to me and we will find one together.',
    buttonText: 'Write to me',
  },
};

export const WORKSHOPS: Localized<typeof en> = {
  en,
  ro: {
    heroAccentLabel: '05 / WORKSHOP',
    heroTitle: 'Workshop',
    heroParagraph:
      'Grupuri mici la bancul din studio — sticlă, metal și pașii lenți dintre ele. Pentru majoritatea sesiunilor nu ai nevoie de experiență, și fiecare se termină cu ceva făcut de mâna ta.',

    heroFacts: { next: 'URMĂTOAREA DATĂ', nextFallback: 'LA CERERE', count: 'WORKSHOPURI', where: 'UNDE', whereValue: 'STUDIO, BUCUREȘTI' },

    upcomingLabel: 'URMĂTOARELE WORKSHOPURI',
    upcomingHeadline: 'Alege un workshop și rezervă-ți locul.',
    datesLabel: 'Date disponibile',
    signUp: 'Înscrie-te',
    readAll: 'Citește tot',
    noDates: 'Momentan nu sunt date disponibile.',
    full: 'complet',
    spots: (n: number) => (n === 1 ? '1 loc liber' : `${n} locuri libere`),
    form: { name: 'Nume', email: 'Email', phone: 'Telefon', notes: 'Mențiuni (opțional)' },
    submit: 'Trimite înscrierea',
    sendingText: 'Se trimite…',
    success: 'Mulțumesc! O să fii contactat pentru confirmarea locului și pentru alte detalii, care se stabilesc telefonic.',
    conflict: 'Locul tocmai a fost ocupat. Alege, te rog, altă dată.',
    gone: 'Data aceasta nu mai este disponibilă. Alege, te rog, alta.',
    another: 'Înscrie încă o persoană',
    empty: 'Workshopurile noi apar aici în curând.',

    pastLabel: 'TRECUTE',
    pastHeadline: 'Workshopuri care au avut deja loc.',
    viewWorkshop: 'Vezi workshopul',
    detail: {
      accentLabel: 'WORKSHOP',
      breadcrumbLabel: 'Navigare',
      pastCrumb: 'TRECUT',
      galleryLabel: 'GALERIE',
      photosUnit: 'FOTOGRAFII ȘI CLIPURI',
      photosEmpty: '— FOTOGRAFII ÎN CURÂND —',
      viewPhoto: (n: number) => `Vezi fotografia ${n}`,
      signUpLinkText: 'Date și înscriere',
      footerBackText: '← Înapoi la workshopuri',
      notFound: 'Workshopul nu a fost găsit.',
      notFoundLinkText: 'Înapoi la toate workshopurile',
      notLoadedTitle: 'Workshopul nu poate fi afișat acum',
    },
    errors: {
      name: 'Te rog scrie-ți numele (maximum 120 de caractere).',
      email: 'Te rog introdu o adresă de email validă.',
      phone: 'Te rog introdu un număr de telefon valid.',
      notes: `Mențiunile sunt prea lungi (maximum ${NOTES_MAX} de caractere).`,
      tooMany: 'Prea multe înscrieri — te rog încearcă mai târziu.',
      generic: (email: string) => `Ceva n-a mers la trimiterea înscrierii. Te rog scrie-mi direct pe email, la ${email}.`,
    },

    howLabel: 'CUM DECURGE O SESIUNE',
    howSteps: [
      { number: '01', title: 'Sosire și alegere', paragraph: 'Cafea, șorțuri și o privire prin cutiile cu materiale, ca să alegi cu ce lucrezi.' },
      { number: '02', title: 'Demonstrație la banc', paragraph: 'Trec o dată prin tot procesul, încet, înainte ca cineva să pună mâna pe vreo unealtă.' },
      { number: '03', title: 'Lucru', paragraph: 'Partea lungă. Patru până la opt oameni, fiecare cu bancul lui, și ajutor oricând ai nevoie.' },
      { number: '04', title: 'Cuptor și ridicare', paragraph: 'Sticla are nevoie de o noapte în cuptor — îți ridici piesa mai târziu în aceeași săptămână sau ți-o trimit prin poștă.' },
    ],

    cta: {
      kicker: 'TE AȘEZI · LUCREZI · IEI ACASĂ',
      headline: 'Vrei o dată doar pentru voi?',
      paragraph: 'Pentru grupuri, sesiuni private sau o dată care nu apare în listă, scrie-mi și găsim una împreună.',
      buttonText: 'Scrie-mi',
    },
  },
};
