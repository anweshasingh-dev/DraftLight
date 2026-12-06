import React, { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import EditorWorkspace from './EditorWorkspace';

const project = {
  id: 'project-1',
  title: 'Formatting test',
  content: '',
  created_at: '2026-10-01T10:00:00Z',
  updated_at: '2026-10-02T10:00:00Z',
};

function EditorHarness({ initialContent }) {
  const [content, setContent] = useState(initialContent);

  return (
    <EditorWorkspace
      project={{ ...project, content }}
      persistenceLabel="Saved in SQLite"
      focusRequest={null}
      onTitleChange={() => {}}
      onContentChange={setContent}
    />
  );
}

function selectText(textarea, start, end) {
  textarea.focus();
  textarea.setSelectionRange(start, end);
  fireEvent.select(textarea);
}

afterEach(cleanup);

describe('EditorWorkspace formatting toolbar', () => {
  it('formats selected text and supports undo and redo', async () => {
    render(<EditorHarness initialContent="alpha beta" />);
    const textarea = screen.getByLabelText('Project content');

    selectText(textarea, 0, 5);
    fireEvent.click(screen.getByRole('button', { name: 'Bold' }));
    expect(textarea.value).toBe('**alpha** beta');

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(textarea.value).toBe('alpha beta');

    fireEvent.click(screen.getByRole('button', { name: 'Redo' }));
    expect(textarea.value).toBe('**alpha** beta');
  });

  it('applies a heading to each selected line', () => {
    render(<EditorHarness initialContent={'first\nsecond'} />);
    const textarea = screen.getByLabelText('Project content');

    selectText(textarea, 0, textarea.value.length);
    fireEvent.click(screen.getByRole('button', { name: 'Heading 2' }));

    expect(textarea.value).toBe('## first\n## second');
  });

  it('inserts links and exposes working extra formatting actions', () => {
    render(<EditorHarness initialContent="source" />);
    const textarea = screen.getByLabelText('Project content');

    selectText(textarea, 0, textarea.value.length);
    fireEvent.click(screen.getByRole('button', { name: 'Insert link' }));
    expect(textarea.value).toBe('[source](https://)');

    selectText(textarea, 1, 7);
    fireEvent.click(screen.getByRole('button', { name: 'More formatting' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Inline code' }));
    expect(textarea.value).toBe('[`source`](https://)');
  });

  it('does not render an image insertion control', async () => {
    render(<EditorHarness initialContent="draft" />);

    expect(screen.queryByRole('button', { name: /image/i })).toBeNull();
    await waitFor(() => expect(screen.getByRole('toolbar', { name: 'Text formatting' })).not.toBeNull());
  });
});
