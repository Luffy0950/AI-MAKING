import { it, expect } from 'vitest';
import { parseSuggestions } from './suggestions';

const full = 'Answer here.\n\n```suggestions\nShow me in Laravel\nAdd error handling\n```';

it('splits body and suggestions', async () => {
  expect(parseSuggestions(full)).toEqual({
    body: 'Answer here.',
    suggestions: ['Show me in Laravel', 'Add error handling'],
  });
});

it('hides an unclosed block while streaming', async () => {
  expect(parseSuggestions('Answer.\n```suggestions\nShow me')).toEqual({ body: 'Answer.', suggestions: [] });
});

it('hides a half-streamed opening fence', async () => {
  expect(parseSuggestions('Answer.\n```sugg')).toEqual({ body: 'Answer.', suggestions: [] });
});

it('returns text unchanged when no block', async () => {
  expect(parseSuggestions('Just text')).toEqual({ body: 'Just text', suggestions: [] });
});

it('keeps at most 3, drops blank lines and leading "- " or "1. "', async () => {
  const t = '```suggestions\n- a\n\n2. b\nc\nd\n```';
  expect(parseSuggestions(t).suggestions).toEqual(['a', 'b', 'c']);
});

it('leaves other code blocks alone', async () => {
  expect(parseSuggestions('```php\necho 1;\n```').body).toBe('```php\necho 1;\n```');
});
