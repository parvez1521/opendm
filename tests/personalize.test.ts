import { describe, expect, it } from 'vitest';
import { renderTemplate } from '@/lib/automation/personalize';

describe('renderTemplate', () => {
  it('substitutes the username with an @ prefix', () => {
    expect(renderTemplate('Hey {username}', 'alice')).toBe('Hey @alice');
    expect(renderTemplate('{username}, your guide is ready', 'alice')).toBe('@alice, your guide is ready');
  });

  it('does not double an @ the caller already included', () => {
    expect(renderTemplate('Hey {username}', '@alice')).toBe('Hey @alice');
    expect(renderTemplate('Hey {username}', ' @alice ')).toBe('Hey @alice');
  });

  it('trims the username before using it', () => {
    expect(renderTemplate('Hey {username}', '  bob  ')).toBe('Hey @bob');
  });

  it('strips the placeholder and the space before punctuation when the username is missing', () => {
    expect(renderTemplate('Hey {username}!', null)).toBe('Hey!');
    expect(renderTemplate('Hey {username}!', undefined)).toBe('Hey!');
    expect(renderTemplate('Hi {username}, welcome', null)).toBe('Hi, welcome');
  });

  it('treats a blank username as missing', () => {
    expect(renderTemplate('Hey {username}!', '')).toBe('Hey!');
    expect(renderTemplate('Hey {username}!', '   ')).toBe('Hey!');
  });

  it('collapses the leftover whitespace and trims the result', () => {
    expect(renderTemplate('  Hey   {username}   there  ', null)).toBe('Hey there');
  });

  it('replaces every placeholder', () => {
    expect(renderTemplate('{username} and {username}', 'alice')).toBe('@alice and @alice');
    expect(renderTemplate('{username} and {username}', null)).toBe('and');
  });

  it('leaves text without the placeholder unchanged', () => {
    expect(renderTemplate('Hello there', 'alice')).toBe('Hello there');
    expect(renderTemplate('Hello there', null)).toBe('Hello there');
    expect(renderTemplate('', null)).toBe('');
  });
});
