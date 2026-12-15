import { useEffect, useRef, useState } from "react";
import { Pencil, X } from "lucide-react";
import type { Account } from "./libraryTypes";

export type StreamDetails = NonNullable<Account["stream"]>;

export default function StreamEditor({
  account,
  categories,
  save,
}: {
  account: Account;
  categories: string[];
  save: (details: StreamDetails) => void;
}) {
  const [editing, setEditing] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (editing) dialog.current?.showModal();
  }, [editing]);
  return (
    <>
      <button
        className="edit-stream"
        onClick={() => setEditing(true)}
        aria-label="Изменить название и категорию трансляции"
        title="Изменить название и категорию трансляции"
      >
        <Pencil size={15} />
        Изменить
      </button>
      {editing && (
        <dialog
          ref={dialog}
          className="catalog-dialog stream-dialog"
          aria-labelledby="stream-info-title"
          onClose={() => setEditing(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fields = new FormData(e.currentTarget);
              const title = String(fields.get("title")).trim();
              const category = String(fields.get("category")).trim();
              if (!title || !category) return;
              save({ title, category });
              dialog.current?.close();
            }}
          >
            <header>
              <h2 id="stream-info-title">Информация об эфире</h2>
              <button type="button" aria-label="Закрыть" onClick={() => dialog.current?.close()}>
                <X size={16} />
              </button>
            </header>
            <label>
              Название трансляции
              <input
                autoFocus
                name="title"
                required
                pattern=".*\S.*"
                maxLength={100}
                defaultValue={account.stream?.title || ""}
                placeholder={"Эфир канала " + account.name}
              />
            </label>
            <label>
              Категория
              <input
                name="category"
                list="stream-categories"
                required
                pattern=".*\S.*"
                maxLength={50}
                defaultValue={account.stream?.category || ""}
                placeholder="Выберите или введите категорию"
              />
              <datalist id="stream-categories">
                {categories.map((category) => (
                  <option key={category} value={category} />
                ))}
              </datalist>
            </label>
            <small>Название и категорию увидят зрители на странице эфира и в рекомендациях.</small>
            <footer>
              <button type="button" onClick={() => dialog.current?.close()}>
                Отмена
              </button>
              <button type="submit">Сохранить</button>
            </footer>
          </form>
        </dialog>
      )}
    </>
  );
}
