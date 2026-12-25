import { createElement } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import WordsBoard from '../src/components/words-board';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe('WordsBoard', () => {
  it('renders the two seed rows on first run', async () => {
    render(createElement(WordsBoard));
    expect(await screen.findByText(/hola/)).toBeTruthy();
    expect(await screen.findByText(/buenos días/)).toBeTruthy();
  });

  it('filters rows by the search input', async () => {
    render(createElement(WordsBoard));
    await screen.findByText(/buenos días/);
    const searchInput = screen.getByPlaceholderText('Search words');
    fireEvent.change(searchInput, { target: { value: 'hallo' } });
    await waitFor(() => {
      expect(screen.getByText(/hola/)).toBeTruthy();
      expect(screen.queryByText(/buenos días/)).toBeNull();
    });
  });

  it('opens the add dialog from the add button', async () => {
    render(createElement(WordsBoard));
    await screen.findByText(/hola/);
    fireEvent.click(screen.getByRole('button', { name: /add/i }));
    expect(await screen.findByText(/Add word/)).toBeTruthy();
  });
});
