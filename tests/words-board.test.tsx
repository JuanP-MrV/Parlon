import { createElement } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

  it('exports the current word list as a JSON file download', async () => {
    const createObjectURL = vi.fn(() => 'blob:mock-url');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, configurable: true });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(createElement(WordsBoard));
    await screen.findByText(/hola/);
    fireEvent.click(screen.getByRole('button', { name: 'Export JSON' }));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
    clickSpy.mockRestore();
  });

  it('shows an error alert and leaves the list unchanged on invalid JSON import', async () => {
    render(createElement(WordsBoard));
    await screen.findByText(/hola/);

    const fileInput = screen.getByLabelText('Import JSON') as HTMLInputElement;
    const badFile = new File(['{broken json'], 'bad.json', { type: 'application/json' });
    fireEvent.change(fileInput, { target: { files: [badFile] } });

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText(/hola/)).toBeTruthy();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('shows an error alert and leaves the list unchanged on schema-invalid JSON import', async () => {
    render(createElement(WordsBoard));
    await screen.findByText(/hola/);

    const fileInput = screen.getByLabelText('Import JSON') as HTMLInputElement;
    const badSchemaFile = new File([JSON.stringify([{ id: '1', es: 'hola' }])], 'bad-schema.json', {
      type: 'application/json',
    });
    fireEvent.change(fileInput, { target: { files: [badSchemaFile] } });

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText(/hola/)).toBeTruthy();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('confirms before replacing the current list with a valid imported JSON file', async () => {
    const imported = [
      {
        id: 'imp-1',
        es: 'gracias',
        en: 'Thank you',
        fr: 'Merci',
        de: 'Danke',
        box: 2,
        dueAt: '2027-01-10',
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ];
    render(createElement(WordsBoard));
    await screen.findByText(/hola/);

    const fileInput = screen.getByLabelText('Import JSON') as HTMLInputElement;
    const validFile = new File([JSON.stringify(imported)], 'words.json', { type: 'application/json' });
    fireEvent.change(fileInput, { target: { files: [validFile] } });

    expect(await screen.findByRole('alertdialog')).toBeTruthy();
    expect(screen.getByText('Replace 2 words with 1 imported word?')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.getByText(/hola/)).toBeTruthy();

    const validFileAgain = new File([JSON.stringify(imported)], 'words.json', { type: 'application/json' });
    fireEvent.change(fileInput, { target: { files: [validFileAgain] } });
    expect(await screen.findByRole('alertdialog')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Replace' }));
    expect(await screen.findByText(/gracias/)).toBeTruthy();
    expect(screen.queryByText(/hola/)).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('Imported 1 word.');
    expect(JSON.parse(localStorage.getItem('jp-words-v1') ?? 'null')).toEqual(imported);
  });

  it('ignores a stale earlier file read when a newer import is selected', async () => {
    const firstList = [
      {
        id: 'stale-1',
        es: 'adiós',
        en: 'Goodbye',
        fr: 'Au revoir',
        de: 'Tschüss',
        box: 1,
        dueAt: '2027-01-10',
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ];
    const secondList = [
      {
        id: 'fresh-1',
        es: 'gracias',
        en: 'Thank you',
        fr: 'Merci',
        de: 'Danke',
        box: 1,
        dueAt: '2027-01-10',
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ];

    let resolveFirst!: (value: string) => void;
    let resolveSecond!: (value: string) => void;
    const firstFile = new File([''], 'first.json', { type: 'application/json' });
    const secondFile = new File([''], 'second.json', { type: 'application/json' });
    Object.defineProperty(firstFile, 'text', {
      value: () => new Promise<string>(resolve => (resolveFirst = resolve)),
    });
    Object.defineProperty(secondFile, 'text', {
      value: () => new Promise<string>(resolve => (resolveSecond = resolve)),
    });

    render(createElement(WordsBoard));
    await screen.findByText(/hola/);

    const fileInput = screen.getByLabelText('Import JSON') as HTMLInputElement;
    fireEvent.change(fileInput, { target: { files: [firstFile] } });
    fireEvent.change(fileInput, { target: { files: [secondFile] } });

    resolveSecond(JSON.stringify(secondList));
    expect(await screen.findByRole('alertdialog')).toBeTruthy();

    resolveFirst(JSON.stringify(firstList));
    await waitFor(() => {
      expect(screen.getByRole('alertdialog')).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Replace' }));
    expect(await screen.findByText(/gracias/)).toBeTruthy();
    expect(screen.queryByText(/adiós/)).toBeNull();
    expect(JSON.parse(localStorage.getItem('jp-words-v1') ?? 'null')).toEqual(secondList);
  });
});
