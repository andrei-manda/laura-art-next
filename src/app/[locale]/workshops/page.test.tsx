import { SITE } from '../../../content/site';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import WorkshopsPage from './page';
import { readList } from '../../../lib/strapi';
import type { Workshop, WorkshopSlot } from '../../../lib/types';
import type { Locale } from '../../../lib/copy';
import { renderPage } from '../../../test-utils';

vi.mock('../../../lib/strapi', () => ({ readList: vi.fn() }));
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
  useParams: () => ({ locale: 'ro' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

const read = vi.mocked(readList);

const slot = (date: string, time: string, spotsLeft: number): WorkshopSlot => ({ date, time, capacity: 6, spotsLeft });

const vitraliu: Workshop = {
  id: 1, documentId: 'w1', slug: 'vitraliu-pentru-incepatori', title: 'Vitraliu pentru începători',
  description: 'O zi la banc.\nTot materialul e inclus.',
  media: [{ id: 5, url: '/uploads/panel.jpg', alternativeText: 'Panou', mime: 'image/jpeg' }],
  sessions: [slot('2031-03-22', '10:00', 0), slot('2031-03-15', '10:00', 3)],
  type: { documentId: 't1', name: 'Vitraliu' },
  workshopStatus: 'upcoming', sortOrder: 1, createdAt: '2031-01-02T00:00:00.000Z',
};

const fullUp: Workshop = {
  id: 2, documentId: 'w2', slug: 'mozaic-din-cioburi', title: 'Mozaic din cioburi', description: null,
  media: [], sessions: [slot('2031-04-01', '11:00', 0)], type: null,
  workshopStatus: 'upcoming', sortOrder: 2, createdAt: '2031-01-01T00:00:00.000Z',
};

const noSessions: Workshop = { ...fullUp, id: 3, documentId: 'w3', slug: 'bijuterii-din-sarma', title: 'Bijuterii din sârmă', sessions: [] };

type PostReply = { ok: boolean; status: number; body: unknown };

/**
 * The server read answers `workshops`. In the browser, the first GET /api/workshops
 * (the re-read on mount) answers `workshops` too, later ones `refetched` (default:
 * the same); POSTs answer `reply`.
 */
function stubApi(workshops: Workshop[], reply: PostReply = { ok: true, status: 200, body: { ok: true } }, refetched: Workshop[] = workshops) {
  read.mockResolvedValue({ ok: true, data: workshops });
  let gets = 0;
  const fetchMock = vi.fn().mockImplementation((_url: string, init?: RequestInit) =>
    Promise.resolve(
      init?.method === 'POST'
        ? { ok: reply.ok, status: reply.status, json: () => Promise.resolve(reply.body) }
        : { ok: true, status: 200, json: () => Promise.resolve({ data: gets++ === 0 ? workshops : refetched }) },
    ),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const workshopGets = (fetchMock: ReturnType<typeof vi.fn>) =>
  fetchMock.mock.calls.filter(([url, init]) => String(url).includes('/api/workshops') && !(init as RequestInit | undefined)?.method);

const posts = (fetchMock: ReturnType<typeof vi.fn>) =>
  fetchMock.mock.calls.filter(([, init]) => (init as RequestInit | undefined)?.method === 'POST');

/** Lets pending browser reads land (inside act, so React applies them quietly). */
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

/** Renders the server page, then lets the browser's re-read on mount land. */
async function renderList(locale: Locale = 'ro') {
  const result = await renderPage(WorkshopsPage, locale);
  await settle();
  return result;
}

const card = (title: string) => screen.getByRole('article', { name: title });

async function openForm(user: ReturnType<typeof userEvent.setup>) {
  const c = card(vitraliu.title);
  await user.click(within(c).getByRole('button', { name: 'Înscrie-te' }));
  return c;
}

async function fillForm(user: ReturnType<typeof userEvent.setup>, c: HTMLElement, overrides: Partial<Record<'name' | 'email' | 'phone' | 'notes', string>> = {}) {
  const v = { name: 'Ana Pop', email: 'ana@example.com', phone: '+40 712 345 678', notes: 'Vin cu o prietenă.', ...overrides };
  await user.type(within(c).getByRole('textbox', { name: /^nume/i }), v.name);
  await user.type(within(c).getByRole('textbox', { name: /^email/i }), v.email);
  await user.type(within(c).getByRole('textbox', { name: /^telefon/i }), v.phone);
  if (v.notes) await user.type(within(c).getByRole('textbox', { name: /mențiuni/i }), v.notes);
}

beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_STRAPI_URL', 'http://cms.test');
  read.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('reads the workshops on the server in the page language', async () => {
  stubApi([vitraliu]);
  await renderList('en');
  expect(read).toHaveBeenCalledWith('workshops', 'en');
});

it('shows the upcoming heading before the workshop cards and lists title and description', async () => {
  stubApi([vitraliu]);
  await renderList();

  const title = screen.getByRole('heading', { name: vitraliu.title });
  const upcoming = screen.getByText('URMĂTOARELE WORKSHOPURI');
  const how = screen.getByText('CUM DECURGE O SESIUNE');
  expect(screen.getByText('Alege un workshop și rezervă-ți locul.')).toBeInTheDocument();
  expect(upcoming.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(title.compareDocumentPosition(how) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByText(/O zi la banc\./)).toHaveTextContent('O zi la banc. Tot materialul e inclus.');
  expect(screen.getByRole('heading', { level: 1, name: 'Workshop' })).toBeInTheDocument();
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
});

it('renders the cards from the server data before any browser read', async () => {
  stubApi([vitraliu]);
  // Nothing has run in the browser yet: the cards come from the server read.
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
  await renderPage(WorkshopsPage, 'ro');
  const c = card(vitraliu.title);
  expect(within(c).getByRole('radio', { name: /15 martie/i })).toHaveAccessibleName(expect.stringContaining('3 locuri libere'));
});

it('re-reads places on mount', async () => {
  const fetchMock = stubApi([vitraliu]);
  const fresh: Workshop = { ...vitraliu, sessions: [slot('2031-03-22', '10:00', 0), slot('2031-03-15', '10:00', 1)] };
  fetchMock.mockImplementation(() => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ data: [fresh] }) }));
  await renderList();

  expect(workshopGets(fetchMock)).toHaveLength(1);
  expect(String(workshopGets(fetchMock)[0][0])).toBe('http://cms.test/api/workshops?locale=ro');
  const c = card(vitraliu.title);
  const radios = within(c).getAllByRole('radio');
  expect(radios).toHaveLength(2);
  expect(radios[0]).toHaveAccessibleName(expect.stringContaining('1 loc liber'));
  expect(radios[0]).toHaveAccessibleName(expect.stringContaining('15 martie'));
  expect(radios[1]).toHaveAccessibleName(expect.stringContaining('22 martie'));
  expect(radios[1]).toBeDisabled();
});

it('keeps the server data when the browser read fails', async () => {
  for (const failure of [
    () => Promise.reject(new TypeError('Failed to fetch')),
    () => Promise.resolve({ ok: false, status: 500, json: () => Promise.resolve(null) }),
  ]) {
    stubApi([vitraliu]);
    const fetchMock = vi.fn(failure);
    vi.stubGlobal('fetch', fetchMock);
    const { unmount } = await renderList();
    expect(fetchMock).toHaveBeenCalled();
    const c = card(vitraliu.title);
    expect(within(c).getByRole('radio', { name: /15 martie/i })).toHaveAccessibleName(expect.stringContaining('3 locuri libere'));
    expect(within(c).getByRole('button', { name: 'Înscrie-te' })).toBeEnabled();
    expect(screen.queryByRole('alert')).toBeNull();
    unmount();
  }
});

it('lists dates with places left; a full date is disabled', async () => {
  stubApi([vitraliu]);
  await renderList();
  const c = card(vitraliu.title);

  const group = within(c).getByRole('radiogroup', { name: 'Date disponibile' });
  const open = within(group).getByRole('radio', { name: /15 martie/i });
  const full = within(group).getByRole('radio', { name: /22 martie/i });
  expect(open).toBeEnabled();
  expect(open).toHaveAccessibleName(expect.stringContaining('3 locuri libere'));
  expect(full).toBeDisabled();
  expect(full).toHaveAccessibleName(expect.stringContaining('complet'));
  // sorted: 15 March comes first even though the API listed 22 March first
  expect(within(group).getAllByRole('radio')[0]).toBe(open);
});

it('puts the places under the date on a phone and beside it from sm up', async () => {
  stubApi([vitraliu]);
  await renderList();
  const places = within(card(vitraliu.title)).getByText('3 locuri libere');
  expect(places.parentElement).toHaveClass('flex-col', 'sm:flex-row');
});

it('shows the workshop type as a badge, and none when the workshop has no type', async () => {
  stubApi([vitraliu, fullUp]);
  await renderList();

  expect(within(card(vitraliu.title)).getByText('VITRALIU')).toBeInTheDocument();
  expect(within(card(fullUp.title)).queryByText('VITRALIU')).toBeNull();
});

it('preselects the only free date', async () => {
  stubApi([vitraliu]);
  await renderList();
  const c = card(vitraliu.title);
  expect(within(c).getByRole('radio', { name: /15 martie/i })).toBeChecked();
  expect(within(c).getByRole('button', { name: 'Înscrie-te' })).toBeEnabled();
});

it('sign-up form has name, email, phone and notes, and no people field', async () => {
  const user = userEvent.setup();
  stubApi([vitraliu]);
  await renderList();
  const c = await openForm(user);

  expect(within(c).getByRole('textbox', { name: /^nume/i })).toBeInTheDocument();
  expect(within(c).getByRole('textbox', { name: /^email/i })).toBeInTheDocument();
  expect(within(c).getByRole('textbox', { name: /^telefon/i })).toBeInTheDocument();
  expect(within(c).getByRole('textbox', { name: 'Mențiuni (opțional)' })).toBeInTheDocument();
  expect(within(c).queryByRole('spinbutton')).toBeNull();
  expect(within(c).queryByText(/persoane|people/i)).toBeNull();
});

it('submits one place and shows the phone-confirmation message', async () => {
  const user = userEvent.setup();
  const fetchMock = stubApi([vitraliu]);
  await renderList();
  const c = await openForm(user);
  await fillForm(user, c);
  await user.click(within(c).getByRole('button', { name: /trimite înscrierea/i }));

  expect(await within(c).findByText(/O să fii contactat pentru confirmarea locului/)).toBeInTheDocument();
  const [post] = posts(fetchMock);
  expect(String(post[0])).toBe('http://cms.test/api/workshop-bookings');
  const sent = JSON.parse((post[1] as RequestInit).body as string).data;
  expect(sent).toEqual({
    workshopDocumentId: 'w1', date: '2031-03-15', time: '10:00',
    name: 'Ana Pop', email: 'ana@example.com', phone: '+40 712 345 678', people: 1, message: 'Vin cu o prietenă.',
    hp_confirm: '',
  });
  // The re-read after a sign-up (the first one ran on mount).
  await waitFor(() => expect(workshopGets(fetchMock)).toHaveLength(2));
  await settle();
  expect(within(c).queryByRole('button', { name: /trimite înscrierea/i })).toBeNull();
});

it('sends whatever a bot typed into the hidden hp_confirm field', async () => {
  const user = userEvent.setup();
  const fetchMock = stubApi([vitraliu]);
  const { container } = await renderList();
  const c = await openForm(user);
  await fillForm(user, c);
  const trap = container.querySelector<HTMLInputElement>('input[name="hp_confirm"]')!;
  expect(trap).toHaveAttribute('tabindex', '-1');
  expect(trap).toHaveAttribute('aria-hidden', 'true');
  await user.type(trap, 'bot');
  await user.click(within(c).getByRole('button', { name: /trimite înscrierea/i }));
  await within(c).findByText(/O să fii contactat/);
  await settle();
  expect(JSON.parse((posts(fetchMock)[0][1] as RequestInit).body as string).data.hp_confirm).toBe('bot');
});

it('blocks submit and shows errors when email or phone are invalid', async () => {
  const user = userEvent.setup();
  const fetchMock = stubApi([vitraliu]);
  await renderList();
  const c = await openForm(user);
  await fillForm(user, c, { email: 'ana@', phone: 'abc' });
  await user.click(within(c).getByRole('button', { name: /trimite înscrierea/i }));

  expect(await within(c).findByText(/adresă de email validă/i)).toBeInTheDocument();
  expect(within(c).getByText(/număr de telefon valid/i)).toBeInTheDocument();
  expect(within(c).getByRole('textbox', { name: /^email/i })).toHaveAttribute('aria-invalid', 'true');
  expect(posts(fetchMock)).toHaveLength(0);
});

const CONFLICT = 'Locul tocmai a fost ocupat. Alege, te rog, altă dată.';
const NO_DATES = 'Momentan nu sunt date disponibile.';
const conflictReply: PostReply = {
  ok: false, status: 409,
  body: { data: null, error: { status: 409, name: 'NoSpotsLeft', message: 'Not enough spots left for this session.', details: { spotsLeft: 0 } } },
};

it('a 409 keeps the conflict message after the refetch, and the date that filled up cannot be submitted', async () => {
  const user = userEvent.setup();
  const several: Workshop = {
    ...vitraliu,
    sessions: [slot('2031-03-15', '10:00', 3), slot('2031-03-22', '10:00', 0), slot('2031-03-29', '10:00', 2), slot('2031-04-05', '10:00', 4)],
  };
  const afterwards: Workshop = { ...several, sessions: several.sessions.map((s) => (s.date === '2031-03-15' ? { ...s, spotsLeft: 0 } : s)) };
  const fetchMock = stubApi([several], conflictReply, [afterwards]);
  await renderList();
  const c = card(vitraliu.title);
  await user.click(within(c).getByRole('radio', { name: /15 martie/i }));
  await user.click(within(c).getByRole('button', { name: 'Înscrie-te' }));
  await fillForm(user, c);
  await user.click(within(c).getByRole('button', { name: /trimite înscrierea/i }));

  await waitFor(() => expect(workshopGets(fetchMock)).toHaveLength(2));
  await waitFor(() => expect(within(c).getByRole('radio', { name: /15 martie/i })).toBeDisabled());
  expect(within(c).getByRole('alert')).toHaveTextContent(CONFLICT);
  expect(within(c).queryByRole('button', { name: /trimite înscrierea/i })).toBeNull();
  expect(within(c).getByRole('button', { name: 'Înscrie-te' })).toBeDisabled();
  expect(within(c).queryByText(/O să fii contactat/)).toBeNull();
  expect(posts(fetchMock)).toHaveLength(1);

  // picking another date clears the message
  await user.click(within(c).getByRole('radio', { name: /29 martie/i }));
  expect(within(c).queryByText(CONFLICT)).toBeNull();
});

it('a 409 on the only date shows both the conflict message and the no-dates text', async () => {
  const user = userEvent.setup();
  const single: Workshop = { ...vitraliu, sessions: [slot('2031-03-15', '10:00', 3)] };
  const afterwards: Workshop = { ...single, sessions: [slot('2031-03-15', '10:00', 0)] };
  const fetchMock = stubApi([single], conflictReply, [afterwards]);
  await renderList();
  const c = await openForm(user);
  await fillForm(user, c);
  await user.click(within(c).getByRole('button', { name: /trimite înscrierea/i }));

  expect(await within(c).findByText(NO_DATES)).toBeInTheDocument();
  expect(within(c).getByRole('alert')).toHaveTextContent(CONFLICT);
  expect(within(c).getByText(CONFLICT).compareDocumentPosition(within(c).getByText(NO_DATES)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(within(c).queryByRole('button', { name: /trimite înscrierea/i })).toBeNull();
  expect(workshopGets(fetchMock)).toHaveLength(2);
});

it('a 404 (date gone) refetches and says the date is no longer available', async () => {
  const user = userEvent.setup();
  const fetchMock = stubApi([vitraliu], {
    ok: false, status: 404,
    body: { data: null, error: { status: 404, name: 'NotFoundError', message: 'Session not found.', details: {} } },
  }, [{ ...vitraliu, sessions: [slot('2031-03-22', '10:00', 0)] }]);
  await renderList();
  const c = await openForm(user);
  await fillForm(user, c);
  await user.click(within(c).getByRole('button', { name: /trimite înscrierea/i }));

  expect(await within(c).findByText(NO_DATES)).toBeInTheDocument();
  expect(within(c).getByRole('alert')).toHaveTextContent('Data aceasta nu mai este disponibilă. Alege, te rog, alta.');
  expect(workshopGets(fetchMock)).toHaveLength(2);
  expect(within(c).queryByText(/O să fii contactat/)).toBeNull();
});

it('a 409 whose re-read fails keeps the message and the server data', async () => {
  const user = userEvent.setup();
  const fetchMock = stubApi([vitraliu], conflictReply);
  await renderList();
  // From now on every browser read fails.
  fetchMock.mockImplementation((_url: string, init?: RequestInit) =>
    init?.method === 'POST'
      ? Promise.resolve({ ok: false, status: 409, json: () => Promise.resolve(conflictReply.body) })
      : Promise.reject(new TypeError('Failed to fetch')),
  );
  const c = await openForm(user);
  await fillForm(user, c);
  await user.click(within(c).getByRole('button', { name: /trimite înscrierea/i }));

  expect(await within(c).findByText(CONFLICT)).toBeInTheDocument();
  await settle();
  expect(within(c).getByRole('radio', { name: /15 martie/i })).toHaveAccessibleName(expect.stringContaining('3 locuri libere'));
});

it('says when there are too many sign-ups, and on any other failure where to write instead', async () => {
  const user = userEvent.setup();
  stubApi([vitraliu], { ok: false, status: 429, body: null });
  await renderList();
  const c = await openForm(user);
  await fillForm(user, c);
  await user.click(within(c).getByRole('button', { name: /trimite înscrierea/i }));
  expect(await within(c).findByRole('alert')).toHaveTextContent('Prea multe înscrieri');
});

it('shows the server field errors on their fields (message → notes)', async () => {
  const user = userEvent.setup();
  stubApi([vitraliu], {
    ok: false, status: 400,
    body: { error: { status: 400, message: 'Invalid', details: { errors: { message: 'Prea lung.' } } } },
  });
  await renderList();
  const c = await openForm(user);
  await fillForm(user, c);
  await user.click(within(c).getByRole('button', { name: /trimite înscrierea/i }));
  expect(await within(c).findByText('Prea lung.')).toBeInTheDocument();
  expect(within(c).getByRole('textbox', { name: /mențiuni/i })).toHaveAttribute('aria-invalid', 'true');
});

it('falls back to the studio email when the failure has no field to point at', async () => {
  const user = userEvent.setup();
  stubApi([vitraliu], { ok: false, status: 500, body: null });
  await renderList();
  const c = await openForm(user);
  await fillForm(user, c);
  await user.click(within(c).getByRole('button', { name: /trimite înscrierea/i }));
  expect(await within(c).findByRole('alert')).toHaveTextContent(SITE.email);
});

it('after a sign-up, "sign up another person" returns to the dates with an empty form', async () => {
  const user = userEvent.setup();
  const fetchMock = stubApi([vitraliu]);
  await renderList();
  const c = await openForm(user);
  await fillForm(user, c);
  await user.click(within(c).getByRole('button', { name: /trimite înscrierea/i }));
  await user.click(await within(c).findByRole('button', { name: 'Înscrie încă o persoană' }));
  await settle();

  expect(within(c).queryByText(/O să fii contactat/)).toBeNull();
  expect(within(c).getByRole('radiogroup', { name: 'Date disponibile' })).toBeInTheDocument();
  expect(within(c).getByRole('textbox', { name: /^nume/i })).toHaveValue('');
  expect(within(c).getByRole('textbox', { name: /^email/i })).toHaveValue('');
  expect(within(c).getByRole('textbox', { name: /^telefon/i })).toHaveValue('');
  expect(within(c).getByRole('button', { name: /trimite înscrierea/i })).toBeInTheDocument();
  expect(posts(fetchMock)).toHaveLength(1);
});

it('workshop without free dates shows the no-dates text and no sign-up button', async () => {
  stubApi([fullUp, noSessions]);
  await renderList();

  for (const w of [fullUp, noSessions]) {
    const c = card(w.title);
    expect(within(c).getByText('Momentan nu sunt date disponibile.')).toBeInTheDocument();
    expect(within(c).queryByRole('button', { name: 'Înscrie-te' })).toBeNull();
    expect(within(c).queryByRole('radiogroup')).toBeNull();
  }
});

it('shows the empty text when there are no workshops', async () => {
  stubApi([]);
  await renderList();
  expect(screen.getByText('Workshopurile noi apar aici în curând.')).toBeInTheDocument();
  expect(screen.queryByRole('article')).toBeNull();
});

it('keeps the copy and reports the error when the workshops could not be read', async () => {
  stubApi([]);
  read.mockResolvedValue({ ok: false });
  await renderList();
  expect(screen.getByRole('alert')).toHaveTextContent(/nu pot fi încărcate/i);
  expect(screen.getByRole('heading', { level: 1, name: 'Workshop' })).toBeInTheDocument();
  expect(screen.queryByText('Workshopurile noi apar aici în curând.')).toBeNull();
  expect(screen.getByText('URMĂTOAREA DATĂ').parentElement).toHaveTextContent('LA CERERE');
});

it('fills the hero with live facts: the next free date, how many workshops, and where', async () => {
  stubApi([vitraliu, fullUp]);
  await renderList();

  const next = screen.getByText('URMĂTOAREA DATĂ').parentElement!;
  // 22 March is full, so the next date a visitor can still join is the 15th.
  expect(next).toHaveTextContent(/15 MAR\.? 2031/);
  expect(screen.getByText('WORKSHOPURI').parentElement).toHaveTextContent('02');
  expect(screen.getByText('UNDE').parentElement).toHaveTextContent('STUDIO, BUCUREȘTI');
});

it('says dates are on request in the hero when nothing can be booked', async () => {
  stubApi([fullUp]);
  await renderList();
  expect(screen.getByText('URMĂTOAREA DATĂ').parentElement).toHaveTextContent('LA CERERE');
});

it('renders the page in English, dates day-first', async () => {
  stubApi([vitraliu]);
  await renderList('en');
  expect(screen.getByText('UPCOMING WORKSHOPS')).toBeInTheDocument();
  expect(screen.getByText('NEXT DATE').parentElement).toHaveTextContent('SAT, 15 MAR 2031');
  expect(within(card(vitraliu.title)).getByRole('radio', { name: /Saturday 15 March · 10:00/ }))
    .toHaveAccessibleName(expect.stringContaining('3 places left'));
});

const finished: Workshop = {
  ...vitraliu, id: 9, documentId: 'w9', slug: 'vitraliu-de-toamna', title: 'Vitraliu de toamnă', workshopStatus: 'past', sessions: [],
};

it('lists a finished workshop under "Trecute" as a link to its own page, without a sign-up', async () => {
  stubApi([vitraliu, finished]);
  await renderList();

  const link = screen.getByRole('link', { name: /Vitraliu de toamnă/ });
  expect(link).toHaveAttribute('href', '/workshopuri/vitraliu-de-toamna');
  expect(within(link).getByText(/Vezi workshopul/)).toBeInTheDocument();
  expect(within(link).queryByText(/O zi la banc/)).toBeNull();

  // After the upcoming cards, and not among them.
  const pastLabel = screen.getByText('TRECUTE');
  const upcomingTitle = screen.getByRole('heading', { name: vitraliu.title });
  expect(upcomingTitle.compareDocumentPosition(pastLabel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.queryByRole('article', { name: finished.title })).toBeNull();
  // Only the upcoming one counts in the hero.
  expect(screen.getByText('WORKSHOPURI').parentElement).toHaveTextContent('01');
});

it('links a finished workshop under its English address', async () => {
  stubApi([vitraliu, finished]);
  await renderList('en');
  expect(screen.getByRole('link', { name: /Vitraliu de toamnă/ })).toHaveAttribute('href', '/en/workshops/vitraliu-de-toamna');
});

it('renders a finished workshop without a slug as a plain card, with no link', async () => {
  stubApi([vitraliu, { ...finished, slug: '' }]);
  const { container } = await renderList();
  expect(screen.getByRole('heading', { name: finished.title })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Vitraliu de toamnă/ })).toBeNull();
  expect(container.querySelector('a[href$="/workshopuri/"]')).toBeNull();
});

it('gives the finished section the #trecute anchor the detail breadcrumb jumps to', async () => {
  stubApi([vitraliu, finished]);
  const { container } = await renderList();
  const section = container.querySelector('#trecute')!;
  expect(section).toHaveClass('scroll-mt-20');
  expect(within(section as HTMLElement).getByText('TRECUTE')).toBeInTheDocument();
});

it('shows no "Trecute" section while nothing is finished', async () => {
  stubApi([vitraliu]);
  await renderList();
  expect(screen.queryByText('TRECUTE')).toBeNull();
});

const longText = `${'Tai, suprapui și modelezi un panou din sticle reciclate. '.repeat(8)}Ultima frază.`;

it('holds a long description to a few lines and opens the whole text in a modal', async () => {
  stubApi([{ ...vitraliu, description: longText }]);
  await renderList();
  const user = userEvent.setup();
  const c = card(vitraliu.title);

  expect(within(c).getByText(/Ultima frază\./)).toHaveClass('line-clamp-4');
  const readAll = within(c).getByRole('button', { name: /Citește tot/ });
  await user.click(readAll);

  const dialog = screen.getByRole('dialog', { name: vitraliu.title });
  expect(within(dialog).getByText(/Ultima frază\./)).not.toHaveClass('line-clamp-4');

  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).toBeNull();
  // Focus goes back to where the visitor was.
  expect(readAll).toHaveFocus();
});

it('offers no "read all" when the description is short', async () => {
  stubApi([vitraliu]);
  await renderList();
  const c = card(vitraliu.title);
  expect(within(c).queryByRole('button', { name: /Citește tot/ })).toBeNull();
});

it('shows the first photo of a card through the image optimizer', async () => {
  stubApi([vitraliu]);
  await renderList();
  const img = within(card(vitraliu.title)).getByAltText('Panou');
  expect(new URL(img.getAttribute('src')!, 'http://localhost').searchParams.get('url')).toBe('http://cms.test/uploads/panel.jpg');
});

// ── Fix round 1 ──────────────────────────────────────────────────────────────

/** A promise resolved from outside, to hold a browser read back. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}

const okReply = (data: Workshop[]) => ({ ok: true, status: 200, json: () => Promise.resolve({ data }) });

/**
 * The server read answers `workshops`; the browser's first GET (on mount) waits
 * for `mount.resolve(...)`, later GETs answer `later`; POSTs answer `reply`.
 */
function stubHeldMount(workshops: Workshop[], later: Workshop[] = workshops, reply: PostReply = conflictReply) {
  read.mockResolvedValue({ ok: true, data: workshops });
  const mount = deferred<Workshop[]>();
  let gets = 0;
  const fetchMock = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
    if (init?.method === 'POST') return Promise.resolve({ ok: reply.ok, status: reply.status, json: () => Promise.resolve(reply.body) });
    return gets++ === 0 ? mount.promise.then(okReply) : Promise.resolve(okReply(later));
  });
  vi.stubGlobal('fetch', fetchMock);
  return { fetchMock, mount };
}

const fill = (w: Workshop, date: string): Workshop =>
  ({ ...w, sessions: w.sessions.map((s) => (s.date === date ? { ...s, spotsLeft: 0 } : s)) });

const threeDates: Workshop = {
  ...vitraliu,
  sessions: [slot('2031-03-15', '10:00', 3), slot('2031-03-22', '10:00', 2), slot('2031-03-29', '10:00', 0)],
};

it('I1: a mount re-read that fills the chosen date shows "place just taken" and binds no form to the only other date', async () => {
  const user = userEvent.setup();
  const { mount } = stubHeldMount([threeDates]);
  await renderPage(WorkshopsPage, 'ro');
  const c = card(vitraliu.title);
  await user.click(within(c).getByRole('radio', { name: /15 martie/i }));
  await user.click(within(c).getByRole('button', { name: 'Înscrie-te' }));
  expect(within(c).getByRole('textbox', { name: /^nume/i })).toBeInTheDocument();

  // The re-read lands: 15 March is full, 22 March is the only free date left.
  await act(async () => mount.resolve([fill(threeDates, '2031-03-15')]));

  expect(within(c).getByRole('alert')).toHaveTextContent(CONFLICT);
  expect(within(c).queryByRole('textbox', { name: /^nume/i })).toBeNull();
  expect(within(c).queryByRole('button', { name: /trimite înscrierea/i })).toBeNull();
  expect(within(c).getByRole('radio', { name: /22 martie/i })).not.toBeChecked();
  expect(within(c).getByRole('button', { name: 'Înscrie-te' })).toBeDisabled();

  await user.click(within(c).getByRole('radio', { name: /22 martie/i }));
  expect(within(c).queryByText(CONFLICT)).toBeNull();
  expect(within(c).getByRole('button', { name: 'Înscrie-te' })).toBeEnabled();
});

it('I1: the same with two other dates free: the message shows and nothing is selected', async () => {
  const user = userEvent.setup();
  const fourDates: Workshop = { ...threeDates, sessions: [...threeDates.sessions.slice(0, 2), slot('2031-04-05', '10:00', 4)] };
  const { mount } = stubHeldMount([fourDates]);
  await renderPage(WorkshopsPage, 'ro');
  const c = card(vitraliu.title);
  await user.click(within(c).getByRole('radio', { name: /15 martie/i }));
  await user.click(within(c).getByRole('button', { name: 'Înscrie-te' }));

  await act(async () => mount.resolve([fill(fourDates, '2031-03-15')]));

  expect(within(c).getByRole('alert')).toHaveTextContent(CONFLICT);
  expect(within(c).queryByRole('textbox', { name: /^nume/i })).toBeNull();
  expect(within(c).getAllByRole('radio').filter((r) => (r as HTMLInputElement).checked)).toHaveLength(0);
  expect(within(c).getByRole('button', { name: 'Înscrie-te' })).toBeDisabled();
});

it('I1: a form opened on the only free date is not moved to another date by a re-read', async () => {
  const user = userEvent.setup();
  const oneFree: Workshop = { ...threeDates, sessions: [slot('2031-03-15', '10:00', 3), slot('2031-03-22', '10:00', 0)] };
  const { mount } = stubHeldMount([oneFree]);
  await renderPage(WorkshopsPage, 'ro');
  const c = card(vitraliu.title);
  // Untouched: the only free date is preselected, and the form opens on it.
  await user.click(within(c).getByRole('button', { name: 'Înscrie-te' }));

  // 15 March fills, 22 March frees up.
  await act(async () => mount.resolve([{ ...oneFree, sessions: [slot('2031-03-15', '10:00', 0), slot('2031-03-22', '10:00', 1)] }]));

  expect(within(c).getByRole('alert')).toHaveTextContent(CONFLICT);
  expect(within(c).queryByRole('textbox', { name: /^nume/i })).toBeNull();
  expect(within(c).getByRole('button', { name: 'Înscrie-te' })).toBeDisabled();
});

it('I1: untouched, the card still preselects the only free date after a re-read', async () => {
  const { mount } = stubHeldMount([threeDates]);
  await renderPage(WorkshopsPage, 'ro');
  const c = card(vitraliu.title);
  expect(within(c).getByRole('button', { name: 'Înscrie-te' })).toBeDisabled();

  await act(async () => mount.resolve([fill(threeDates, '2031-03-15')]));

  expect(within(c).getByRole('radio', { name: /22 martie/i })).toBeChecked();
  expect(within(c).getByRole('button', { name: 'Înscrie-te' })).toBeEnabled();
  expect(within(c).queryByRole('alert')).toBeNull();
});

it('M1: a slow older read landing after a newer one does not overwrite it', async () => {
  const user = userEvent.setup();
  const two: Workshop = { ...vitraliu, sessions: [slot('2031-03-15', '10:00', 3), slot('2031-03-22', '10:00', 2)] };
  const { mount, fetchMock } = stubHeldMount([two], [fill(two, '2031-03-15')]);
  await renderPage(WorkshopsPage, 'ro');
  const c = card(vitraliu.title);
  await user.click(within(c).getByRole('radio', { name: /15 martie/i }));
  await user.click(within(c).getByRole('button', { name: 'Înscrie-te' }));
  await fillForm(user, c);
  // 409: the card asks for a new read, which answers at once with 15 March full.
  await user.click(within(c).getByRole('button', { name: /trimite înscrierea/i }));
  await waitFor(() => expect(within(c).getByRole('radio', { name: /15 martie/i })).toBeDisabled());
  expect(workshopGets(fetchMock)).toHaveLength(2);

  // Only now does the mount read answer, with the older picture.
  await act(async () => mount.resolve([two]));
  expect(within(c).getByRole('radio', { name: /15 martie/i })).toBeDisabled();
  expect(within(c).getByRole('radio', { name: /15 martie/i })).toHaveAccessibleName(expect.stringContaining('complet'));
});

it('M2: the hero shows the server data first, then follows the re-read', async () => {
  const { mount } = stubHeldMount([vitraliu]);
  await renderPage(WorkshopsPage, 'ro');
  expect(screen.getByText('URMĂTOAREA DATĂ').parentElement).toHaveTextContent('SÂM., 15 MAR. 2031');
  expect(screen.getByText('WORKSHOPURI').parentElement).toHaveTextContent('01');

  // The fresh read shows 15 March full and 5 April newly open.
  await act(async () => mount.resolve([{ ...vitraliu, sessions: [slot('2031-03-15', '10:00', 0), slot('2031-04-05', '10:00', 2)] }]));
  expect(screen.getByText('URMĂTOAREA DATĂ').parentElement).toHaveTextContent('SÂM., 05 APR. 2031');
  expect(screen.getByText('WORKSHOPURI').parentElement).toHaveTextContent('01');
});

it('M2: the hero says "on request" once the re-read shows every date full', async () => {
  const { mount } = stubHeldMount([vitraliu]);
  await renderPage(WorkshopsPage, 'ro');
  await act(async () => mount.resolve([{ ...vitraliu, sessions: vitraliu.sessions.map((s) => ({ ...s, spotsLeft: 0 })) }]));
  expect(screen.getByText('URMĂTOAREA DATĂ').parentElement).toHaveTextContent('LA CERERE');
});

it('I2: writes card dates and the hero date exactly, in Romanian', async () => {
  stubApi([vitraliu]);
  await renderList('ro');
  expect(within(card(vitraliu.title)).getByText('sâmbătă, 15 martie · 10:00')).toBeInTheDocument();
  expect(screen.getByText('URMĂTOAREA DATĂ').parentElement).toHaveTextContent(/^URMĂTOAREA DATĂSÂM\., 15 MAR\. 2031$/);
});

it('I2: writes card dates and the hero date exactly, in English', async () => {
  stubApi([vitraliu]);
  await renderList('en');
  expect(within(card(vitraliu.title)).getByText('Saturday 15 March · 10:00')).toBeInTheDocument();
  expect(screen.getByText('NEXT DATE').parentElement).toHaveTextContent(/^NEXT DATESAT, 15 MAR 2031$/);
});
