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

  it('offers undo after deleting and restores the exact deleted entry', async () => {
    const custom = [
      {
        id: 'keep-1',
        es: 'hola',
        en: 'Hello',
        fr: 'Bonjour',
        de: 'Hallo',
        box: 3,
        dueAt: '2027-02-01',
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ];
    localStorage.setItem('jp-words-v1', JSON.stringify(custom));

    render(createElement(WordsBoard));
    await screen.findByText(/hola/);

    fireEvent.click(screen.getByRole('checkbox', { name: 'hola' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete selected' }));
    const dialog = await screen.findByRole('alertdialog');
    const confirmDelete = Array.from(dialog.querySelectorAll('button')).find(
      button => button.textContent === 'Delete selected'
    );
    expect(confirmDelete).toBeTruthy();
    fireEvent.click(confirmDelete!);

    expect(await screen.findByRole('status')).toBeTruthy();
    expect(screen.queryByText(/hola/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(await screen.findByText(/hola/)).toBeTruthy();
    expect(JSON.parse(localStorage.getItem('jp-words-v1') ?? 'null')).toEqual(custom);
  });

  it('restores a valid quarantined backup from the Restore backup button', async () => {
    const backup = [
      {
        id: 'bak-1',
        es: 'gracias',
        en: 'Thank you',
        fr: 'Merci',
        de: 'Danke',
        box: 2,
        dueAt: '2027-01-10',
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ];
    localStorage.setItem('jp-words-v1-backup', JSON.stringify(backup));

    render(createElement(WordsBoard));
    await screen.findByText(/hola/);

    fireEvent.click(screen.getByRole('button', { name: 'Restore backup' }));
    expect(await screen.findByText(/gracias/)).toBeTruthy();
    expect(screen.getByRole('status').textContent).toBe('Restored 1 word from backup.');
    expect(JSON.parse(localStorage.getItem('jp-words-v1') ?? 'null')).toEqual(backup);
  });

  it('shows an error alert and leaves current words intact when backup is invalid', async () => {
    localStorage.setItem('jp-words-v1-backup', '{corrupt-backup');

    render(createElement(WordsBoard));
    await screen.findByText(/hola/);

    fireEvent.click(screen.getByRole('button', { name: 'Restore backup' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText(/hola/)).toBeTruthy();
  });

  it('keeps the missing-backup alert visible if the backup disappears before clicking Restore backup', async () => {
    localStorage.setItem('jp-words-v1-backup', '[]');

    render(createElement(WordsBoard));
    await screen.findByText(/hola/);

    localStorage.removeItem('jp-words-v1-backup');
    fireEvent.click(screen.getByRole('button', { name: 'Restore backup' }));

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('No backup was found.');
    expect(screen.queryByRole('button', { name: 'Restore backup' })).toBeNull();
    expect(screen.getByText(/hola/)).toBeTruthy();
  });

  it('blocks undo with a duplicate error if a matching Spanish word was added during the undo window', async () => {
    const custom = [
      {
        id: 'keep-1',
        es: 'hola',
        en: 'Hello',
        fr: 'Bonjour',
        de: 'Hallo',
        box: 3,
        dueAt: '2027-02-01',
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ];
    localStorage.setItem('jp-words-v1', JSON.stringify(custom));

    render(createElement(WordsBoard));
    await screen.findByText(/hola/);

    fireEvent.click(screen.getByRole('checkbox', { name: 'hola' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete selected' }));
    const confirmDialog = await screen.findByRole('alertdialog');
    const confirmDelete = Array.from(confirmDialog.querySelectorAll('button')).find(
      button => button.textContent === 'Delete selected'
    );
    expect(confirmDelete).toBeTruthy();
    fireEvent.click(confirmDelete!);

    expect(await screen.findByRole('status')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    fireEvent.change(screen.getByLabelText('ES'), { target: { value: 'Hóla' } });
    fireEvent.change(screen.getByLabelText('EN'), { target: { value: 'Hi again' } });
    fireEvent.change(screen.getByLabelText('FR'), { target: { value: 'Salut' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('A word with this Spanish text already exists.');
    expect(JSON.parse(localStorage.getItem('jp-words-v1') ?? '[]')).toHaveLength(1);
  });
});
