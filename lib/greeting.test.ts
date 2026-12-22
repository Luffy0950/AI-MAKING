import { it, expect } from 'vitest';
import { greeting } from './greeting';

it('greets by the time of day with the first name', async () => {
  expect(greeting(6, 'Troy Ayento')).toBe('Good morning, Troy');
  expect(greeting(11, 'Troy')).toBe('Good morning, Troy');
  expect(greeting(12, 'Troy')).toBe('Good afternoon, Troy');
  expect(greeting(17, 'Troy')).toBe('Good afternoon, Troy');
  expect(greeting(18, 'Troy')).toBe('Good evening, Troy');
  expect(greeting(2, 'Troy')).toBe('Good evening, Troy');
});

it('greets without a name when there is none', async () => {
  expect(greeting(9, '  ')).toBe('Good morning');
});
