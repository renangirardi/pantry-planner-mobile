// Brief fix-dropped-rows: why the market form refuses a save. The toasts are tested on the screens.
import { Aisle } from 'interfaces/Aisle';
import { marketFormError } from 'utils/market-form-validation';

/** An aisle as stored: an imported backup may hold the number as a number, or not at all. */
const aisle = (name: string, number?: unknown) => ({ id: 'a1', name, number }) as Aisle;
const error = (...aisles: Aisle[]) => marketFormError({ name: 'Corner', aisles });
const unnamed = (number: string) => `Name aisle ${number}, or remove it.`;

describe('marketFormError', () => {
  it('checks the market name before the aisles', () => {
    expect(marketFormError({ name: '', aisles: [aisle('', '5')] })).toBe(
      'Market name is required.'
    );
  });

  it.each([
    { how: 'text', name: '', number: '5', shown: '5' },
    { how: 'a number', name: '', number: 5, shown: '5' },
    { how: 'the number zero', name: '', number: 0, shown: '0' },
    { how: 'between spaces, beside a name of spaces', name: '  ', number: '  8  ', shown: '8' },
  ])('refuses an unnamed aisle whose number is $how', ({ name, number, shown }) => {
    expect(error(aisle(name, number))).toBe(unnamed(shown));
  });

  it('names the first unnamed aisle on screen, not the lowest number', () => {
    expect(error(aisle('Dairy', '1'), aisle('', '8'), aisle('', '3'))).toBe(unnamed('8'));
  });

  it.each([
    { how: 'empty', number: '' },
    { how: 'only spaces', number: '  ' },
    { how: 'missing', number: undefined },
    { how: 'null', number: null },
  ])('allows a blank row whose number is $how', ({ number }) => {
    expect(error(aisle('', number))).toBeUndefined();
  });

  it('allows a named market with named aisles, with or without a number', () => {
    expect(error(aisle('Dairy', '7'), aisle('Bakery', ''), aisle('Frozen'))).toBeUndefined();
  });
});
