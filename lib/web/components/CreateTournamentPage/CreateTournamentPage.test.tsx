import { store } from '@shared/store';
import { setLoggedIn } from '@shared/store/slices/authSlice';
import { setCategoryType } from '@shared/store/slices/tournamentSlice';
import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { CreateTournamentPage } from './CreateTournamentPage';

const createTournament = vi.fn();
vi.mock('@shared/api/tournaments', () => ({ createTournament: (...a: unknown[]) => createTournament(...a) }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => '/',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

describe('CreateTournamentPage', () => {
  it('marca los campos que faltan y no envía nada', () => {
    store.dispatch(setLoggedIn({ token: 't', user: { id: 'u', email: 'a@b.c', plan: 'pro' } as never }));
    store.dispatch(setCategoryType('ages'));
    render(
      <Provider store={store}>
        <CreateTournamentPage embedded />
      </Provider>,
    );

    fireEvent.submit(document.querySelector('form')!);

    expect(createTournament).not.toHaveBeenCalled();
    expect(screen.getByText(/marcados en rojo|marked in red/i)).toBeInTheDocument();
    // deporte, nombre del torneo y nombre de la categoría
    expect(screen.getAllByText(/obligatorio|required/i).length).toBeGreaterThanOrEqual(3);
  });
});
