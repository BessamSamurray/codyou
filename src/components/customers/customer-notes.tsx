import { useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "@/hooks/use-language";
import { useAuth } from "@/lib/auth-context";
import { LocalDate } from "@/components/local-date";
import {
  useAddCustomerNote,
  useCustomerNotes,
  useDeleteCustomerNote,
  useUpdateCustomerNote,
  useUserRole,
  type CustomerNote,
} from "@/hooks/use-data";

export function CustomerNotes({ phone }: { phone: string }) {
  const { t } = useLanguage();
  const { user, storeId } = useAuth();
  const { data: role } = useUserRole();
  const canWrite = role === "owner" || role === "manager" || role === "agent";
  const canManage = role === "owner" || role === "manager";
  const { data: notes = [], isLoading, isError } = useCustomerNotes(phone || null);
  const addNote = useAddCustomerNote();
  const updateNote = useUpdateCustomerNote();
  const deleteNote = useDeleteCustomerNote();
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");

  const submit = async () => {
    const body = draft.trim();
    if (!body || !storeId) return;
    try {
      await addNote.mutateAsync({ phone, body });
      setDraft("");
      toast.success(t.customers.noteAdded);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.common.error);
    }
  };

  const startEdit = (note: CustomerNote) => {
    setEditingId(note.id);
    setEditDraft(note.body);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditDraft("");
  };

  const saveEdit = async (id: string) => {
    const body = editDraft.trim();
    if (!body) return;
    try {
      await updateNote.mutateAsync({ id, body });
      cancelEdit();
      toast.success(t.customers.noteUpdated);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.common.error);
    }
  };

  const remove = async (id: string) => {
    try {
      await deleteNote.mutateAsync(id);
      if (editingId === id) cancelEdit();
      toast.success(t.customers.noteDeleted);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t.common.error);
    }
  };

  return (
    <section className="mt-4" aria-labelledby="customer-notes-title">
      <h3 id="customer-notes-title" className="font-headline text-title-md text-on-surface">
        {t.customers.notes}
      </h3>
      {!phone ? (
        <p className="mt-2 font-body text-body-md text-on-surface-variant">
          {t.customers.notesNoPhone}
        </p>
      ) : (
        <>
          {canWrite && (
            <div className="mt-2 flex flex-col gap-2">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={t.customers.notePlaceholder}
                aria-label={t.customers.notePlaceholder}
                rows={2}
                className="w-full resize-y rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void submit()}
                disabled={addNote.isPending || !draft.trim()}
                className="self-start rounded-md bg-primary px-3 py-1.5 font-headline text-label-md text-on-primary transition-colors hover:bg-success disabled:opacity-60"
              >
                {t.customers.addNote}
              </button>
            </div>
          )}
          <ul className="mt-2 flex flex-col gap-gutter-sm">
            {isLoading ? (
              <li className="font-body text-body-md text-on-surface-variant">{t.common.loading}</li>
            ) : isError ? (
              <li className="font-body text-body-md text-error">{t.common.error}</li>
            ) : notes.length === 0 ? (
              <li className="font-body text-body-md text-on-surface-variant">
                {t.customers.notesEmpty}
              </li>
            ) : (
              notes.map((note) => {
                const canEdit = canManage || note.author_id === user?.id;
                return (
                  <li
                    key={note.id}
                    data-clarity-mask="true"
                    className="rounded-md border border-outline-variant bg-surface p-3"
                  >
                    {editingId === note.id ? (
                      <div className="flex flex-col gap-2">
                        <textarea
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          aria-label={t.customers.notePlaceholder}
                          rows={2}
                          className="w-full resize-y rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:outline-none"
                        />
                        <div className="flex gap-gutter-sm">
                          <button
                            type="button"
                            onClick={() => void saveEdit(note.id)}
                            disabled={updateNote.isPending || !editDraft.trim()}
                            className="rounded-md bg-primary px-3 py-1.5 font-headline text-label-md text-on-primary disabled:opacity-60"
                          >
                            {t.common.save}
                          </button>
                          <button
                            type="button"
                            onClick={cancelEdit}
                            disabled={updateNote.isPending}
                            className="rounded-md bg-surface-container-low px-3 py-1.5 font-headline text-label-md text-on-surface disabled:opacity-60"
                          >
                            {t.common.cancel}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="whitespace-pre-wrap font-body text-body-md text-on-surface">
                          {note.body}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-on-surface-variant">
                          <span className="font-body text-label-sm">
                            {note.author_id === user?.id
                              ? t.customers.noteByYou
                              : t.customers.noteTeamMember}{" "}
                            · <LocalDate value={note.created_at} />
                          </span>
                          {canEdit && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => startEdit(note)}
                                className="rounded-md px-2 py-1 font-headline text-label-sm text-primary transition-colors hover:bg-surface-container-low"
                              >
                                {t.common.edit}
                              </button>
                              <button
                                type="button"
                                onClick={() => void remove(note.id)}
                                disabled={deleteNote.isPending}
                                className="rounded-md px-2 py-1 font-headline text-label-sm text-error transition-colors hover:bg-error-container disabled:opacity-60"
                              >
                                {t.common.delete}
                              </button>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </li>
                );
              })
            )}
          </ul>
        </>
      )}
    </section>
  );
}
