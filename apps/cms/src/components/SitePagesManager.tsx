import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { ImagePlus, Plus, Save, Trash2 } from "lucide-react";
import { apiRequest } from "../lib/api";
import { uploadOptimizedContentImage } from "../lib/content-images";
import { defaultSitePages, type SitePagesContent } from "../../../shared/site-defaults";

type PageSection = "homepage" | "about" | "products";
type FieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  image?: boolean;
  required?: boolean;
  onUpload?: (file?: File) => void;
  uploading?: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function updateAtPath<T>(source: T, path: (string | number)[], value: unknown): T {
  const copy = structuredClone(source);
  let current: unknown = copy;
  for (const [index, segment] of path.entries()) {
    const last = index === path.length - 1;
    if (Array.isArray(current) && typeof segment === "number") {
      if (last) current[segment] = value;
      else current = current[segment];
    } else if (isRecord(current) && typeof segment === "string") {
      if (last) current[segment] = value;
      else current = current[segment];
    } else {
      throw new Error("Não foi possível actualizar este campo.");
    }
  }
  return copy;
}

function valueAtPath(source: SitePagesContent, path: (string | number)[]): string {
  let current: unknown = source;
  for (const segment of path) {
    if (Array.isArray(current) && typeof segment === "number") current = current[segment];
    else if (isRecord(current) && typeof segment === "string") current = current[segment];
    else return "";
  }
  if (typeof current === "string") return current;
  return Array.isArray(current) && current.every((item) => typeof item === "string") ? current.join("\n") : "";
}

function PageField({
  label,
  value,
  onChange,
  multiline = false,
  image = false,
  required = true,
  onUpload,
  uploading = false,
}: FieldProps) {
  const className = "w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm font-normal text-zinc-800 outline-none transition focus:border-zinc-400 focus:ring-2 focus:ring-zinc-100";
  return (
    <label className="grid content-start gap-1.5 text-sm font-medium text-zinc-700">
      {label}
      {multiline ? (
        <textarea required={required} value={value} onChange={(event) => onChange(event.target.value)} rows={3} className={className} />
      ) : (
        <input required={required} value={value} onChange={(event) => onChange(event.target.value)} className={className} />
      )}
      {image && (
        <span className="flex items-center gap-2">
          <span className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-50">
            <ImagePlus size={15} /> {uploading ? "A carregar..." : "Carregar e optimizar imagem"}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={uploading} onChange={(event) => { onUpload?.(event.target.files?.[0]); event.currentTarget.value = ""; }} className="sr-only" />
          </span>
          <span className="text-xs font-normal text-zinc-400">JPEG/PNG convertidos para WebP; GIF preserva animação.</span>
        </span>
      )}
    </label>
  );
}

function FieldGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}

export default function SitePagesManager() {
  const [section, setSection] = useState<PageSection>("homepage");
  const [pages, setPages] = useState<SitePagesContent>(defaultSitePages);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadPages = useCallback(async () => {
    setLoading(true);
    setReady(false);
    setError("");
    try {
      const result = await apiRequest<{ pages: SitePagesContent | null }>("/admin/content/pages");
      setPages(result.pages ?? defaultSitePages);
      setReady(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível carregar as páginas.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadPages(); }, [loadPages]);
  useEffect(() => {
    if (!success) return;
    const timeout = window.setTimeout(() => setSuccess(""), 5000);
    return () => window.clearTimeout(timeout);
  }, [success]);

  const setField = (path: (string | number)[], value: string | string[]) => {
    setPages((current) => updateAtPath(current, path, value));
  };

  const renderField = (path: (string | number)[], label: string, options: { multiline?: boolean; image?: boolean; required?: boolean } = {}) => (
    <PageField
      key={path.join(".")}
      label={label}
      value={valueAtPath(pages, path)}
      onChange={(value) => setField(
        path,
        path[path.length - 1] === "ribbonItems" || path[path.length - 1] === "details"
          ? value.split(/\r?\n/)
          : value,
      )}
      multiline={options.multiline}
      image={options.image}
      required={options.required}
      uploading={uploading}
      onUpload={options.image ? (file) => { void handleImageUpload(path, file); } : undefined}
    />
  );

  const handleImageUpload = async (path: (string | number)[], file?: File) => {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      setField(path, await uploadOptimizedContentImage(file));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível carregar a imagem.");
    } finally {
      setUploading(false);
    }
  };

  const savePages = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ready) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const payload = structuredClone(pages);
      const result = await apiRequest<{ pages: SitePagesContent }>("/admin/content/pages", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      setPages(result.pages);
      setSuccess("Conteúdo das páginas guardado. A actualização pública pode levar até um minuto.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível guardar o conteúdo.");
    } finally {
      setSaving(false);
    }
  };

  const addHeroSlide = () => {
    if (pages.homepage.heroSlides.length >= 8) return;
    setPages((current) => updateAtPath(current, ["homepage", "heroSlides", current.homepage.heroSlides.length], {
      image: "",
      eyebrow: "",
      title: "",
      highlight: "",
      description: "",
      action: "",
      href: "/contactos/",
    }));
  };

  const removeHeroSlide = (index: number) => {
    if (pages.homepage.heroSlides.length <= 1) return;
    setPages((current) => updateAtPath(current, ["homepage", "heroSlides"], current.homepage.heroSlides.filter((_, itemIndex) => itemIndex !== index)));
  };

  const addHighlight = () => {
    if (pages.homepage.highlights.length >= 8) return;
    const index = pages.homepage.highlights.length + 1;
    setPages((current) => updateAtPath(current, ["homepage", "highlights", current.homepage.highlights.length], {
      number: String(index).padStart(2, "0"),
      title: "",
      description: "",
      href: "/contactos/",
    }));
  };

  const removeHighlight = (index: number) => {
    setPages((current) => updateAtPath(current, ["homepage", "highlights"], current.homepage.highlights.filter((_, itemIndex) => itemIndex !== index)));
  };

  const addValue = () => {
    if (pages.about.values.length >= 8) return;
    setPages((current) => updateAtPath(current, ["about", "values", current.about.values.length], { title: "", text: "" }));
  };

  const removeValue = (index: number) => {
    setPages((current) => updateAtPath(current, ["about", "values"], current.about.values.filter((_, itemIndex) => itemIndex !== index)));
  };

  return (
    <section className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--cms-red)]">Website</p>
        <h1 className="mt-1 text-2xl font-semibold text-zinc-900">Páginas institucionais</h1>
        <p className="mt-1 max-w-3xl text-sm text-zinc-500">Edite o banner, destaques, apresentação da Softhard, OPS e página Sobre. O conteúdo é servido pela API com cache e mantém uma cópia de fallback no site.</p>
      </header>

      <nav aria-label="Páginas a editar" className="flex gap-2 overflow-x-auto border-b border-zinc-200 pb-2">
        {([
          ["homepage", "Página inicial"],
          ["about", "Sobre nós"],
          ["products", "Productos e OPS"],
        ] as const).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setSection(id)} aria-pressed={section === id} className={`shrink-0 rounded-lg px-3 py-2 text-sm font-medium transition ${section === id ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100"}`}>
            {label}
          </button>
        ))}
      </nav>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {!ready && !loading && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Não foi possível carregar os dados guardados. Actualize a página antes de fazer alterações para evitar substituir conteúdo existente.</p>}
      {success && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</p>}

      {loading ? (
        <p className="rounded-2xl border border-zinc-200 bg-white p-8 text-center text-sm text-zinc-500">A carregar conteúdo...</p>
      ) : (
        <form onSubmit={savePages} className="space-y-5">
          {section === "homepage" && (
            <>
              <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div><h2 className="font-semibold text-zinc-900">Banner principal</h2><p className="mt-1 text-sm text-zinc-500">Até 8 slides; a primeira imagem carrega prioritariamente.</p></div>
                  <button type="button" onClick={addHeroSlide} disabled={pages.homepage.heroSlides.length >= 8} className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-700 disabled:opacity-50"><Plus size={15} /> Adicionar slide</button>
                </div>
                {pages.homepage.heroSlides.map((slide, index) => (
                  <article key={index} className="space-y-4 rounded-xl border border-zinc-100 bg-zinc-50/60 p-4">
                    <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Slide {index + 1}</h3>{pages.homepage.heroSlides.length > 1 && <button type="button" onClick={() => removeHeroSlide(index)} aria-label={`Remover slide ${index + 1}`} className="rounded-lg p-2 text-zinc-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={16} /></button>}</div>
                    <FieldGrid>
                      {renderField(["homepage", "heroSlides", index, "image"], "Imagem de fundo", { image: true })}
                      {renderField(["homepage", "heroSlides", index, "eyebrow"], "Texto superior")}
                      {renderField(["homepage", "heroSlides", index, "title"], "Título")}
                      {renderField(["homepage", "heroSlides", index, "highlight"], "Destaque")}
                      {renderField(["homepage", "heroSlides", index, "description"], "Descrição", { multiline: true })}
                      {renderField(["homepage", "heroSlides", index, "action"], "Texto do botão")}
                      {renderField(["homepage", "heroSlides", index, "href"], "Destino do botão")}
                    </FieldGrid>
                  </article>
                ))}
              </section>
              <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div><h2 className="font-semibold text-zinc-900">Destaques</h2><p className="mt-1 text-sm text-zinc-500">Cartões de acesso rápido apresentados abaixo do banner.</p></div>
                  <button type="button" onClick={addHighlight} disabled={pages.homepage.highlights.length >= 8} className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-700 disabled:opacity-50"><Plus size={15} /> Adicionar destaque</button>
                </div>
                {pages.homepage.highlights.map((item, index) => (
                  <article key={index} className="space-y-3 rounded-xl border border-zinc-100 bg-zinc-50/60 p-4">
                    <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Destaque {index + 1}</h3><button type="button" onClick={() => removeHighlight(index)} aria-label={`Remover destaque ${index + 1}`} className="rounded-lg p-2 text-zinc-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={16} /></button></div>
                    <FieldGrid>
                      {renderField(["homepage", "highlights", index, "number"], "Número")}
                      {renderField(["homepage", "highlights", index, "title"], "Título")}
                      {renderField(["homepage", "highlights", index, "description"], "Descrição", { multiline: true })}
                      {renderField(["homepage", "highlights", index, "href"], "Destino")}
                    </FieldGrid>
                  </article>
                ))}
              </section>
              <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
                <h2 className="font-semibold text-zinc-900">Apresentação da Softhard na página inicial</h2>
                <FieldGrid>
                  {renderField(["homepage", "about", "kicker"], "Etiqueta da secção")}
                  {renderField(["homepage", "about", "title"], "Título")}
                  {renderField(["homepage", "about", "highlight"], "Destaque")}
                  {renderField(["homepage", "about", "description"], "Descrição", { multiline: true })}
                  {renderField(["homepage", "about", "linkLabel"], "Texto do link")}
                  {renderField(["homepage", "about", "showcaseImage"], "Imagem", { image: true })}
                  {renderField(["homepage", "about", "showcaseAlt"], "Texto alternativo da imagem")}
                  {renderField(["homepage", "about", "showcaseEyebrow"], "Etiqueta da imagem")}
                  {renderField(["homepage", "about", "showcaseTitle"], "Título junto à imagem")}
                  {renderField(["homepage", "about", "showcaseDescription"], "Descrição junto à imagem", { multiline: true })}
                  {renderField(["homepage", "about", "showcaseLinkLabel"], "Texto do link junto à imagem")}
                  {renderField(["homepage", "about", "ribbonItems"], "Faixa de temas (um por linha)", { multiline: true, required: false })}
                </FieldGrid>
              </section>
              <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
                <h2 className="font-semibold text-zinc-900">OPS em destaque na página inicial</h2>
                <FieldGrid>
                  {renderField(["homepage", "product", "eyebrow"], "Etiqueta da secção")}
                  {renderField(["homepage", "product", "title"], "Título")}
                  {renderField(["homepage", "product", "highlight"], "Destaque")}
                  {renderField(["homepage", "product", "description"], "Descrição da secção", { multiline: true })}
                  {renderField(["homepage", "product", "spotlightTitle"], "Nome do produto")}
                  {renderField(["homepage", "product", "headline"], "Frase principal", { multiline: true })}
                  {renderField(["homepage", "product", "summary"], "Resumo", { multiline: true })}
                  {renderField(["homepage", "product", "details"], "Descrição detalhada (um parágrafo por linha)", { multiline: true, required: false })}
                  {renderField(["homepage", "product", "closing"], "Frase final", { multiline: true })}
                  {renderField(["homepage", "product", "actionLabel"], "Texto do botão")}
                  {renderField(["homepage", "product", "href"], "Destino do botão")}
                </FieldGrid>
              </section>
            </>
          )}

          {section === "about" && (
            <>
              <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
                <h2 className="font-semibold text-zinc-900">Introdução da página Sobre</h2>
                <FieldGrid>
                  {renderField(["about", "intro", "eyebrow"], "Etiqueta")}
                  {renderField(["about", "intro", "title"], "Título")}
                  {renderField(["about", "intro", "highlight"], "Destaque")}
                  {renderField(["about", "intro", "description"], "Descrição", { multiline: true })}
                  {renderField(["about", "storyKicker"], "Etiqueta de quem somos")}
                  {renderField(["about", "storyTitle"], "Título de quem somos")}
                  {renderField(["about", "storyHighlight"], "Destaque de quem somos")}
                  {renderField(["about", "storyDescription"], "Descrição de quem somos", { multiline: true })}
                  {renderField(["about", "storyImage"], "Imagem", { image: true })}
                  {renderField(["about", "storyImageAlt"], "Texto alternativo da imagem")}
                  {renderField(["about", "storyCaption"], "Legenda da imagem")}
                </FieldGrid>
              </section>
              <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
                <h2 className="font-semibold text-zinc-900">Mensagem do CEO</h2>
                <FieldGrid>
                  {renderField(["about", "ceoImage"], "Fotografia", { image: true })}
                  {renderField(["about", "ceoImageAlt"], "Texto alternativo da fotografia")}
                  {renderField(["about", "ceoEyebrow"], "Etiqueta")}
                  {renderField(["about", "ceoHeading"], "Título")}
                  {renderField(["about", "ceoQuote"], "Mensagem", { multiline: true })}
                  {renderField(["about", "ceoName"], "Nome / cargo")}
                </FieldGrid>
              </section>
              <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div><h2 className="font-semibold text-zinc-900">Valores e abordagem</h2><p className="mt-1 text-sm text-zinc-500">Até 8 itens.</p></div>
                  <button type="button" onClick={addValue} disabled={pages.about.values.length >= 8} className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-700 disabled:opacity-50"><Plus size={15} /> Adicionar valor</button>
                </div>
                <FieldGrid>
                  {renderField(["about", "valuesKicker"], "Etiqueta")}
                  {renderField(["about", "valuesTitle"], "Título")}
                  {renderField(["about", "valuesHighlight"], "Destaque")}
                </FieldGrid>
                {pages.about.values.map((item, index) => (
                  <div key={index} className="flex items-start gap-2 rounded-xl border border-zinc-100 bg-zinc-50/60 p-4">
                    <div className="flex-1"><FieldGrid>{renderField(["about", "values", index, "title"], "Título")}{renderField(["about", "values", index, "text"], "Descrição", { multiline: true })}</FieldGrid></div>
                    <button type="button" onClick={() => removeValue(index)} aria-label={`Remover valor ${index + 1}`} className="rounded-lg p-2 text-zinc-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={16} /></button>
                  </div>
                ))}
                <FieldGrid>
                  {renderField(["about", "ctaTitle"], "Título da chamada final")}
                  {renderField(["about", "ctaLabel"], "Texto do botão final")}
                </FieldGrid>
              </section>
            </>
          )}

          {section === "products" && (
            <>
              <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
                <h2 className="font-semibold text-zinc-900">Introdução e produto em destaque</h2>
                <FieldGrid>
                  {renderField(["products", "intro", "eyebrow"], "Etiqueta")}
                  {renderField(["products", "intro", "title"], "Título")}
                  {renderField(["products", "intro", "highlight"], "Destaque")}
                  {renderField(["products", "intro", "description"], "Descrição", { multiline: true })}
                  {renderField(["products", "sectionKicker"], "Etiqueta da secção")}
                  {renderField(["products", "sectionTitle"], "Título da secção")}
                  {renderField(["products", "sectionHighlight"], "Destaque da secção")}
                  {renderField(["products", "sectionDescription"], "Descrição da secção", { multiline: true })}
                  {renderField(["products", "productAction"], "Texto do botão do produto")}
                </FieldGrid>
              </section>
              <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
                <h2 className="font-semibold text-zinc-900">Produtos relacionados</h2>
                <FieldGrid>
                  {renderField(["products", "relatedKicker"], "Etiqueta")}
                  {renderField(["products", "relatedTitle"], "Título")}
                  {renderField(["products", "relatedDescription"], "Descrição", { multiline: true })}
                  {renderField(["products", "relatedAction"], "Texto do botão")}
                </FieldGrid>
              </section>
            </>
          )}

          <div className="sticky bottom-4 flex justify-end">
            <button type="submit" disabled={!ready || saving || uploading} className="cms-primary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold shadow-lg disabled:opacity-60">
              <Save size={16} /> {saving ? "A guardar..." : "Guardar alterações"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
