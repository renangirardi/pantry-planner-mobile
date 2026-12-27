import { screen } from 'expo-router/testing-library';

import EditMarket from 'app/markets/[id]';
import { STORAGE_KEYS } from 'services/storage';
import { renderApp, seed, visit } from 'testing/app-router';

describe('edit market screen', () => {
  it('opens a market with no aisles with one blank row', async () => {
    await seed(STORAGE_KEYS.MARKETS, [{ id: 'm1', name: 'Corner', aisles: [] }]);
    await renderApp({ 'markets/[id]/index': EditMarket });

    await visit('/markets/m1');
    await screen.findByDisplayValue('Corner');

    const names = screen.getAllByPlaceholderText('Ex: Beverages, Cleaning...');
    expect(names.map((input) => input.props.value)).toEqual(['']);
    expect(screen.getByPlaceholderText('Nº').props.value).toBe('');
  });
});
