import { store } from '@shared/store';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { HomePage } from './HomePage';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

describe('HomePage', () => {
  it('renders hero title and categories', () => {
    render(
      <Provider store={store}>
        <HomePage />
      </Provider>,
    );
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getAllByText(/Fútbol|Football/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Fútbol sala|Futsal/i).length).toBeGreaterThan(0);
  });
});
