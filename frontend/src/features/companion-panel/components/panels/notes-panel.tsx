'use client';

import { Lightbulb, Palette, Pin, PinOff, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { SimpleTooltip } from '@/components/ui/tooltip';
import { useCompanionNotes } from '@/features/companion-panel/hooks/use-companion-notes';
import { NOTE_COLORS, type NoteColor } from '@/features/companion-panel/types/companion.types';

const NOTE_COLOR_CLASSES: Record<NoteColor, string> = {
  default: 'bg-surface border-line/70',
  yellow:
    'bg-amber-50/90 border-amber-200/90 text-amber-950 dark:bg-amber-950/30 dark:border-amber-800/40 dark:text-amber-100',
  green:
    'bg-emerald-50/90 border-emerald-200/90 text-emerald-950 dark:bg-emerald-950/30 dark:border-emerald-800/40 dark:text-emerald-100',
  blue: 'bg-blue-50/90 border-blue-200/90 text-blue-950 dark:bg-blue-950/30 dark:border-blue-800/40 dark:text-blue-100',
  purple:
    'bg-purple-50/90 border-purple-200/90 text-purple-950 dark:bg-purple-950/30 dark:border-purple-800/40 dark:text-purple-100',
  rose: 'bg-rose-50/90 border-rose-200/90 text-rose-950 dark:bg-rose-950/30 dark:border-rose-800/40 dark:text-rose-100',
};

const COLOR_DOT_CLASSES: Record<NoteColor, string> = {
  default: 'bg-slate-200 dark:bg-slate-700',
  yellow: 'bg-amber-400',
  green: 'bg-emerald-400',
  blue: 'bg-blue-400',
  purple: 'bg-purple-400',
  rose: 'bg-rose-400',
};

export function NotesPanel() {
  const { notes, isLoading, createNote, updateNote, deleteNote } = useCompanionNotes(true);

  // New note form state
  const [isComposing, setIsComposing] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newColor, setNewColor] = useState<NoteColor>('default');
  const [newPinned, setNewPinned] = useState(false);

  // Editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');

  // Palette popup state for existing notes
  const [paletteNoteId, setPaletteNoteId] = useState<string | null>(null);

  const handleSaveNewNote = async () => {
    if (!newContent.trim()) {
      setIsComposing(false);
      return;
    }
    await createNote({
      title: newTitle.trim() || undefined,
      content: newContent.trim(),
      color: newColor,
      isPinned: newPinned,
    });
    setNewTitle('');
    setNewContent('');
    setNewColor('default');
    setNewPinned(false);
    setIsComposing(false);
  };

  const handleStartEdit = (id: string, title: string, content: string) => {
    setEditingId(id);
    setEditTitle(title);
    setEditContent(content);
  };

  const handleSaveEdit = async (id: string) => {
    if (editingId !== id) {
      return;
    }
    setEditingId(null);
    if (!editContent.trim()) {
      return;
    }
    await updateNote({
      id,
      input: {
        title: editTitle.trim(),
        content: editContent.trim(),
      },
    });
  };

  const pinnedNotes = notes.filter((n) => n.isPinned);
  const otherNotes = notes.filter((n) => !n.isPinned);

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Scrollable list */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {/* Note Composer */}
        <div className="border-line bg-surface rounded-2xl border p-3.5 shadow-2xs transition-all">
          {!isComposing ? (
            <button
              type="button"
              onClick={() => setIsComposing(true)}
              className="text-fg-subtle flex w-full cursor-text items-center gap-2 text-left text-sm"
            >
              <Plus className="text-fg-subtle size-4" />
              <span>Tạo ghi chú mới...</span>
            </button>
          ) : (
            <div className="space-y-2.5">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Tiêu đề (tùy chọn)"
                className="text-fg placeholder:text-fg-subtle w-full bg-transparent text-sm font-semibold outline-none"
              />
              <textarea
                autoFocus
                rows={3}
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                placeholder="Nội dung ghi chú..."
                className="text-fg placeholder:text-fg-subtle w-full resize-none bg-transparent text-sm outline-none"
              />

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-1.5">
                  {/* Color dots */}
                  {NOTE_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setNewColor(color)}
                      aria-label={`Màu ${color}`}
                      className={`size-4.5 rounded-full border border-black/10 transition-transform ${COLOR_DOT_CLASSES[color]} ${
                        newColor === color ? 'ring-primary scale-125 ring-2 ring-offset-1' : ''
                      }`}
                    />
                  ))}
                  {/* Pin toggle */}
                  <button
                    type="button"
                    onClick={() => setNewPinned((p) => !p)}
                    aria-label="Ghim ghi chú"
                    className={`ml-1 flex size-7 items-center justify-center rounded-full transition-colors ${
                      newPinned ? 'bg-primary/10 text-primary' : 'text-fg-subtle hover:bg-surface-3'
                    }`}
                  >
                    <Pin className="size-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsComposing(false)}
                    className="text-fg-subtle hover:text-fg px-2.5 py-1 text-xs font-medium"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveNewNote}
                    className="bg-primary hover:bg-primary/90 rounded-full px-3.5 py-1 text-xs font-semibold text-white shadow-xs"
                  >
                    Lưu
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Loading Skeletons */}
        {isLoading && (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-surface-2 h-20 animate-pulse rounded-2xl" />
            ))}
          </div>
        )}

        {/* Empty state */}
        {!isLoading && notes.length === 0 && (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="bg-surface-2 text-fg-subtle flex size-12 items-center justify-center rounded-full">
              <Lightbulb className="size-6 text-[#f9ab00]" />
            </div>
            <p className="text-fg mt-3 text-sm font-medium">Chưa có ghi chú nào</p>
            <p className="text-fg-subtle mt-1 text-xs">
              Ghi chú lưu tại đây sẽ đồng bộ theo tài khoản của bạn
            </p>
          </div>
        )}

        {/* Pinned section */}
        {pinnedNotes.length > 0 && (
          <div className="space-y-2">
            <p className="text-fg-subtle text-[10px] font-bold tracking-wider uppercase">Đã ghim</p>
            {pinnedNotes.map((note) => renderNoteCard(note))}
          </div>
        )}

        {/* Other section */}
        {otherNotes.length > 0 && (
          <div className="space-y-2">
            {pinnedNotes.length > 0 && (
              <p className="text-fg-subtle text-[10px] font-bold tracking-wider uppercase">Khác</p>
            )}
            {otherNotes.map((note) => renderNoteCard(note))}
          </div>
        )}
      </div>
    </div>
  );

  function renderNoteCard(note: (typeof notes)[number]) {
    const isEditing = editingId === note.id;
    const colorClass = NOTE_COLOR_CLASSES[note.color] ?? NOTE_COLOR_CLASSES.default;

    return (
      <div
        key={note.id}
        className={`group relative rounded-2xl border p-3.5 shadow-2xs transition-all hover:shadow-xs ${colorClass}`}
      >
        {isEditing ? (
          <div className="space-y-2">
            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              placeholder="Tiêu đề"
              className="w-full bg-transparent text-sm font-semibold outline-none"
            />
            <textarea
              rows={3}
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              className="w-full resize-none bg-transparent text-sm outline-none"
            />
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="text-fg-subtle hover:text-fg px-2.5 py-1 text-xs font-medium"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => handleSaveEdit(note.id)}
                className="bg-primary rounded-full px-3 py-1 text-xs font-semibold text-white shadow-xs"
              >
                Xong
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div
              role="button"
              tabIndex={0}
              onClick={() => handleStartEdit(note.id, note.title, note.content)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleStartEdit(note.id, note.title, note.content);
                }
              }}
              className="cursor-pointer space-y-1"
            >
              {note.title && <h3 className="text-fg text-sm font-semibold">{note.title}</h3>}
              <p className="text-fg/90 text-sm whitespace-pre-wrap">{note.content}</p>
            </div>

            {/* Action Bar */}
            <div className="mt-3 flex items-center justify-between border-t border-black/5 pt-2 opacity-80 transition-opacity group-hover:opacity-100 dark:border-white/5">
              {/* Color dots dropdown or palette trigger */}
              <div className="flex items-center gap-1">
                {paletteNoteId === note.id ? (
                  <div className="animate-in fade-in flex items-center gap-1">
                    {NOTE_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          void updateNote({ id: note.id, input: { color: c } });
                          setPaletteNoteId(null);
                        }}
                        className={`size-4 rounded-full border border-black/10 ${COLOR_DOT_CLASSES[c]}`}
                      />
                    ))}
                  </div>
                ) : (
                  <SimpleTooltip side="bottom" content="Đổi màu">
                    <button
                      type="button"
                      onClick={() => setPaletteNoteId(note.id)}
                      className="text-fg-subtle flex size-6 items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      <Palette className="size-3.5" />
                    </button>
                  </SimpleTooltip>
                )}
              </div>

              <div className="flex items-center gap-1">
                {/* Pin toggle */}
                <SimpleTooltip side="bottom" content={note.isPinned ? 'Bỏ ghim' : 'Ghim'}>
                  <button
                    type="button"
                    onClick={() => updateNote({ id: note.id, input: { isPinned: !note.isPinned } })}
                    className={`flex size-6 items-center justify-center rounded-full transition-colors ${
                      note.isPinned
                        ? 'text-primary'
                        : 'text-fg-subtle hover:bg-black/5 dark:hover:bg-white/5'
                    }`}
                  >
                    {note.isPinned ? (
                      <Pin className="size-3.5 fill-current" />
                    ) : (
                      <PinOff className="size-3.5" />
                    )}
                  </button>
                </SimpleTooltip>

                {/* Delete */}
                <SimpleTooltip side="bottom" content="Xóa">
                  <button
                    type="button"
                    onClick={() => deleteNote(note.id)}
                    className="text-fg-subtle hover:text-danger flex size-6 items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </SimpleTooltip>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
}
