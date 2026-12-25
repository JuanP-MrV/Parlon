import { createElement } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import ExamSession from '../src/components/exam-session';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe('ExamSession', () => {
  it('shows the Mixed, Single language, and Start exam buttons', async () => {
    render(createElement(ExamSession));
    expect(await screen.findByRole('button', { name: 'Mixed' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Single language' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Start exam' })).toBeTruthy();
  });

  it('starts an exam card with due progress and a text answer input', async () => {
    render(createElement(ExamSession));
    fireEvent.click(await screen.findByRole('button', { name: 'Start exam' }));
    expect(await screen.findByText(/due/)).toBeTruthy();
    expect(screen.getAllByText(/^(ES|EN|FR|DE)$/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole('textbox').length).toBeGreaterThanOrEqual(1);
  });
});
