import { store } from '@shared/store';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { HomePage } from './HomePage';

describe('HomePage', () => {
  it('renders hero title and categories', () => {
    render(
      <Provider store={store}>
        <MemoryRouter>
          <HomePage />
        </MemoryRouter>
      </Provider>,
    );
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getAllByText(/Fútbol|Football/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Fútbol sala|Futsal/i).length).toBeGreaterThan(0);
  });
});
