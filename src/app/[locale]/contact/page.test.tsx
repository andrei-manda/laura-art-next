import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import ContactPage from './page';
import type { ReactElement } from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { localeProps, renderPage } from '../../../test-utils';

/** Renders the page again in place (as when the address's query changes), keeping the form's state. */
async function rerenderPage(rerender: (ui: ReactElement) => void) {
  rerender(
    <NextIntlClientProvider locale="ro" messages={{}}>
      {await ContactPage(localeProps('ro'))}
    </NextIntlClientProvider>,
  );
}

let query = '';
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/contact',
  useParams: () => ({ locale: 'ro' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(query),
}));

const fetchMock = vi.fn();

beforeEach(() => {
  query = '';
  vi.stubEnv('NEXT_PUBLIC_STRAPI_URL', 'http://cms.test');
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({ ok: true, json: () => Promise.resolve({ ok: true }) });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const messageBox = () => screen.getByRole('textbox', { name: /mesaj/i }) as HTMLTextAreaElement;

async function fillAndSend() {
  const user = userEvent.setup();
  await user.type(screen.getByRole('textbox', { name: /nume/i }), 'Ana');
  await user.type(screen.getByRole('textbox', { name: /email/i }), 'ana@example.com');
  if (!messageBox().value) await user.type(messageBox(), 'A ring, please.');
  await user.click(screen.getByRole('button', { name: /trimite mesajul/i }));
  await waitFor(() => expect(screen.getByText(/mulțumesc/i)).toBeInTheDocument());
  const post = fetchMock.mock.calls.find(([, init]) => (init as RequestInit | undefined)?.method === 'POST');
  expect(post).toBeDefined();
  expect(post![0]).toBe('http://cms.test/api/contact-submissions');
  return JSON.parse((post![1] as RequestInit).body as string).data as Record<string, unknown>;
}

// Ported from ContactPage.test.tsx
it('has no subject picker — only name, email and message', async () => {
  await renderPage(ContactPage, 'ro');

  expect(screen.queryByText(/what is it about/i)).toBeNull();
  expect(screen.queryByRole('button', { name: /commission/i })).toBeNull();
  expect(screen.getByRole('textbox', { name: /nume/i })).toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: /email/i })).toBeInTheDocument();
  expect(messageBox()).toBeInTheDocument();
});

// Ported from ContactPage.test.tsx (the workshops address is now localized)
it('routes workshop sign-ups to the workshop page, with no "ateliere" wording', async () => {
  await renderPage(ContactPage, 'ro');

  expect(screen.getByText('WORKSHOP')).toBeInTheDocument();
  expect(screen.getByText(/Alege o dată și înscrie-te direct pe pagina de workshop\./)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /vezi workshopurile/i })).toHaveAttribute('href', '/workshopuri');
  expect(screen.getByRole('link', { name: /expoziții trecute/i })).toHaveAttribute('href', '/expozitii');
  expect(screen.queryByText(/ateliere/i)).toBeNull();
});

// Ported from ContactPage.test.tsx
it('blocks submission and reports per-field errors when the form is empty', async () => {
  const user = userEvent.setup();
  await renderPage(ContactPage, 'ro');

  await user.click(screen.getByRole('button', { name: /trimite mesajul/i }));

  expect(await screen.findByText(/scrie-ți numele/i)).toBeInTheDocument();
  expect(screen.getByText(/email validă/i)).toBeInTheDocument();
  expect(fetchMock).not.toHaveBeenCalled();
});

// Ported from ContactPage.test.tsx
it('posts name, email and message without a subject, then shows the success card', async () => {
  await renderPage(ContactPage, 'ro');
  const sent = await fillAndSend();

  expect(sent).toMatchObject({ name: 'Ana', email: 'ana@example.com', message: 'A ring, please.' });
  expect(sent).not.toHaveProperty('subject');
  expect(sent).toHaveProperty('hp_confirm', '');
  expect(sent).not.toHaveProperty('company');
});

it('shows the API’s rate-limit message on 429', async () => {
  fetchMock.mockResolvedValue({ ok: false, status: 429, json: () => Promise.resolve({ error: { message: 'Too many' } }) });
  const user = userEvent.setup();
  await renderPage(ContactPage, 'ro');
  await user.type(screen.getByRole('textbox', { name: /nume/i }), 'Ana');
  await user.type(screen.getByRole('textbox', { name: /email/i }), 'ana@example.com');
  await user.type(messageBox(), 'Salut');
  await user.click(screen.getByRole('button', { name: /trimite mesajul/i }));
  expect(await screen.findByText('Prea multe mesaje — te rog încearcă mai târziu.')).toBeInTheDocument();
});

it('has exactly one h1 and the studio details server-rendered', async () => {
  await renderPage(ContactPage, 'ro');
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(screen.getByRole('heading', { level: 1, name: 'Hai să vorbim' })).toBeInTheDocument();
  expect(screen.getByText('STUDIOUL')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 2, name: 'Vino în studio.' })).toBeInTheDocument();
});

it('starts with an empty message without a piece in the address', async () => {
  await renderPage(ContactPage, 'ro');
  expect(messageBox().value).toBe('');
});

it('prefills the message with the piece from ?piece=', async () => {
  query = 'piece=Inel%20sigiliu%20cu%20onix';
  await renderPage(ContactPage, 'ro');
  await waitFor(() => expect(messageBox().value).toBe('Bună! Mă interesează piesa „Inel sigiliu cu onix”.'));
});

it('prefills it in English on the English page', async () => {
  query = 'piece=Onyx%20Signet%20Ring';
  await renderPage(ContactPage, 'en');
  const box = screen.getByRole('textbox', { name: /message/i }) as HTMLTextAreaElement;
  await waitFor(() => expect(box.value).toBe('Hello! I\'m interested in the piece “Onyx Signet Ring”.'));
});

it('sends the prefilled message, still with hp_confirm and never company', async () => {
  query = 'piece=Inel%20sigiliu%20cu%20onix';
  await renderPage(ContactPage, 'ro');
  await waitFor(() => expect(messageBox().value).not.toBe(''));
  const sent = await fillAndSend();

  expect(sent).toMatchObject({ message: 'Bună! Mă interesează piesa „Inel sigiliu cu onix”.' });
  expect(sent).toHaveProperty('hp_confirm', '');
  expect(sent).not.toHaveProperty('company');
});

it('cuts a piece name longer than 120 characters', async () => {
  query = `piece=${encodeURIComponent('x'.repeat(200))}`;
  await renderPage(ContactPage, 'ro');
  await waitFor(() => expect(messageBox().value).toBe(`Bună! Mă interesează piesa „${'x'.repeat(120)}”.`));
});

it('treats markup in the piece name as plain text', async () => {
  query = `piece=${encodeURIComponent('<script>alert(1)</script>')}`;
  const { container } = await renderPage(ContactPage, 'ro');
  await waitFor(() => expect(messageBox().value).toBe('Bună! Mă interesează piesa „<script>alert(1)</script>”.'));
  expect(container.querySelector('script')).toBeNull();
});

it('drops control characters and line breaks from the piece name', async () => {
  query = `piece=${encodeURIComponent('Inel\r\nsigiliu\u0000\u0007 cu\tonix')}`;
  await renderPage(ContactPage, 'ro');
  await waitFor(() => expect(messageBox().value).toBe('Bună! Mă interesează piesa „Inel sigiliu cu onix”.'));
});

it('ignores an empty or blank piece', async () => {
  query = 'piece=%20%0A';
  await renderPage(ContactPage, 'ro');
  // Let any effect run before checking nothing was filled in.
  await new Promise((r) => setTimeout(r, 0));
  expect(messageBox().value).toBe('');
});

it('strips invisible format characters (bidi overrides, zero-width) from the piece name', async () => {
  query = `piece=${encodeURIComponent('In​el‮ sigiliu﻿ cu⁦ onix­')}`;
  await renderPage(ContactPage, 'ro');
  await waitFor(() => expect(messageBox().value).toBe('Bună! Mă interesează piesa „Inel sigiliu cu onix”.'));
});

it('never overwrites what the visitor typed: not when the prefill runs, not when the piece in the address changes', async () => {
  const user = userEvent.setup();
  const { rerender } = await renderPage(ContactPage, 'ro');
  await user.type(messageBox(), 'Textul meu');

  // A piece arrives in the address after the visitor has typed.
  query = 'piece=Inel%20sigiliu';
  await rerenderPage(rerender);
  await new Promise((r) => setTimeout(r, 0));
  expect(messageBox().value).toBe('Textul meu');

  // And another one: still the visitor's text.
  query = 'piece=Alt%20inel';
  await rerenderPage(rerender);
  await new Promise((r) => setTimeout(r, 0));
  expect(messageBox().value).toBe('Textul meu');
});

it('after a prefill the visitor may rewrite the message; a new piece in the address leaves it alone', async () => {
  const user = userEvent.setup();
  query = 'piece=Inel%20sigiliu';
  const { rerender } = await renderPage(ContactPage, 'ro');
  await waitFor(() => expect(messageBox().value).toContain('Inel sigiliu'));
  await user.clear(messageBox());
  await user.type(messageBox(), 'Altceva');

  query = 'piece=Alt%20inel';
  await rerenderPage(rerender);
  await new Promise((r) => setTimeout(r, 0));
  expect(messageBox().value).toBe('Altceva');
});
