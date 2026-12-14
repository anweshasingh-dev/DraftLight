import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CompanionPanel from './CompanionPanel';


const project = {
  id: 'project-1',
  title: 'Launch plan',
  content: 'Goal: launch the project. The checklist is still partial.',
  created_at: '2026-10-01T10:00:00Z',
  updated_at: '2026-10-02T10:00:00Z',
};

const analysis = {
  where_you_left_off: 'The launch goal is clear and the checklist has started.',
  unfinished: ['The remaining launch tasks have not been listed.'],
  next_steps: [
    {
      title: 'Complete the checklist',
      description: 'Turn the partial list into a usable sequence.',
      action: 'Write the next three launch tasks.',
    },
    {
      title: 'Choose an owner',
      description: 'Clarify who will review the launch.',
      action: 'Name one reviewer.',
    },
    {
      title: 'Set a date',
      description: 'Resolve the open timing decision.',
      action: 'List two possible dates.',
    },
  ],
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});


describe('copying next steps', () => {
  async function showAnalysis(writeText) {
    vi.stubGlobal('navigator', { clipboard: writeText ? { writeText } : undefined });
    const analyzeProject = vi.fn().mockResolvedValue(analysis);
    const view = render(<CompanionPanel project={project} analyzeProject={analyzeProject} />);
    fireEvent.click(screen.getByRole('button', { name: 'Analyze my project' }));
    await screen.findByRole('heading', { name: 'What you could do next' });
    return { ...view, analyzeProject };
  }

  it('copies each complete step and preserves project content', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const originalContent = project.content;
    await showAnalysis(writeText);

    for (const step of analysis.next_steps) {
      fireEvent.click(screen.getByRole('button', { name: `Copy step: ${step.title}` }));
      await waitFor(() => expect(writeText).toHaveBeenLastCalledWith(
        [step.title, step.description, step.action].join('\n\n'),
      ));
    }

    expect(await screen.findAllByText('Step copied.')).toHaveLength(3);
    expect(project.content).toBe(originalContent);
  });

  it('shows a recoverable clipboard failure and allows retry', async () => {
    const writeText = vi.fn()
      .mockRejectedValueOnce(new Error('Permission denied'))
      .mockResolvedValueOnce(undefined);
    await showAnalysis(writeText);

    const button = screen.getByRole('button', { name: 'Copy step: Complete the checklist' });
    fireEvent.click(button);
    expect(await screen.findByText(/Could not copy this step/)).not.toBeNull();
    expect(screen.queryByText('Step copied.')).toBeNull();

    fireEvent.click(button);
    expect(await screen.findByText('Step copied.')).not.toBeNull();
    expect(writeText).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(/Could not copy this step/)).toBeNull();
  });

  it('offers manual copying when the Clipboard API is unavailable', async () => {
    await showAnalysis();
    fireEvent.click(screen.getByRole('button', { name: 'Copy step: Complete the checklist' }));

    expect(await screen.findByText(/Clipboard access is unavailable/)).not.toBeNull();
    expect(screen.getByText(analysis.next_steps[0].action)).not.toBeNull();
    expect(screen.queryByText('Step copied.')).toBeNull();
  });

  it('prevents duplicate requests while copying is pending', async () => {
    let finishCopy;
    const writeText = vi.fn(() => new Promise((resolve) => { finishCopy = resolve; }));
    await showAnalysis(writeText);

    const button = screen.getByRole('button', { name: 'Copy step: Complete the checklist' });
    fireEvent.click(button);
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('Copying...');
    fireEvent.click(button);
    expect(writeText).toHaveBeenCalledTimes(1);

    finishCopy();
    await screen.findByText('Step copied.');
    expect(button.disabled).toBe(false);
  });

  it('discards pending copy feedback when a new analysis replaces the steps', async () => {
    let finishCopy;
    const writeText = vi.fn(() => new Promise((resolve) => { finishCopy = resolve; }));
    const { analyzeProject } = await showAnalysis(writeText);
    fireEvent.click(screen.getByRole('button', { name: 'Copy step: Complete the checklist' }));

    analyzeProject.mockResolvedValueOnce({
      ...analysis,
      next_steps: analysis.next_steps.map((step) => ({ ...step, action: 'A new action.' })),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Analyze again' }));
    await screen.findAllByText('A new action.');

    await act(async () => { finishCopy(); });
    expect(screen.queryByText('Step copied.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Copy step: Complete the checklist' }).disabled)
      .toBe(false);
  });

  it('keeps pending copy feedback out of another project', async () => {
    let finishCopy;
    const writeText = vi.fn(() => new Promise((resolve) => { finishCopy = resolve; }));
    const { rerender } = await showAnalysis(writeText);
    fireEvent.click(screen.getByRole('button', { name: 'Copy step: Complete the checklist' }));

    rerender(<CompanionPanel key="other-project" project={{ ...project, id: 'other-project' }} />);
    await act(async () => { finishCopy(); });

    expect(screen.queryByText('Step copied.')).toBeNull();
    expect(screen.queryByRole('button', { name: /Copy step:/ })).toBeNull();
    expect(screen.getByRole('button', { name: 'Analyze my project' })).not.toBeNull();
  });
});

describe('CompanionPanel', () => {
  it('displays a validated analysis without changing project content', async () => {
    const analyzeProject = vi.fn().mockResolvedValue(analysis);
    const originalContent = project.content;
    render(<CompanionPanel project={project} analyzeProject={analyzeProject} />);

    fireEvent.click(screen.getByRole('button', { name: 'Analyze my project' }));

    await screen.findByRole('heading', { name: 'Where you left off' });
    expect(screen.getByText(analysis.where_you_left_off)).not.toBeNull();
    expect(screen.getByRole('heading', { name: "What's unfinished" })).not.toBeNull();
    expect(screen.getByRole('heading', { name: 'What you could do next' })).not.toBeNull();
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(analyzeProject).toHaveBeenCalledWith(project.id, { signal: expect.any(Object) });
    expect(project.content).toBe(originalContent);
  });

  it('shows an understandable request failure and allows retry', async () => {
    const analyzeProject = vi
      .fn()
      .mockRejectedValueOnce(new Error('Draftlight could not reach Ollama. Start Ollama locally.'))
      .mockResolvedValueOnce(analysis);
    render(<CompanionPanel project={project} analyzeProject={analyzeProject} />);

    fireEvent.click(screen.getByRole('button', { name: 'Analyze my project' }));

    expect((await screen.findByRole('alert')).textContent).toContain('could not reach Ollama');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(analyzeProject).toHaveBeenCalledTimes(2));
    expect(await screen.findByText(analysis.where_you_left_off)).not.toBeNull();
  });

  it('offers cancellation while local inference is running', () => {
    const analyzeProject = vi.fn((_projectId, { signal }) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
      }),
    );
    render(<CompanionPanel project={project} analyzeProject={analyzeProject} />);

    fireEvent.click(screen.getByRole('button', { name: 'Analyze my project' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.getByRole('button', { name: 'Analyze my project' })).not.toBeNull();
  });

  it('waits for the latest project edits to be saved before analysis', () => {
    const analyzeProject = vi.fn();
    render(
      <CompanionPanel
        project={project}
        isProjectSaved={false}
        analyzeProject={analyzeProject}
      />,
    );

    const button = screen.getByRole('button', { name: 'Analyze my project' });
    expect(button.disabled).toBe(true);
    expect(screen.getByText(/latest edits to finish saving/i)).not.toBeNull();
    fireEvent.click(button);
    expect(analyzeProject).not.toHaveBeenCalled();
  });
});
