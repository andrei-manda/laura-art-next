import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, vi } from 'vitest';
import Header from './Header';
import { renderWithIntl } from '../test-utils';

// The browser address next/navigation reports; next-intl maps it to an internal path.
const nav = vi.hoisted(() => ({ pathname: '/' }));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => nav.pathname,
  useParams: () => ({ locale: 'ro' }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

afterEach(() => {
  nav.pathname = '/';
});

function renderHeader() {
  return renderWithIntl(<Header />, 'ro');
}

it('shows nav items with links only for built pages', () => {
  renderHeader();
  expect(screen.getAllByRole('link', { name: /bijuterii/i })[0]).toHaveAttribute('href', '/bijuterii');
  expect(screen.getAllByRole('link', { name: /diademe/i })[0]).toHaveAttribute('href', '/diademe');
  expect(screen.getAllByRole('link', { name: /d[ée]cor/i })[0]).toHaveAttribute('href', '/decor');
  expect(screen.getAllByRole('link', { name: /^workshop$/i })[0]).toHaveAttribute('href', '/workshopuri');
  expect(screen.queryByRole('link', { name: /ateliere/i })).toBeNull();
  expect(screen.getAllByRole('link', { name: /expoziții/i })[0]).toHaveAttribute('href', '/expozitii');
  expect(screen.getAllByRole('link', { name: /contact/i })[0]).toHaveAttribute('href', '/contact');
});

it('opens and closes the mobile menu, locking page scroll while it is open', async () => {
  const user = userEvent.setup();
  renderHeader();
  const toggle = screen.getByRole('button', { name: /meniu/i });
  await user.click(toggle);
  expect(screen.getByTestId('mobile-menu')).toBeInTheDocument();
  expect(document.body).toHaveClass('no-scroll');
  await user.click(screen.getByRole('button', { name: /închide meniul/i }));
  expect(screen.queryByTestId('mobile-menu')).toBeNull();
  expect(document.body).not.toHaveClass('no-scroll');
});

it('marks the section active on a piece page below it', () => {
  // next-intl reports this address as the internal path '/jewelry/[slug]'.
  nav.pathname = '/bijuterii/inel-sigiliu-cu-onix';
  renderHeader();
  const [jewelry] = screen.getAllByRole('link', { name: /bijuterii/i });
  expect(jewelry).toHaveAttribute('aria-current', 'page');
  expect(screen.getAllByRole('link', { name: /diademe/i })[0]).not.toHaveAttribute('aria-current');
});

it("does not mark Jewelry active on another collection's piece page", () => {
  nav.pathname = '/sticla-eco/x';
  renderHeader();
  expect(screen.getAllByRole('link', { name: /bijuterii/i })[0]).not.toHaveAttribute('aria-current');
  expect(screen.getAllByRole('link', { name: /sticlă eco/i })[0]).toHaveAttribute('aria-current', 'page');
});
