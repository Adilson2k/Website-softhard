import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Pencil, Plus, ShieldCheck, Trash2, UserPlus, Users, X } from "lucide-react";
import { apiRequest } from "../lib/api";

type ManagedUser = {
  uid: string;
  email: string | null;
  displayName: string;
  photoURL: string | null;
  disabled: boolean;
  role: "admin" | "editor" | null;
  createdAt: string;
};

type CreateUserField = "displayName" | "email" | "password" | "role";
type CreateUserFieldErrors = Partial<Record<CreateUserField, string>>;

export default function AdminSettings() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<ManagedUser | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [userToDelete, setUserToDelete] = useState<ManagedUser | null>(null);
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);
  const [createError, setCreateError] = useState("");
  const [createFieldErrors, setCreateFieldErrors] = useState<CreateUserFieldErrors>({});
  const [createTouchedFields, setCreateTouchedFields] = useState<Partial<Record<CreateUserField, boolean>>>({});
  const [editError, setEditError] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const result = await apiRequest<{ items: ManagedUser[] }>("/admin/users");
      setUsers(result.items);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível carregar os utilizadores.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadUsers(); }, [loadUsers]);

  useEffect(() => {
    if (!success) return;
    const timeout = window.setTimeout(() => setSuccess(""), 5000);
    return () => window.clearTimeout(timeout);
  }, [success]);

  const validateCreateField = (field: CreateUserField, value: string) => {
    if (field === "displayName") {
      const displayName = value.trim();
      return displayName.length < 2 || displayName.length > 100
        ? "Introduza um nome entre 2 e 100 caracteres."
        : undefined;
    }
    if (field === "email") {
      const email = value.trim().toLowerCase();
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return "Introduza um endereço de email válido (máximo de 254 caracteres).";
      }
      if (users.some((user) => user.email?.toLowerCase() === email)) {
        return "Já existe uma conta com este email.";
      }
      return undefined;
    }
    if (field === "password") {
      return value.length < 8 || value.length > 128
        ? "A palavra-passe deve ter entre 8 e 128 caracteres."
        : undefined;
    }
    return value !== "admin" && value !== "editor"
      ? "Seleccione uma permissão válida."
      : undefined;
  };

  const updateCreateField = (field: CreateUserField, value: string) => {
    setCreateTouchedFields((current) => ({ ...current, [field]: true }));
    setCreateFieldErrors((current) => ({ ...current, [field]: validateCreateField(field, value) }));
    setCreateError("");
  };

  const createFieldClassName = (field: CreateUserField) => {
    if (!createTouchedFields[field]) return "border-zinc-200 focus:border-zinc-400";
    return createFieldErrors[field]
      ? "border-red-500 focus:border-red-500"
      : "border-green-500 focus:border-green-500";
  };

  const createUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const displayName = String(data.get("displayName") ?? "").trim();
    const email = String(data.get("email") ?? "").trim().toLowerCase();
    const password = String(data.get("password") ?? "");
    const role = String(data.get("role") ?? "");
    const fieldErrors: CreateUserFieldErrors = {
      displayName: validateCreateField("displayName", displayName),
      email: validateCreateField("email", email),
      password: validateCreateField("password", password),
      role: validateCreateField("role", role),
    };
    setCreateTouchedFields({ displayName: true, email: true, password: true, role: true });

    setCreateFieldErrors(fieldErrors);
    if (fieldErrors.displayName || fieldErrors.email || fieldErrors.password || fieldErrors.role) return;

    setSaving(true);
    setCreateError("");
    setSuccess("");
    try {
      const result = await apiRequest<{ user: ManagedUser }>("/admin/users", {
        method: "POST",
        body: JSON.stringify({
          displayName,
          email,
          password,
          role,
        }),
      });
      setSuccess(`A conta de ${result.user.displayName} foi criada.`);
      setUsers((currentUsers) => [result.user, ...currentUsers.filter((user) => user.uid !== result.user.uid)]);
      setCreateFieldErrors({});
      setCreateTouchedFields({});
      form.reset();
      setIsCreateModalOpen(false);
    } catch (cause) {
      setCreateError(cause instanceof Error ? cause.message : "Não foi possível criar a conta.");
    } finally {
      setSaving(false);
    }
  };

  const updateUser = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingUser) return;
    const data = new FormData(event.currentTarget);
    setSavingEdit(true);
    setEditError("");
    setSuccess("");
    try {
      const result = await apiRequest<{ user: ManagedUser }>(`/admin/users/${encodeURIComponent(editingUser.uid)}`, {
        method: "PATCH",
        body: JSON.stringify({
          displayName: data.get("displayName"),
          email: data.get("email"),
          role: data.get("role"),
          disabled: data.get("disabled") === "disabled",
        }),
      });
      setSuccess(`A conta de ${result.user.displayName} foi actualizada.`);
      setUsers((currentUsers) => currentUsers.map((user) => user.uid === result.user.uid ? result.user : user));
      setEditingUser(null);
    } catch (cause) {
      setEditError(cause instanceof Error ? cause.message : "Não foi possível actualizar a conta.");
    } finally {
      setSavingEdit(false);
    }
  };

  const deleteUser = async () => {
    if (!userToDelete) return;
    const managedUser = userToDelete;
    const label = managedUser.displayName || managedUser.email || "este utilizador";
    setDeletingUserId(managedUser.uid);
    setError("");
    setSuccess("");
    try {
      await apiRequest<void>(`/admin/users/${encodeURIComponent(managedUser.uid)}`, { method: "DELETE" });
      setSuccess(`A conta de ${label} foi eliminada.`);
      setUsers((currentUsers) => currentUsers.filter((user) => user.uid !== managedUser.uid));
      setUserToDelete(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível eliminar a conta.");
    } finally {
      setDeletingUserId(null);
    }
  };

  return (
    <section className="mx-auto w-full max-w-5xl space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">Administração</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">Configurações</h1>
          <p className="mt-1 text-sm text-zinc-500">Gerencie o acesso da equipa ao CMS.</p>
        </div>
        <button type="button" onClick={() => { setCreateError(""); setCreateFieldErrors({}); setCreateTouchedFields({}); setIsCreateModalOpen(true); }} className="cms-primary inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold">
          <Plus size={17} /> Criar conta
        </button>
      </header>

      {success && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700">{success}</p>}
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}

      <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4 sm:px-6">
            <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-100 text-zinc-600"><Users size={19} /></span><div><h2 className="font-semibold text-zinc-900">Utilizadores</h2><p className="mt-0.5 text-xs text-zinc-500">Contas registadas no Firebase</p></div></div>
            <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-600">{users.length}</span>
          </div>
          <div className="divide-y divide-zinc-100">
            {loading ? <p className="p-6 text-sm text-zinc-500">A carregar utilizadores…</p> : users.length ? users.map((managedUser) => (
              <article key={managedUser.uid} className="flex items-center gap-2 px-5 py-4 sm:gap-3 sm:px-6">
                {managedUser.photoURL ? <img src={managedUser.photoURL} alt="" className="h-10 w-10 rounded-full border border-zinc-200 object-cover" /> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-sm font-semibold text-[var(--cms-red)]">{(managedUser.displayName || managedUser.email || "?").slice(0, 1).toUpperCase()}</span>}
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-zinc-800">{managedUser.displayName || "Sem nome"}</p><p className="truncate text-xs text-zinc-500">{managedUser.email}</p></div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-600"><ShieldCheck size={12} />{managedUser.role === "admin" ? "Admin" : managedUser.role === "editor" ? "Editor" : "Sem acesso"}</span>
                  {managedUser.disabled && <span className="rounded-full bg-red-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-red-700">Desactivado</span>}
                </div>
                <button type="button" onClick={() => { setEditError(""); setError(""); setSuccess(""); setEditingUser(managedUser); }} aria-label={`Editar ${managedUser.displayName || managedUser.email}`} className="rounded-lg p-2 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cms-red)]"><Pencil size={16} /></button>
                <button type="button" onClick={() => { setError(""); setSuccess(""); setUserToDelete(managedUser); }} disabled={deletingUserId !== null} aria-label={`Eliminar ${managedUser.displayName || managedUser.email}`} title="Eliminar utilizador" className="rounded-lg p-2 text-red-600 transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 disabled:cursor-not-allowed disabled:opacity-50"><Trash2 size={16} /></button>
              </article>
            )) : <p className="p-6 text-sm text-zinc-500">Nenhum utilizador encontrado.</p>}
          </div>
      </section>

      {isCreateModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-zinc-950/40 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setIsCreateModalOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="create-user-title" className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-[var(--cms-red)]"><UserPlus size={19} /></span>
                <div><h2 id="create-user-title" className="font-semibold text-zinc-900">Criar utilizador</h2><p className="mt-1 text-xs leading-5 text-zinc-500">A conta será criada no Firebase Authentication e poderá iniciar sessão com estas credenciais.</p></div>
              </div>
              <button type="button" onClick={() => setIsCreateModalOpen(false)} disabled={saving} aria-label="Fechar" className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 disabled:opacity-50"><X size={18} /></button>
            </div>
            <form onSubmit={createUser} noValidate className="space-y-4">
              {createError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">{createError}</p>}
              <label className="block text-sm font-medium text-zinc-700">Nome completo<input name="displayName" required minLength={2} maxLength={100} autoComplete="name" aria-invalid={Boolean(createFieldErrors.displayName)} aria-describedby={createFieldErrors.displayName ? "create-user-name-error" : undefined} onChange={(event) => updateCreateField("displayName", event.currentTarget.value)} onBlur={(event) => updateCreateField("displayName", event.currentTarget.value)} className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2.5 text-sm outline-none transition ${createFieldClassName("displayName")} focus:ring-2 focus:ring-zinc-100`} />{createFieldErrors.displayName && <span id="create-user-name-error" className="mt-1 block text-xs font-normal text-red-600">{createFieldErrors.displayName}</span>}</label>
              <label className="block text-sm font-medium text-zinc-700">Email<input name="email" type="email" required maxLength={254} autoComplete="email" aria-invalid={Boolean(createFieldErrors.email)} aria-describedby={createFieldErrors.email ? "create-user-email-error" : undefined} onChange={(event) => updateCreateField("email", event.currentTarget.value)} onBlur={(event) => updateCreateField("email", event.currentTarget.value)} className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2.5 text-sm outline-none transition ${createFieldClassName("email")} focus:ring-2 focus:ring-zinc-100`} />{createFieldErrors.email && <span id="create-user-email-error" className="mt-1 block text-xs font-normal text-red-600">{createFieldErrors.email}</span>}</label>
              <label className="block text-sm font-medium text-zinc-700">Palavra-passe inicial<input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" aria-invalid={Boolean(createFieldErrors.password)} aria-describedby={createFieldErrors.password ? "create-user-password-error" : "create-user-password-hint"} onChange={(event) => updateCreateField("password", event.currentTarget.value)} onBlur={(event) => updateCreateField("password", event.currentTarget.value)} className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2.5 text-sm outline-none transition ${createFieldClassName("password")} focus:ring-2 focus:ring-zinc-100`} />{createFieldErrors.password ? <span id="create-user-password-error" className="mt-1 block text-xs font-normal text-red-600">{createFieldErrors.password}</span> : <span id="create-user-password-hint" className="mt-1 block text-xs font-normal text-zinc-400">Mínimo de 8 caracteres. Partilhe-a directamente com a pessoa.</span>}</label>
              <label className="block text-sm font-medium text-zinc-700">Permissão<select name="role" defaultValue="editor" aria-invalid={Boolean(createFieldErrors.role)} aria-describedby={createFieldErrors.role ? "create-user-role-error" : undefined} onChange={(event) => updateCreateField("role", event.currentTarget.value)} onBlur={(event) => updateCreateField("role", event.currentTarget.value)} className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2.5 text-sm outline-none transition ${createFieldClassName("role")} focus:ring-2 focus:ring-zinc-100`}><option value="editor">Editor — gerir artigos</option><option value="admin">Administrador — acesso total</option></select>{createFieldErrors.role && <span id="create-user-role-error" className="mt-1 block text-xs font-normal text-red-600">{createFieldErrors.role}</span>}</label>
              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <button type="button" onClick={() => setIsCreateModalOpen(false)} disabled={saving} className="rounded-lg border border-zinc-200 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50">Cancelar</button>
                <button disabled={saving} className="cms-primary inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"><UserPlus size={16} />{saving ? "A criar conta…" : "Criar conta"}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {editingUser && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-zinc-950/40 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !savingEdit) setEditingUser(null); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="edit-user-title" className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div><h2 id="edit-user-title" className="text-lg font-semibold text-zinc-900">Editar utilizador</h2><p className="mt-1 text-sm text-zinc-500">Actualize os dados e as permissões desta conta.</p></div>
              <button type="button" onClick={() => setEditingUser(null)} disabled={savingEdit} aria-label="Fechar" className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 disabled:opacity-50"><X size={18} /></button>
            </div>
            <form onSubmit={updateUser} className="space-y-4">
              {editError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">{editError}</p>}
              <label className="block text-sm font-medium text-zinc-700">Nome completo<input name="displayName" defaultValue={editingUser.displayName} required minLength={2} maxLength={100} autoComplete="name" className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-zinc-400 focus:ring-2 focus:ring-zinc-100" /></label>
              <label className="block text-sm font-medium text-zinc-700">Email<input name="email" type="email" defaultValue={editingUser.email ?? ""} required maxLength={254} autoComplete="email" className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-zinc-400 focus:ring-2 focus:ring-zinc-100" /></label>
              <label className="block text-sm font-medium text-zinc-700">Permissão<select name="role" defaultValue={editingUser.role ?? "none"} className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-zinc-400 focus:ring-2 focus:ring-zinc-100"><option value="none">Sem acesso ao CMS</option><option value="editor">Editor — gerir artigos</option><option value="admin">Administrador — acesso total</option></select></label>
              <label className="block text-sm font-medium text-zinc-700">Estado da conta<select name="disabled" defaultValue={editingUser.disabled ? "disabled" : "enabled"} className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-zinc-400 focus:ring-2 focus:ring-zinc-100"><option value="enabled">Activa</option><option value="disabled">Desactivada — sem possibilidade de iniciar sessão</option></select></label>
              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <button type="button" onClick={() => setEditingUser(null)} disabled={savingEdit} className="rounded-lg border border-zinc-200 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50">Cancelar</button>
                <button type="submit" disabled={savingEdit} className="cms-primary rounded-lg px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60">{savingEdit ? "A guardar…" : "Guardar alterações"}</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {userToDelete && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-zinc-950/40 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && deletingUserId === null) setUserToDelete(null); }}>
          <section role="alertdialog" aria-modal="true" aria-labelledby="delete-user-title" aria-describedby="delete-user-description" className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600"><Trash2 size={19} /></span>
              <div>
                <h2 id="delete-user-title" className="font-semibold text-zinc-900">Eliminar utilizador?</h2>
                <p id="delete-user-description" className="mt-2 text-sm leading-6 text-zinc-600">
                  A conta de <strong className="font-semibold text-zinc-800">{userToDelete.displayName || userToDelete.email}</strong> será eliminada permanentemente do Firebase Authentication. Esta acção não pode ser desfeita.
                </p>
              </div>
            </div>
            {error && <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</p>}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => { setError(""); setUserToDelete(null); }} disabled={deletingUserId !== null} className="rounded-lg border border-zinc-200 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-50">Cancelar</button>
              <button type="button" onClick={() => void deleteUser()} disabled={deletingUserId !== null} className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60">
                <Trash2 size={16} />{deletingUserId ? "A eliminar…" : "Eliminar conta"}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
