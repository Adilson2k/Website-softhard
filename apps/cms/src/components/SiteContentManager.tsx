import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ImagePlus, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { apiRequest } from "../lib/api";
import { uploadOptimizedContentImage } from "../lib/content-images";

type Resource = "services" | "clients" | "team" | "portfolio" | "talent-areas" | "settings";
type ContentItem = Record<string, unknown> & { id: string; status?: "draft" | "published"; sortOrder?: number };
type Field = { name: string; label: string; multiline?: boolean; required?: boolean; options?: string[] };

const resourceInfo: Record<Exclude<Resource, "settings">, { label: string; fields: Field[] }> = {
  services: {
    label: "Serviços",
    fields: [
      { name: "title", label: "Nome", required: true },
      { name: "slug", label: "Endereço (slug)" },
      { name: "category", label: "Categoria", required: true },
      { name: "description", label: "Descrição curta", multiline: true, required: true },
      { name: "detail", label: "Descrição detalhada", multiline: true, required: true },
      { name: "image", label: "Imagem", required: true },
      { name: "supportItems", label: "Áreas de apoio (uma por linha)", multiline: true },
    ],
  },
  clients: {
    label: "Clientes e parceiros",
    fields: [
      { name: "name", label: "Nome", required: true },
      { name: "slug", label: "Identificador" },
      { name: "image", label: "Imagem / logótipo" },
    ],
  },
  team: {
    label: "Equipa",
    fields: [
      { name: "name", label: "Nome", required: true },
      { name: "slug", label: "Endereço (slug)" },
      { name: "role", label: "Cargo", required: true },
      { name: "image", label: "Fotografia" },
      { name: "instagram", label: "Instagram" },
      { name: "bio", label: "Biografia", multiline: true },
    ],
  },
  portfolio: {
    label: "Portfólio",
    fields: [
      { name: "title", label: "Título", required: true },
      { name: "slug", label: "Endereço (slug)" },
      { name: "format", label: "Formato", required: true, options: ["projects-campaigns", "event-coverage", "audiovisual-production", "digital-communication"] },
      { name: "category", label: "Categoria", required: true },
      { name: "image", label: "Imagem de capa", required: true },
      { name: "alt", label: "Texto alternativo", required: true },
      { name: "summary", label: "Resumo", multiline: true, required: true },
      { name: "story", label: "História do projecto", multiline: true, required: true },
      { name: "focusItems", label: "Pontos em foco (um por linha)", multiline: true },
      { name: "videoUrl", label: "URL do vídeo" },
      { name: "client", label: "Cliente" },
      { name: "objective", label: "Objectivo", multiline: true },
      { name: "concept", label: "Conceito criativo", multiline: true },
      { name: "execution", label: "Execução", multiline: true },
      { name: "results", label: "Resultados", multiline: true },
      { name: "eventDate", label: "Data do evento" },
      { name: "location", label: "Localização" },
    ],
  },
  "talent-areas": {
    label: "Áreas de talento",
    fields: [
      { name: "title", label: "Área", required: true },
      { name: "slug", label: "Identificador" },
      { name: "text", label: "Descrição", multiline: true, required: true },
    ],
  },
};

const settingsFields: Field[] = [
  { name: "email", label: "Email de contacto", required: true },
  { name: "phone", label: "Telefone", required: true },
  { name: "address", label: "Endereço", multiline: true },
  { name: "city", label: "Cidade" },
  { name: "footerDescription", label: "Descrição do rodapé", multiline: true },
  { name: "instagram", label: "Instagram" },
];

function initialValues(fields: Field[], item?: ContentItem | null): Record<string, string> {
  return Object.fromEntries(fields.map(({ name }) => {
    const value = item?.[name];
    return [name, Array.isArray(value) ? value.join("\n") : typeof value === "string" ? value : ""];
  }));
}

function itemLabel(item: ContentItem, resource: Exclude<Resource, "settings">): string {
  const key = resource === "clients" ? "name" : "title";
  return String(item[key] ?? item.name ?? item.slug ?? "Conteúdo sem título");
}

export default function SiteContentManager({ isAdmin }: { isAdmin: boolean }) {
  const [resource, setResource] = useState<Resource>("services");
  const [items, setItems] = useState<ContentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ContentItem | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"draft" | "published">("draft");
  const [sortOrder, setSortOrder] = useState("0");
  const [deleteCandidate, setDeleteCandidate] = useState<ContentItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const activeFields = resource === "settings" ? settingsFields : resourceInfo[resource].fields;
  const activeLabel = resource === "settings" ? "Informações da empresa" : resourceInfo[resource].label;
  const tabs = useMemo(() => [
    ...Object.entries(resourceInfo).map(([id, info]) => ({ id: id as Exclude<Resource, "settings">, label: info.label })),
    ...(isAdmin ? [{ id: "settings" as const, label: "Contactos e rodapé" }] : []),
  ], [isAdmin]);

  const loadContent = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (resource === "settings") {
        const result = await apiRequest<{ settings: Record<string, string> | null }>("/admin/content/settings");
        setFormValues(initialValues(settingsFields, result.settings ? { id: "settings", ...result.settings } : null));
      } else {
        const result = await apiRequest<{ items: ContentItem[] }>(`/admin/content/${resource}?status=all`);
        setItems(result.items);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível carregar os conteúdos.");
    } finally {
      setLoading(false);
    }
  }, [resource]);

  useEffect(() => { void loadContent(); }, [loadContent]);
  useEffect(() => {
    if (!success) return;
    const timeout = window.setTimeout(() => setSuccess(""), 5000);
    return () => window.clearTimeout(timeout);
  }, [success]);

  const openNew = () => {
    setEditingItem(null);
    setFormValues(initialValues(activeFields));
    setStatus("draft");
    setSortOrder(String(items.length * 10));
    setError("");
    setModalOpen(true);
  };

  const openEdit = (item: ContentItem) => {
    setEditingItem(item);
    setFormValues(initialValues(activeFields, item));
    setStatus(item.status ?? "draft");
    setSortOrder(String(item.sortOrder ?? 0));
    setError("");
    setModalOpen(true);
  };

  const updateField = (name: string, value: string) => {
    setFormValues((current) => ({ ...current, [name]: value }));
  };

  const saveContent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (resource === "settings") {
        const result = await apiRequest<{ settings: Record<string, string> }>("/admin/content/settings", {
          method: "PUT",
          body: JSON.stringify(formValues),
        });
        setFormValues(initialValues(settingsFields, { id: "settings", ...result.settings }));
        setSuccess("As informações da empresa foram actualizadas.");
      } else {
        const payload: Record<string, unknown> = {
          ...formValues,
          status,
          sortOrder: Number(sortOrder),
        };
        for (const field of ["supportItems", "focusItems"]) {
          if (typeof payload[field] === "string") {
            payload[field] = String(payload[field]).split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
          }
        }
        const path = `/admin/content/${resource}${editingItem ? `/${encodeURIComponent(editingItem.id)}` : ""}`;
        const result = await apiRequest<{ item: ContentItem }>(path, {
          method: editingItem ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        });
        setItems((current) => editingItem
          ? current.map((item) => item.id === result.item.id ? result.item : item)
          : [...current, result.item].sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0)));
        setSuccess(editingItem ? "Conteúdo actualizado." : "Conteúdo criado.");
      }
      setModalOpen(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível guardar o conteúdo.");
    } finally {
      setSaving(false);
    }
  };

  const deleteContent = async () => {
    if (!deleteCandidate || resource === "settings") return;
    setDeleting(true);
    setError("");
    try {
      await apiRequest<void>(`/admin/content/${resource}/${encodeURIComponent(deleteCandidate.id)}`, { method: "DELETE" });
      setItems((current) => current.filter((item) => item.id !== deleteCandidate.id));
      setSuccess(`${itemLabel(deleteCandidate, resource)} eliminado.`);
      setDeleteCandidate(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível eliminar o conteúdo.");
    } finally {
      setDeleting(false);
    }
  };

  const handleImageUpload = async (file?: File) => {
    if (!file) return;
    setUploadingImage(true);
    setError("");
    try {
      updateField("image", await uploadOptimizedContentImage(file));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível carregar a imagem.");
    } finally {
      setUploadingImage(false);
    }
  };

  const changeResource = (next: Resource) => {
    setResource(next);
    setModalOpen(false);
    setDeleteCandidate(null);
    setError("");
    setSuccess("");
  };

  return (
    <section className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--cms-red)]">Website</p>
          <h1 className="mt-1 text-2xl font-semibold text-zinc-900">Gestão de conteúdos</h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-500">Actualize serviços, equipa, portfólio, clientes, áreas de talento e informações de contacto sem alterar o código do website.</p>
        </div>
        {resource !== "settings" && (
          <button type="button" onClick={openNew} className="cms-primary inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold">
            <Plus size={17} /> Criar {activeLabel.toLowerCase()}
          </button>
        )}
      </header>

      <nav aria-label="Módulos de conteúdo" className="flex gap-2 overflow-x-auto border-b border-zinc-200 pb-2">
        {tabs.map((tab) => (
          <button key={tab.id} type="button" onClick={() => changeResource(tab.id)} aria-pressed={resource === tab.id} className={`shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition ${resource === tab.id ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100"}`}>
            {tab.label}
          </button>
        ))}
      </nav>

      {error && !modalOpen && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {success && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</p>}

      {resource === "settings" ? (
        loading ? (
          <p className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">A carregar informações...</p>
        ) : <form onSubmit={saveContent} className="max-w-3xl space-y-5 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-7">
          <div>
            <h2 className="text-lg font-semibold text-zinc-900">{activeLabel}</h2>
            <p className="mt-1 text-sm text-zinc-500">Estes dados serão apresentados nos contactos e no rodapé público.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {settingsFields.map((field) => (
              <label key={field.name} className={`grid gap-1.5 text-sm font-medium text-zinc-700 ${field.multiline ? "sm:col-span-2" : ""}`}>
                {field.label}
                {field.multiline ? (
                  <textarea required={field.required} maxLength={field.name === "footerDescription" ? 500 : 300} value={formValues[field.name] ?? ""} onChange={(event) => updateField(field.name, event.target.value)} rows={3} className="rounded-lg border border-zinc-200 px-3 py-2.5 font-normal outline-none transition focus:border-zinc-400 focus:ring-2 focus:ring-zinc-100" />
                ) : (
                  <input required={field.required} type={field.name === "email" ? "email" : "text"} maxLength={field.name === "email" ? 254 : field.name === "phone" ? 40 : 100} value={formValues[field.name] ?? ""} onChange={(event) => updateField(field.name, event.target.value)} className="rounded-lg border border-zinc-200 px-3 py-2.5 font-normal outline-none transition focus:border-zinc-400 focus:ring-2 focus:ring-zinc-100" />
                )}
              </label>
            ))}
          </div>
          <button type="submit" disabled={saving} className="cms-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60">
            <Save size={16} /> {saving ? "A guardar..." : "Guardar informações"}
          </button>
        </form>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
          {loading ? (
            <p className="p-8 text-center text-sm text-zinc-500">A carregar {activeLabel.toLowerCase()}...</p>
          ) : items.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <h2 className="font-semibold text-zinc-900">Ainda não há conteúdos nesta área</h2>
              <p className="mt-1 text-sm text-zinc-500">Crie um registo para começar a gerir esta secção do website.</p>
            </div>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {items.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center gap-4 p-4 sm:px-5">
                  {typeof item.image === "string" && item.image && <img src={item.image} alt="" className="h-14 w-16 rounded-lg border border-zinc-200 object-cover" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-zinc-900">{itemLabel(item, resource)}</p>
                    <p className="mt-0.5 truncate text-xs text-zinc-500">{String(item.slug ?? item.role ?? item.category ?? "")}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${item.status === "published" ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-600"}`}>
                    {item.status === "published" ? "Publicado" : "Rascunho"}
                  </span>
                  {deleteCandidate?.id === item.id ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-zinc-600">Eliminar?</span>
                      <button type="button" disabled={deleting} onClick={() => void deleteContent()} className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{deleting ? "A eliminar..." : "Confirmar"}</button>
                      <button type="button" onClick={() => setDeleteCandidate(null)} className="rounded-lg border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-600">Cancelar</button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => openEdit(item)} aria-label={`Editar ${itemLabel(item, resource)}`} className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"><Pencil size={16} /></button>
                      {isAdmin && <button type="button" onClick={() => setDeleteCandidate(item)} aria-label={`Eliminar ${itemLabel(item, resource)}`} className="rounded-lg p-2 text-zinc-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={16} /></button>}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {modalOpen && resource !== "settings" && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-zinc-950/40 p-3 sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="content-form-title" className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <header className="flex items-center justify-between border-b border-zinc-100 px-5 py-4 sm:px-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-[var(--cms-red)]">{activeLabel}</p>
                <h2 id="content-form-title" className="mt-1 text-lg font-semibold text-zinc-900">{editingItem ? "Editar conteúdo" : "Criar conteúdo"}</h2>
              </div>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Fechar formulário" className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100"><X size={19} /></button>
            </header>
            <form onSubmit={saveContent} className="flex min-h-0 flex-1 flex-col">
              <div className="grid flex-1 gap-4 overflow-y-auto p-5 sm:grid-cols-2 sm:p-6">
                {activeFields.map((field) => (
                  <label key={field.name} className={`grid content-start gap-1.5 text-sm font-medium text-zinc-700 ${field.multiline ? "sm:col-span-2" : ""}`}>
                    {field.label}
                    {field.options ? (
                      <select required={field.required} value={formValues[field.name] ?? ""} onChange={(event) => updateField(field.name, event.target.value)} className="rounded-lg border border-zinc-200 bg-white px-3 py-2.5 font-normal outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-100">
                        <option value="">Seleccionar</option>
                        {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
                      </select>
                    ) : field.multiline ? (
                      <textarea required={field.required} value={formValues[field.name] ?? ""} onChange={(event) => updateField(field.name, event.target.value)} rows={field.name === "story" ? 6 : 3} className="rounded-lg border border-zinc-200 px-3 py-2.5 font-normal outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-100" />
                    ) : (
                      <input required={field.required} value={formValues[field.name] ?? ""} onChange={(event) => updateField(field.name, event.target.value)} className="rounded-lg border border-zinc-200 px-3 py-2.5 font-normal outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-100" />
                    )}
                    {field.name === "image" && (
                      <span className="flex items-center gap-2 pt-1">
                        <span className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-50">
                          <ImagePlus size={15} /> {uploadingImage ? "A carregar..." : "Carregar imagem"}
                          <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={uploadingImage} onChange={(event) => { void handleImageUpload(event.target.files?.[0]); event.currentTarget.value = ""; }} className="sr-only" />
                        </span>
                        <span className="text-xs font-normal text-zinc-400">Máximo 10 MB; imagens convertidas para WebP (GIF mantém animação)</span>
                      </span>
                    )}
                  </label>
                ))}
                <label className="grid gap-1.5 text-sm font-medium text-zinc-700">
                  Estado
                  <select value={status} onChange={(event) => setStatus(event.target.value as "draft" | "published")} className="rounded-lg border border-zinc-200 bg-white px-3 py-2.5 font-normal outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-100">
                    <option value="draft">Rascunho</option>
                    <option value="published">Publicado</option>
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-zinc-700">
                  Ordem de apresentação
                  <input type="number" min="0" max="10000" step="1" value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} className="rounded-lg border border-zinc-200 px-3 py-2.5 font-normal outline-none focus:border-zinc-400 focus:ring-2 focus:ring-zinc-100" />
                </label>
              </div>
              {error && <p role="alert" className="mx-5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 sm:mx-6">{error}</p>}
              <footer className="flex justify-end gap-2 border-t border-zinc-100 px-5 py-4 sm:px-6">
                <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-zinc-200 px-4 py-2.5 text-sm font-semibold text-zinc-600 hover:bg-zinc-50">Cancelar</button>
                <button type="submit" disabled={saving || uploadingImage} className="cms-primary inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60">
                  <Save size={16} /> {saving ? "A guardar..." : "Guardar"}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
