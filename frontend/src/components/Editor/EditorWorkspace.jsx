import { useEffect, useRef, useState } from 'react';
import {
  Bold,
  Circle,
  Code2,
  FileText,
  Italic,
  Link,
  List,
  ListOrdered,
  Minus,
  MoreHorizontal,
  PencilLine,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
} from 'lucide-react';
import './EditorWorkspace.css';

function getWordCount(content) {
  const trimmed = content.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function formatUpdatedAt(timestamp) {
  const date = new Date(timestamp);

  if (Number.isNaN(date.getTime())) return 'Recently';

  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

function FormattingButton({ label, children, onClick, disabled = false, pressed }) {
  return (
    <button
      type="button"
      className="formatting-button"
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function FormattingToolbar({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onLineFormat,
  onWrap,
  onInsertLink,
  onInsertDivider,
}) {
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);

  function runMoreAction(action) {
    action();
    setIsMoreMenuOpen(false);
  }

  return (
    <div className="formatting-toolbar" role="toolbar" aria-label="Text formatting">
      <FormattingButton label="Undo" onClick={onUndo} disabled={!canUndo}>
        <Undo2 size={17} />
      </FormattingButton>
      <FormattingButton label="Redo" onClick={onRedo} disabled={!canRedo}>
        <Redo2 size={17} />
      </FormattingButton>
      <span className="toolbar-divider" aria-hidden="true" />

      {[1, 2, 3].map((level) => (
        <FormattingButton
          key={level}
          label={`Heading ${level}`}
          onClick={() => onLineFormat(`heading-${level}`)}
        >
          <b>H{level}</b>
        </FormattingButton>
      ))}
      <span className="toolbar-divider" aria-hidden="true" />

      <FormattingButton label="Bold" onClick={() => onWrap('**', '**', 'bold text')}>
        <Bold size={17} />
      </FormattingButton>
      <FormattingButton label="Italic" onClick={() => onWrap('_', '_', 'italic text')}>
        <Italic size={17} />
      </FormattingButton>
      <FormattingButton
        label="Underline"
        onClick={() => onWrap('<u>', '</u>', 'underlined text')}
      >
        <Underline size={17} />
      </FormattingButton>
      <span className="toolbar-divider" aria-hidden="true" />

      <FormattingButton label="Bulleted list" onClick={() => onLineFormat('list')}>
        <List size={17} />
      </FormattingButton>
      <FormattingButton label="Numbered list" onClick={() => onLineFormat('ordered-list')}>
        <ListOrdered size={17} />
      </FormattingButton>
      <FormattingButton label="Quote" onClick={() => onLineFormat('quote')}>
        <Quote size={17} />
      </FormattingButton>
      <span className="toolbar-divider" aria-hidden="true" />

      <FormattingButton label="Insert link" onClick={onInsertLink}>
        <Link size={17} />
      </FormattingButton>
      <span className="toolbar-more">
        <FormattingButton
          label="More formatting"
          pressed={isMoreMenuOpen}
          onClick={() => setIsMoreMenuOpen((isOpen) => !isOpen)}
        >
          <MoreHorizontal size={17} />
        </FormattingButton>
        {isMoreMenuOpen && (
          <span className="formatting-more-menu" role="menu">
            <button
              type="button"
              role="menuitem"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => runMoreAction(() => onWrap('~~', '~~', 'strikethrough text'))}
            >
              <Strikethrough size={15} /> Strikethrough
            </button>
            <button
              type="button"
              role="menuitem"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => runMoreAction(() => onWrap('`', '`', 'code'))}
            >
              <Code2 size={15} /> Inline code
            </button>
            <button
              type="button"
              role="menuitem"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => runMoreAction(onInsertDivider)}
            >
              <Minus size={15} /> Divider
            </button>
          </span>
        )}
      </span>
    </div>
  );
}

function getLineRange(value, selectionStart, selectionEnd) {
  const start = value.lastIndexOf('\n', Math.max(0, selectionStart - 1)) + 1;
  const nextLineBreak = value.indexOf('\n', selectionEnd);
  const end = nextLineBreak === -1 ? value.length : nextLineBreak;
  return { start, end };
}

function EditorWorkspace({
  project,
  persistenceLabel,
  focusRequest,
  onTitleChange,
  onContentChange,
}) {
  const titleInputRef = useRef(null);
  const contentInputRef = useRef(null);
  const contentRef = useRef(project.content);
  const historyRef = useRef({ undo: [], redo: [] });
  const [, setHistoryRevision] = useState(0);
  const wordCount = getWordCount(project.content);

  contentRef.current = project.content;

  useEffect(() => {
    if (focusRequest?.target === 'title') {
      titleInputRef.current?.focus();
      titleInputRef.current?.select();
    }

    if (focusRequest?.target === 'content') {
      contentInputRef.current?.focus();
    }
  }, [focusRequest]);

  function updateHistoryControls() {
    setHistoryRevision((revision) => revision + 1);
  }

  function restoreSelection(start, end = start) {
    requestAnimationFrame(() => {
      const textarea = contentInputRef.current;
      if (!textarea) return;
      textarea.focus();
      textarea.setSelectionRange(start, end);
    });
  }

  function commitContent(nextContent, selectionStart, selectionEnd, recordHistory = true) {
    const currentContent = contentRef.current;
    if (nextContent === currentContent) {
      restoreSelection(selectionStart, selectionEnd);
      return;
    }

    if (recordHistory) {
      const undoHistory = historyRef.current.undo;
      if (undoHistory.at(-1) !== currentContent) undoHistory.push(currentContent);
      if (undoHistory.length > 100) undoHistory.shift();
      historyRef.current.redo = [];
    }

    contentRef.current = nextContent;
    onContentChange(nextContent);
    updateHistoryControls();
    restoreSelection(selectionStart, selectionEnd);
  }

  function getSelection() {
    const textarea = contentInputRef.current;
    return {
      start: textarea?.selectionStart ?? 0,
      end: textarea?.selectionEnd ?? 0,
    };
  }

  function toggleWrap(opening, closing, placeholder) {
    const value = contentRef.current;
    const { start, end } = getSelection();
    const selectedText = value.slice(start, end);
    const hasSurroundingMarkers =
      start >= opening.length &&
      value.slice(start - opening.length, start) === opening &&
      value.slice(end, end + closing.length) === closing;

    if (hasSurroundingMarkers) {
      const nextContent =
        value.slice(0, start - opening.length) +
        selectedText +
        value.slice(end + closing.length);
      commitContent(nextContent, start - opening.length, end - opening.length);
      return;
    }

    const text = selectedText || placeholder;
    const replacement = `${opening}${text}${closing}`;
    const nextContent = value.slice(0, start) + replacement + value.slice(end);
    const innerStart = start + opening.length;
    commitContent(nextContent, innerStart, innerStart + text.length);
  }

  function toggleLineFormat(type) {
    const value = contentRef.current;
    const selection = getSelection();
    const range = getLineRange(value, selection.start, selection.end);
    const lines = value.slice(range.start, range.end).split('\n');
    let formattedLines;

    if (type.startsWith('heading-')) {
      const level = Number(type.slice(-1));
      const marker = `${'#'.repeat(level)} `;
      const isActive = lines.every((line) => !line.trim() || line.startsWith(marker));
      formattedLines = lines.map((line) => {
        if (!line.trim()) return line;
        const plainLine = line.replace(/^#{1,6}\s+/, '');
        return isActive ? plainLine : marker + plainLine;
      });
    } else if (type === 'ordered-list') {
      const isActive = lines.every((line) => !line.trim() || /^\d+\.\s+/.test(line));
      formattedLines = lines.map((line, index) => {
        if (!line.trim()) return line;
        const plainLine = line.replace(/^\d+\.\s+/, '');
        return isActive ? plainLine : `${index + 1}. ${plainLine}`;
      });
    } else {
      const marker = type === 'quote' ? '> ' : '- ';
      const pattern = type === 'quote' ? /^>\s+/ : /^[-*+]\s+/;
      const isActive = lines.every((line) => !line.trim() || pattern.test(line));
      formattedLines = lines.map((line) => {
        if (!line.trim()) return line;
        const plainLine = line.replace(pattern, '');
        return isActive ? plainLine : marker + plainLine;
      });
    }

    const replacement = formattedLines.join('\n');
    const nextContent = value.slice(0, range.start) + replacement + value.slice(range.end);
    commitContent(nextContent, range.start, range.start + replacement.length);
  }

  function insertLink() {
    const value = contentRef.current;
    const { start, end } = getSelection();
    const label = value.slice(start, end) || 'link text';
    const url = 'https://';
    const replacement = `[${label}](${url})`;
    const nextContent = value.slice(0, start) + replacement + value.slice(end);
    const urlStart = start + label.length + 3;
    commitContent(nextContent, urlStart, urlStart + url.length);
  }

  function insertDivider() {
    const value = contentRef.current;
    const { start, end } = getSelection();
    const before = value.slice(0, start);
    const after = value.slice(end);
    const prefix = before && !before.endsWith('\n\n') ? (before.endsWith('\n') ? '\n' : '\n\n') : '';
    const suffix = after && !after.startsWith('\n\n') ? (after.startsWith('\n') ? '\n' : '\n\n') : '';
    const replacement = `${prefix}---${suffix}`;
    const nextContent = before + replacement + after;
    const caret = start + replacement.length;
    commitContent(nextContent, caret, caret);
  }

  function undo() {
    const previousContent = historyRef.current.undo.pop();
    if (previousContent === undefined) return;
    historyRef.current.redo.push(contentRef.current);
    contentRef.current = previousContent;
    onContentChange(previousContent);
    updateHistoryControls();
    restoreSelection(previousContent.length);
  }

  function redo() {
    const nextContent = historyRef.current.redo.pop();
    if (nextContent === undefined) return;
    historyRef.current.undo.push(contentRef.current);
    contentRef.current = nextContent;
    onContentChange(nextContent);
    updateHistoryControls();
    restoreSelection(nextContent.length);
  }

  function handleContentChange(event) {
    const nextContent = event.target.value;
    const currentContent = contentRef.current;
    if (nextContent === currentContent) return;

    const undoHistory = historyRef.current.undo;
    if (undoHistory.at(-1) !== currentContent) undoHistory.push(currentContent);
    if (undoHistory.length > 100) undoHistory.shift();
    historyRef.current.redo = [];
    contentRef.current = nextContent;
    onContentChange(nextContent);
    updateHistoryControls();
  }

  function handleEditorKeyDown(event) {
    if (!(event.ctrlKey || event.metaKey)) return;
    if (event.key.toLowerCase() === 'z') {
      event.preventDefault();
      if (event.shiftKey) redo();
      else undo();
    } else if (event.key.toLowerCase() === 'y') {
      event.preventDefault();
      redo();
    }
  }

  const canUndo = historyRef.current.undo.length > 0;
  const canRedo = historyRef.current.redo.length > 0;

  return (
    <section className="editor-workspace" aria-label="Writing editor">
      <header className="editor-toolbar">
        <span className="window-label">
          <PencilLine size={14} strokeWidth={1.7} aria-hidden="true" />
          <span>02</span>
          Writing desk
        </span>
        <span className="memory-label" title={persistenceLabel}>
          <Circle size={6} fill="currentColor" aria-hidden="true" />
          {persistenceLabel}
        </span>
      </header>

      <div className="editor-scroll-area">
        <article className="editor-page">
          <header className="document-masthead">
            <span className="document-type">
              <FileText size={13} strokeWidth={1.7} aria-hidden="true" />
              Working document
            </span>
            <span className="document-date">Updated {formatUpdatedAt(project.updated_at)}</span>
          </header>

          <div className="title-field">
            <label className="editor-field-label" htmlFor="project-title">
              Project title
            </label>
            <input
              ref={titleInputRef}
              id="project-title"
              className="project-title-input"
              type="text"
              value={project.title}
              onChange={(event) => onTitleChange(event.target.value)}
              placeholder="Untitled project"
              autoComplete="off"
            />
          </div>

          <div className="title-rule" aria-hidden="true">
            <span />
          </div>

          <div className="writing-heading">
            <label className="editor-field-label" htmlFor="project-content">
              <span className='sr-only'>Project content</span>
              <span aria-hidden='true'>Project context</span>
            </label>
            <span>{wordCount.toLocaleString()} words</span>
          </div>

          <div className="writing-field">
            <textarea
              ref={contentInputRef}
              aria-label='Project content'
              id="project-content"
              className="writing-area"
              value={project.content}
              onChange={handleContentChange}
              onKeyDown={handleEditorKeyDown}
              placeholder="Begin wherever the light finds you…"
              spellCheck="true"
            />
          </div>

          <p className="editor-footnote">
            Keep the useful fragments. Draftlight will help you find the next thread later.
          </p>
          <FormattingToolbar
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={undo}
            onRedo={redo}
            onLineFormat={toggleLineFormat}
            onWrap={toggleWrap}
            onInsertLink={insertLink}
            onInsertDivider={insertDivider}
          />
        </article>
      </div>

      <footer className="editor-statusbar">
        <span className="document-mode">
          <Circle size={5} fill="currentColor" aria-hidden="true" />
          Local document
        </span>
        <span className="document-counts">
          <span>{wordCount.toLocaleString()} words</span>
          <span>{project.content.length.toLocaleString()} characters</span>
        </span>
      </footer>
    </section>
  );
}

export default EditorWorkspace;
