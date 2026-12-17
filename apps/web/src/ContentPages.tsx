import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  Cpu,
  Lightbulb,
  MoveHorizontal,
  Play,
  Clock3,
  Quote,
} from "lucide-react";
import {
  useRef,
  useEffect,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { isBlogPostRoute, type AppRoute } from "./routes";
import { trackEvent } from "./lib/analytics";
import { getPublicPost, getPublicPosts, submitApplication, submitLead, type PublicPost } from "./lib/api";
import { prepareResumeFile, resumeToBase64 } from "./lib/resume";
import { clientNames, defaultSitePages, defaultTalentAreas, portfolioCategories, portfolioItems, serviceItems } from "../../shared/site-defaults";
import type { PortfolioFormat, PortfolioItem, ServiceItem, SitePagesContent, TalentArea } from "../../shared/site-defaults";
export { clientLogos, clientNames, defaultSiteSettings, defaultTalentAreas, portfolioItems, serviceItems } from "../../shared/site-defaults";
export type { PortfolioItem } from "../../shared/site-defaults";

type BlogArticle = {
  id?: string;
  slug?: string;
  category: string;
  title: string;
  excerpt: string;
  image: string;
  imageAlt: string;
  mediaUrl?: string;
  author?: string;
  publishedAt?: string | null;
  seo?: {
    metaTitle: string;
    metaDescription: string;
  };
  images?: { src: string; alt: string }[];
  paragraphs: string[];
};

const blogPosts: BlogArticle[] = [
  {
    slug: "estrategia-digital-antes-dos-canais",
    category: "Estratégia digital",
    title: "A estratégia digital começa antes da escolha dos canais",
    excerpt:
      "Mais do que estar presente em várias plataformas, importa saber o que a organização pretende alcançar.",
    image: "/softhard-field.jpg",
    mediaUrl: "/softhard-blogue.mp4",
    imageAlt: "Profissionais numa visita de campo a uma instalação industrial",
    paragraphs: [
      "Uma estratégia digital útil começa com objectivos claros, conhecimento das pessoas a quem queremos chegar e uma compreensão realista dos recursos disponíveis.",
      "Com essas bases, a escolha de canais e formatos deixa de ser uma tendência a seguir e passa a ser uma decisão ligada às prioridades da organização.",
    ],
  },
  {
    slug: "comunicacao-consistente-constroi-confianca",
    category: "Marketing corporativo",
    title: "Comunicação consistente constrói confiança",
    excerpt:
      "Cada ponto de contacto contribui para a forma como as pessoas percebem uma organização.",
    image: "/acqua-eta.jpg",
    imageAlt: "Equipa de profissionais junto à instalação da ETA Sudeste",
    paragraphs: [
      "Mensagens, identidade e comportamento comunicam em conjunto. Quando são coerentes, ajudam colaboradores, clientes e parceiros a compreender o que a organização representa.",
      "Essa consistência não significa repetir as mesmas palavras em todo o lado: significa manter uma intenção reconhecível, adaptando a linguagem a cada contexto.",
    ],
  },
  {
    slug: "experiencia-de-marca-para-la-do-evento",
    category: "Experiências",
    title: "Uma experiência de marca prolonga-se para lá do evento",
    excerpt:
      "O que as pessoas sentem, recordam e partilham também faz parte da experiência.",
    image: "/odebrecht-corrida.jpg",
    imageAlt: "Participantes junto ao arco de partida da corrida Odebrecht",
    paragraphs: [
      "Uma activação ou evento é um momento dentro de uma relação maior. A preparação, a participação e a comunicação posterior influenciam a forma como esse momento é vivido.",
      "Pensar a experiência como um percurso ajuda a criar ligações mais relevantes entre organizações, comunidades e pessoas.",
    ],
  },
];

function PageIntro({
  eyebrow,
  title,
  highlight,
  description,
}: {
  eyebrow: string;
  title: string;
  highlight: string;
  description: string;
}) {
  return (
    <section aria-labelledby="page-title" className="page-intro">
      <div className="page-shell page-intro-content" data-reveal>
        <p className="eyebrow">
          <span className="eyebrow-mark" />
          {eyebrow}
        </p>
        <h1 id="page-title" tabIndex={-1}>
          {title} <span>{highlight}</span>
        </h1>
        <p>{description}</p>
      </div>
    </section>
  );
}

function PageLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a className="brand-button inner-page-button" href={href}>
      {children}
      <ArrowRight aria-hidden="true" size={17} />
    </a>
  );
}

export function ProductSpotlight({
  href,
  actionLabel,
  description,
  productTitle = "OPS",
}: {
  href: string;
  actionLabel: string;
  description?: ReactNode;
  productTitle?: string;
}) {
  return (
    <article className="product-spotlight" data-reveal>
      <div aria-hidden="true" className="product-spotlight-art">
        <span className="product-spotlight-overline">
          SOFTHARD / TECNOLOGIA
        </span>
        <span className="product-spotlight-mark">{productTitle}</span>
        <span className="product-spotlight-orbit product-spotlight-orbit-one" />
        <span className="product-spotlight-orbit product-spotlight-orbit-two" />
        <span className="product-spotlight-index">PRODUTO 01</span>
      </div>
      <div className="product-spotlight-copy">
        <p className="section-kicker">PRODUTO SOFTHARD</p>
        <h3>{productTitle}</h3>
        {description ?? (
          <p>
            Uma solução tecnológica do portefólio Softhard. Peça uma apresentação
            para conhecer as suas funcionalidades e perceber o enquadramento para
            a sua organização.
          </p>
        )}
        <a href={href}>
          {actionLabel} <ArrowRight aria-hidden="true" size={17} />
        </a>
      </div>
    </article>
  );
}

export function LeadCaptureForm({
  contactEmail = "softhard@dcinvestimentos.com",
  services = serviceItems,
}: {
  contactEmail?: string;
  services?: ServiceItem[];
}) {
  const [submissionState, setSubmissionState] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [submissionMessage, setSubmissionMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setSubmissionState("sending");
    setSubmissionMessage("A enviar o seu pedido?");
    try {
      const created = await submitLead({
        name: String(fields.get("name") ?? ""),
        email: String(fields.get("email") ?? ""),
        organization: String(fields.get("organization") ?? ""),
        phone: String(fields.get("phone") ?? ""),
        interest: String(fields.get("interest") ?? ""),
        message: String(fields.get("message") ?? ""),
        sourcePage: window.location.pathname,
        website: String(fields.get("website") ?? ""),
      });
      if (created) trackEvent("generate_lead", { form_name: "contact" });
      form.reset();
      setSubmissionState("success");
      setSubmissionMessage("Pedido recebido. A equipa Softhard entrará em contacto consigo.");
    } catch {
      setSubmissionState("error");
      setSubmissionMessage("Não foi possível enviar agora. Tente novamente ou contacte-nos por email.");
    }
  }

  return (
    <form className="lead-form" onSubmit={handleSubmit} aria-busy={submissionState === "sending"}>
      <label aria-hidden="true" className="lead-honeypot">
        Website
        <input autoComplete="off" name="website" tabIndex={-1} />
      </label>
      <div className="lead-form-grid">
        <label>
          Nome
          <input autoComplete="name" name="name" required />
        </label>
        <label>
          E-mail profissional
          <input
            autoComplete="email"
            name="email"
            required
            type="email"
          />
        </label>
        <label>
          Organização (opcional)
          <input autoComplete="organization" name="organization" />
        </label>
        <label>
          Telefone (opcional)
          <input autoComplete="tel" name="phone" type="tel" />
        </label>
        <label className="lead-form-wide">
          Como podemos ajudar?
          <select defaultValue="" name="interest" required>
            <option disabled value="">
              Seleccione um tema
            </option>
            {services.map((service) => <option key={service.slug}>{service.title}</option>)}
            <option>Parcerias ou outro assunto</option>
          </select>
        </label>
        <label className="lead-form-wide">
          Mensagem
          <textarea name="message" required rows={3} />
        </label>
      </div>
      <div className="lead-form-footer">
        <p aria-live="polite" className={`lead-form-status${submissionState === "error" ? " is-error" : ""}`} role="status">
          {submissionMessage || "Os dados são usados para responder ao seu pedido."}
          {submissionState === "error" && <> <a href={`mailto:${contactEmail}`}>{contactEmail}</a></>}
        </p>
        <button disabled={submissionState === "sending"} type="submit">
          {submissionState === "sending" ? "A enviar?" : "Enviar pedido"} <ArrowRight aria-hidden="true" size={17} />
        </button>
      </div>
    </form>
  );
}

export function ServiceCards({
  limit,
  actionLabel,
  services = serviceItems,
}: {
  limit?: number;
  actionLabel?: string;
  services?: ServiceItem[];
}) {
  const items = services.slice(0, limit ?? services.length);

  return (
    <div
      className={`service-cards${limit === undefined ? " service-cards-all" : ""}`}
    >
      {items.map(({ slug, category, title, description, image }, index) => (
        <article className="service-card" data-reveal key={title}>
          <img
            alt=""
            aria-hidden="true"
            className="service-card-image"
            decoding="async"
            loading="lazy"
            src={image}
          />
          <div className="service-card-content">
            <span className="service-card-index">
              0{index + 1} / {category}
            </span>
            <h3>{title}</h3>
            <p>{description}</p>
            <a href={`/servicos/${slug}/`}>
              {actionLabel ?? "Explorar serviço"}{" "}
              <ArrowRight aria-hidden="true" size={16} />
            </a>
          </div>
        </article>
      ))}
    </div>
  );
}

function ServiceDetailPage({ route, services }: { route: string; services: ServiceItem[] }) {
  const service = services.find(
    (item) => route === `/servicos/${item.slug}`,
  );
  if (!service) return null;

  return (
    <>
      <PageIntro
        eyebrow={`Serviços / ${service.category}`}
        title={service.title}
        highlight="com propósito."
        description={service.description}
      />
      <section
        aria-labelledby="service-detail-title"
        className="page-shell service-detail-section"
      >
        <div className="service-detail-copy" data-reveal>
          <p className="section-kicker">
            <span>01</span> / COMO PODEMOS APOIAR
          </p>
          <h2 className="section-heading" id="service-detail-title">
            Uma resposta pensada para <span>o seu contexto.</span>
          </h2>
          <p className="section-intro">{service.detail}</p>
          <ul className="service-detail-list">
            {service.supportItems.map((item) => (
              <li key={item}>
                <ArrowUpRight aria-hidden="true" size={17} />
                {item}
              </li>
            ))}
          </ul>
          <PageLink href="/contactos/">Fale sobre este serviço</PageLink>
        </div>
        <figure className="service-detail-visual" data-reveal>
          <img
            alt=""
            decoding="async"
            loading="lazy"
            src={service.image}
          />
          <figcaption>{service.category} / SOFTHARD</figcaption>
        </figure>
      </section>
      <section className="inner-band">
        <div className="page-shell inner-band-layout" data-reveal>
          <h2>Vamos transformar objectivos em próximos passos.</h2>
          <PageLink href="/contactos/">Iniciar uma conversa</PageLink>
        </div>
      </section>
    </>
  );
}

function AboutPage({ content }: { content: SitePagesContent["about"] }) {
  return (
    <>
      <PageIntro
        eyebrow={content.intro.eyebrow}
        title={content.intro.title}
        highlight={content.intro.highlight}
        description={content.intro.description}
      />
      <section className="page-shell inner-section inner-story">
        <div className="inner-story-copy" data-reveal>
          <p className="section-kicker"><span>01</span> / {content.storyKicker}</p>
          <h2 className="section-heading">{content.storyTitle} <span>{content.storyHighlight}</span></h2>
          <p className="section-intro">{content.storyDescription}</p>
        </div>
        <div className="inner-story-visual" data-reveal>
          <img
            alt={content.storyImageAlt}
            decoding="async"
            loading="lazy"
            src={content.storyImage}
          />
          <span>{content.storyCaption}</span>
        </div>
      </section>
      <section className="page-shell mt-16" aria-labelledby="ceo-message">
        <div className="grid overflow-hidden rounded-2xl border border-line bg-white lg:grid-cols-[.7fr_1.3fr]" data-reveal>
          <div className="relative min-h-[320px] overflow-hidden bg-[#fff0ed] sm:min-h-[380px]">
            <img
              src={content.ceoImage}
              alt={content.ceoImageAlt}
              className="absolute inset-0 size-full object-cover object-[center_32%]"
              loading="lazy"
              decoding="async"
            />
          </div>
          <div className="flex flex-col justify-center p-8 sm:p-12">
            <Quote aria-hidden="true" className="size-7 text-brand" />
            <p className="eyebrow mt-6 text-brand">{content.ceoEyebrow}</p>
            <h2 id="ceo-message" className="mt-3 text-2xl font-bold tracking-[-.045em] sm:text-3xl">{content.ceoHeading}</h2>
            <blockquote className="mt-4 max-w-xl border-l-2 border-brand pl-4 text-base italic leading-7 text-ink sm:text-lg">“{content.ceoQuote}”</blockquote>
            <p className="mt-8 border-t border-line pt-5 text-sm font-bold">{content.ceoName}</p>
          </div>
        </div>
      </section>
      <section className="inner-values-section">
        <div className="page-shell">
          <div className="inner-section-heading" data-reveal>
            <p className="section-kicker section-kicker-light"><span>02</span> / {content.valuesKicker}</p>
            <h2 className="section-heading">{content.valuesTitle} <span>{content.valuesHighlight}</span></h2>
          </div>
          <div className="inner-values-grid">
            {content.values.map(({ title, text }, index) => {
              const Icon = [Compass, Lightbulb, Cpu][index % 3];
              return (
              <article className="inner-value-card" data-reveal key={title}>
                <span className="inner-card-number">
                  0{index + 1} / SOFTHARD
                </span>
                <Icon aria-hidden="true" size={26} strokeWidth={1.6} />
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
              );
            })}
          </div>
        </div>
      </section>
      <section className="page-shell inner-cta-band" data-reveal>
        <div>
          <p className="section-kicker">VAMOS CONVERSAR</p>
          <h2>{content.ctaTitle}</h2>
        </div>
        <PageLink href="/contactos/">{content.ctaLabel}</PageLink>
      </section>
    </>
  );
}

function ServicesPage({ services }: { services: ServiceItem[] }) {
  return (
    <>
      <PageIntro
        eyebrow="Serviços"
        title="Marcas fortes começam"
        highlight="com uma boa estratégia."
        description="Aproximamos estratégia, comunicação e tecnologia para ajudar a sua organização a avançar com confiança."
      />
      <section className="services-section section-space dedicated-services-section">
        <div className="page-shell">
          <div className="inner-section-heading" data-reveal>
            <p className="section-kicker section-kicker-light">
            <span>01</span> / O QUE FAZEMOS
            </p>
            <h2 className="section-heading">
              Soluções pensadas para <span>os seus objectivos.</span>
            </h2>
            <p className="section-intro">
              Cada desafio é diferente. Combinamos as nossas áreas de actuação
              de acordo com o contexto, as pessoas e as ambições de cada
              organização.
            </p>
          </div>
          <ServiceCards
            actionLabel="Explorar serviço"
            services={services}
          />
        </div>
      </section>
      <section className="inner-values-section service-process-section">
        <div className="page-shell">
          <div className="inner-section-heading" data-reveal>
            <p className="section-kicker section-kicker-light">
              <span>02</span> / COMO TRABALHAMOS
            </p>
            <h2 className="section-heading">
              Da primeira pergunta <span>à próxima possibilidade.</span>
            </h2>
          </div>
          <div className="inner-values-grid">
            {[
              {
                title: "Compreender",
                text: "Conhecemos o contexto, as pessoas envolvidas e o desafio a resolver.",
              },
              {
                title: "Definir",
                text: "Alinhamos prioridades, mensagens e canais com os objectivos do projecto.",
              },
              {
                title: "Activar",
                text: "Pomos a estratégia em prática e acompanhamos a sua evolução.",
              },
            ].map(({ title, text }, index) => (
              <article className="inner-value-card" data-reveal key={title}>
                <span className="inner-card-number">
                  0{index + 1} / ABORDAGEM
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="inner-band">
        <div className="page-shell inner-band-layout" data-reveal>
          <h2>Estratégia, criatividade e tecnologia. Em sintonia.</h2>
          <PageLink href="/portfolio/">Veja o nosso portfólio</PageLink>
        </div>
      </section>
    </>
  );
}

function ProductsPage({ content, product }: { content: SitePagesContent["products"]; product: SitePagesContent["homepage"]["product"] }) {
  return (
    <>
      <PageIntro
        eyebrow={content.intro.eyebrow}
        title={content.intro.title}
        highlight={content.intro.highlight}
        description={content.intro.description}
      />
      <section className="page-shell inner-section products-page-section">
        <div className="inner-section-heading" data-reveal>
          <p className="section-kicker"><span>01</span> / {content.sectionKicker}</p>
          <h2 className="section-heading">{content.sectionTitle} <span>{content.sectionHighlight}</span></h2>
          <p className="section-intro">{content.sectionDescription}</p>
        </div>
        <ProductSpotlight
          actionLabel={content.productAction}
          href="/contactos/"
          productTitle={product.spotlightTitle}
          description={(
            <div className="product-spotlight-description">
              <h4>{product.headline}</h4>
              <p>{product.summary}</p>
              {product.details.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
              <p><strong>{product.closing}</strong></p>
            </div>
          )}
        />
        <div className="product-related-note" data-reveal>
          <div>
            <p className="section-kicker">{content.relatedKicker}</p>
            <h3>{content.relatedTitle}</h3>
            <p>{content.relatedDescription}</p>
          </div>
          <PageLink href="/contactos/">{content.relatedAction}</PageLink>
        </div>
      </section>
    </>
  );
}

function PortfolioPage({ projects, clients }: { projects: PortfolioItem[]; clients: string[] }) {
  const portfolioTrackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({
    pointerId: -1,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });
  const suppressPortfolioClickRef = useRef(false);
  const [portfolioIndex, setPortfolioIndex] = useState(0);
  const [activePortfolioFormat, setActivePortfolioFormat] = useState<PortfolioFormat | "all">("all");
  const visiblePortfolioItems = activePortfolioFormat === "all"
    ? projects
    : projects.filter((item) => item.format === activePortfolioFormat);

  useEffect(() => {
    setPortfolioIndex(0);
    portfolioTrackRef.current?.scrollTo({ left: 0 });
  }, [activePortfolioFormat]);

  function updatePortfolioIndex() {
    const track = portfolioTrackRef.current;
    if (!track) return;

    const trackLeft = track.getBoundingClientRect().left;
    const cards = Array.from(
      track.querySelectorAll<HTMLElement>("[data-portfolio-page-card]"),
    );
    const activeIndex = cards.reduce(
      (closest, card, index) => {
        const distance = Math.abs(card.getBoundingClientRect().left - trackLeft);
        return distance < closest.distance ? { index, distance } : closest;
      },
      { index: 0, distance: Number.POSITIVE_INFINITY },
    ).index;

    setPortfolioIndex(activeIndex);
  }

  function scrollToPortfolioItem(index: number) {
    const track = portfolioTrackRef.current;
    const card = track?.querySelectorAll<HTMLElement>(
      "[data-portfolio-page-card]",
    )[index];
    if (!track || !card) return;

    track.scrollTo({ left: card.offsetLeft, behavior: "smooth" });
  }

  function handlePortfolioPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    if (
      event.target instanceof Element &&
      event.target.closest("a, button")
    ) {
      return;
    }

    const track = event.currentTarget;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: track.scrollLeft,
      moved: false,
    };
    track.classList.add("is-dragging");
    track.setPointerCapture(event.pointerId);
  }

  function handlePortfolioPointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (drag.pointerId !== event.pointerId) return;

    if (Math.abs(event.clientX - drag.startX) > 6) drag.moved = true;

    event.currentTarget.scrollLeft =
      drag.startScrollLeft - (event.clientX - drag.startX);
  }

  function handlePortfolioPointerUp(event: PointerEvent<HTMLDivElement>) {
    const track = event.currentTarget;
    if (dragRef.current.pointerId !== event.pointerId) return;

    if (dragRef.current.moved) {
      suppressPortfolioClickRef.current = true;
      window.setTimeout(() => {
        suppressPortfolioClickRef.current = false;
      }, 0);
    }
    dragRef.current.pointerId = -1;
    track.classList.remove("is-dragging");
    if (track.hasPointerCapture(event.pointerId)) {
      track.releasePointerCapture(event.pointerId);
    }
  }

  function handlePortfolioClickCapture(event: React.MouseEvent<HTMLDivElement>) {
    if (!suppressPortfolioClickRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    suppressPortfolioClickRef.current = false;
  }

  function handlePortfolioKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowLeft" && portfolioIndex > 0) {
      event.preventDefault();
      scrollToPortfolioItem(portfolioIndex - 1);
    } else if (
      event.key === "ArrowRight" &&
      portfolioIndex < visiblePortfolioItems.length - 1
    ) {
      event.preventDefault();
      scrollToPortfolioItem(portfolioIndex + 1);
    }
  }

  return (
    <>
      <PageIntro
        eyebrow="Portfólio"
        title="Experiências que"
        highlight="aproximam pessoas."
        description="Projectos e campanhas, cobertura de eventos, produção audiovisual e comunicação digital — apresentados com contexto e imagem em movimento."
      />
      <section className="portfolio-page-section">
        <div className="page-shell portfolio-page-heading" data-reveal>
          <div>
            <p className="section-kicker">
              <span>01</span> / TRABALHOS EM DESTAQUE
            </p>
            <h2 className="section-heading">
              Do conceito à <span>experiência.</span>
            </h2>
            <p className="section-intro">
              Projectos, campanhas e coberturas apresentados com contexto e formatos audiovisuais.
            </p>
          </div>
          <p className="portfolio-page-hint">
            <MoveHorizontal aria-hidden="true" size={18} />
            Arraste para explorar
          </p>
        </div>
        <div className="page-shell portfolio-format-grid" aria-label="Áreas do portfólio">
          {portfolioCategories.map((category) => {
            const itemCount = projects.filter((item) => item.format === category.id).length;
            return (
              <button
                aria-pressed={activePortfolioFormat === category.id}
                className={`portfolio-format-card${activePortfolioFormat === category.id ? " is-active" : ""}`}
                key={category.id}
                onClick={() => setActivePortfolioFormat(category.id)}
                type="button"
              >
                <span className="portfolio-format-number">{category.number} / PORTFÓLIO</span>
                <h3>{category.title}</h3>
                <p>{category.description}</p>
                <span className="portfolio-format-count">{itemCount ? `${itemCount} ${itemCount === 1 ? "registo" : "registos"}` : "Conteúdo em preparação"}<ArrowUpRight aria-hidden="true" size={15} /></span>
              </button>
            );
          })}
        </div>
        <div className="page-shell portfolio-format-filter" aria-label="Filtrar trabalhos por formato" role="group">
          <button aria-pressed={activePortfolioFormat === "all"} className={activePortfolioFormat === "all" ? "is-active" : ""} onClick={() => setActivePortfolioFormat("all")} type="button">Todos os trabalhos</button>
          {portfolioCategories.map((category) => <button aria-pressed={activePortfolioFormat === category.id} className={activePortfolioFormat === category.id ? "is-active" : ""} key={category.id} onClick={() => setActivePortfolioFormat(category.id)} type="button">{category.title}</button>)}
        </div>
        <div className="page-shell portfolio-page-controls">
          <p aria-live="polite" className="portfolio-page-count">
            {visiblePortfolioItems.length ? String(portfolioIndex + 1).padStart(2, "0") : "00"} /{" "}
            {String(visiblePortfolioItems.length).padStart(2, "0")}
          </p>
          <div className="portfolio-page-arrows">
            <button
              aria-label="Trabalho anterior"
              disabled={portfolioIndex === 0}
              onClick={() => scrollToPortfolioItem(portfolioIndex - 1)}
              type="button"
            >
              <ChevronLeft aria-hidden="true" size={20} />
            </button>
            <button
              aria-label="Próximo trabalho"
              disabled={portfolioIndex >= visiblePortfolioItems.length - 1}
              onClick={() => scrollToPortfolioItem(portfolioIndex + 1)}
              type="button"
            >
              <ChevronRight aria-hidden="true" size={20} />
            </button>
          </div>
        </div>
        <div
          aria-label="Portfólio Softhard. Use as setas do teclado ou arraste para percorrer."
          className="portfolio-page-track"
          onKeyDown={handlePortfolioKeyDown}
          onClickCapture={handlePortfolioClickCapture}
          onPointerCancel={handlePortfolioPointerUp}
          onPointerDown={handlePortfolioPointerDown}
          onPointerMove={handlePortfolioPointerMove}
          onPointerUp={handlePortfolioPointerUp}
          onScroll={updatePortfolioIndex}
          onDragStart={(event) => event.preventDefault()}
          ref={portfolioTrackRef}
          role="region"
          tabIndex={0}
        >
          {visiblePortfolioItems.map((item, index) => (
            <article
              className="portfolio-page-card"
              data-portfolio-page-card
              key={item.title}
            >
              <figure>
                <a
                  aria-label={`Abrir projecto ${item.title}`}
                  className="portfolio-page-image-link"
                  href={`/portfolio/${item.slug}/`}
                >
                  <div className="portfolio-page-image">
                    <img
                      alt={item.alt}
                      decoding="async"
                      loading={index === 0 ? "eager" : "lazy"}
                      src={item.image}
                      style={{ viewTransitionName: `portfolio-${item.slug}` }}
                    />
                    {item.format === "event-coverage" && <span className="portfolio-media-pending"><Play aria-hidden="true" size={12} fill="currentColor" /> Cobertura audiovisual</span>}
                    <span className="portfolio-page-image-index">
                      0{index + 1}
                    </span>
                  </div>
                </a>
                <figcaption className="portfolio-page-caption">
                  <div>
                    <p className="section-kicker">{item.category}</p>
                    <h3>
                      <a
                        className="portfolio-page-title-link"
                        href={`/portfolio/${item.slug}/`}
                      >
                        {item.title}
                      </a>
                    </h3>
                    <a
                      className="portfolio-page-link"
                      href={`/portfolio/${item.slug}/`}
                    >
                      Ver projecto
                      <ArrowUpRight aria-hidden="true" size={17} />
                    </a>
                  </div>
                  <span>
                    {String(index + 1).padStart(2, "0")} /{" "}
                    {String(visiblePortfolioItems.length).padStart(2, "0")}
                  </span>
                </figcaption>
              </figure>
            </article>
          ))}
        </div>
        <div
          aria-label="Escolher trabalho"
          className="page-shell portfolio-page-pagination"
        >
          {visiblePortfolioItems.map((item, index) => (
            <button
              aria-label={`Ver ${item.title}`}
              aria-pressed={portfolioIndex === index}
              className={portfolioIndex === index ? "is-active" : ""}
              key={item.title}
              onClick={() => scrollToPortfolioItem(index)}
              type="button"
            />
          ))}
        </div>
        {!visiblePortfolioItems.length && <div className="page-shell portfolio-empty-state"><span>SOFTHARD / PORTFÓLIO</span><h3>Estamos a preparar os trabalhos desta área.</h3><p>Em breve, esta selecção poderá incluir os materiais, formatos e contexto de cada projecto.</p></div>}
      </section>
      <section className="border-y border-line bg-white py-16 sm:py-20">
        <div className="page-shell" data-reveal>
          <p className="section-kicker">CLIENTES E PARCEIROS</p>
          <h2 className="section-heading">Marcas que caminham com a Softhard.</h2>
          <p className="section-intro">Empresas e organizações com quem construímos relações de trabalho.</p>
          <ul className="mt-8 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-4">
            {clients.map((client) => (
              <li key={client} className="flex min-h-24 items-center justify-center rounded-xl border border-line bg-paper px-4 py-5 text-center text-sm font-semibold text-ink sm:min-h-28 sm:text-base">
                {client}
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="inner-band">
        <div className="page-shell inner-band-layout" data-reveal>
          <h2>Tem uma experiência em mente?</h2>
          <PageLink href="/contactos/">Fale connosco</PageLink>
        </div>
      </section>
    </>
  );
}

function ProjectDetailPage({ route, projects }: { route: string; projects: PortfolioItem[] }) {
  const project = projects.find(
    (item) => route === `/portfolio/${item.slug}`,
  );
  useEffect(() => {
    if (project) {
      trackEvent("view_portfolio_project", { project_slug: project.slug });
    }
  }, [project]);
  if (!project) return null;

  const projectNumber = String(
    projects.findIndex((item) => item.slug === project.slug) + 1,
  ).padStart(2, "0");
  const caseStudyDetails = [
    { label: "Objectivo", value: project.objective },
    { label: "Conceito criativo", value: project.concept },
    { label: "Execução", value: project.execution },
    { label: "Resultados", value: project.results },
  ].filter((detail): detail is { label: string; value: string } => Boolean(detail.value));

  return (
    <article className="project-detail-page">
      <section
        aria-labelledby="project-detail-title"
        className="project-detail-hero"
      >
        <img
          alt={project.alt}
          decoding="async"
          fetchPriority="high"
          src={project.image}
          style={{ viewTransitionName: `portfolio-${project.slug}` }}
        />
        <div aria-hidden="true" className="project-detail-shade" />
        <div className="page-shell project-detail-heading" data-reveal>
          <p className="project-detail-eyebrow">
            {project.category} <span>?</span> PORTF?LIO SOFTHARD
          </p>
          <h1 id="project-detail-title" tabIndex={-1}>
            {project.title}
          </h1>
          <p>{project.summary}</p>
          <a href="#project-detail-story">
            Explorar projecto
            <ArrowDown aria-hidden="true" size={17} />
          </a>
        </div>
        <span aria-hidden="true" className="project-detail-number">
          PROJECTO {projectNumber}
        </span>
      </section>
      {(project.videoUrl || project.format === "event-coverage") && (
        <section className="page-shell project-detail-av-section" aria-label="Cobertura audiovisual">
          <div className="project-detail-av-heading">
            <p className="section-kicker">COBERTURA AUDIOVISUAL</p>
            <h2>{project.videoUrl ? "Veja a experiência em movimento." : "Os momentos também merecem ser vistos."}</h2>
            {project.eventDate && <span>{project.eventDate}</span>}
            {project.location && <span>{project.location}</span>}
          </div>
          {project.videoUrl ? (
            <BlogVideo title={project.title} url={project.videoUrl} />
          ) : (
            <div className="project-video-placeholder">
              <Play aria-hidden="true" size={26} fill="currentColor" />
              <div><strong>Vídeo do evento em preparação</strong><span>O aftermovie e restantes materiais serão publicados após validação.</span></div>
            </div>
          )}
          <div className="project-media-types">
            {["Aftermovie", "Entrevistas", "Reels", "Bastidores", "Fotografias"].map((format) => <span key={format}>{format}</span>)}
          </div>
        </section>
      )}
      <section
        aria-labelledby="project-detail-story-title"
        className="page-shell project-detail-content"
        id="project-detail-story"
      >
        <div data-reveal>
          <p className="section-kicker">
            <span>{projectNumber}</span> / SOBRE ESTE REGISTO
          </p>
          <h2 className="section-heading" id="project-detail-story-title">
            Histórias que ganham <span>forma no terreno.</span>
          </h2>
        </div>
        <div className="project-detail-story" data-reveal>
          <p>{project.story}</p>
          <div className="project-detail-focus">
            <p className="section-kicker">EM FOCO</p>
            <ul>
              {project.focusItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>
      {caseStudyDetails.length > 0 && (
        <section className="page-shell project-case-study">
          <p className="section-kicker">PROJECTO / CONTEXTO</p>
          <div className="project-case-study-grid">
            {caseStudyDetails.map(({ label, value }) => <article key={label}><h3>{label}</h3><p>{value}</p></article>)}
          </div>
        </section>
      )}
      {project.gallery && project.gallery.length > 0 && (
        <section className="page-shell project-detail-gallery" aria-label="Galeria do projecto">
          {project.gallery.map((media) => <figure key={media.src}><img src={media.src} alt={media.alt} loading="lazy" decoding="async" /></figure>)}
        </section>
      )}
      <section className="inner-band">
        <div className="page-shell inner-band-layout" data-reveal>
          <h2>Quer criar uma experiência para a sua marca?</h2>
          <PageLink href="/contactos/">Fale connosco</PageLink>
        </div>
      </section>
    </article>
  );
}

type VideoEmbedSource = { kind: "file" | "embed"; src: string };

function resolveVideoEmbed(value: string): VideoEmbedSource | null {
  try {
    const isAbsoluteUrl = /^https?:\/\//i.test(value);
    const url = new URL(value, "https://softhard.invalid");
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    const videoId = host === "youtu.be"
      ? url.pathname.slice(1).split("/")[0]
      : ["youtube.com", "m.youtube.com", "youtube-nocookie.com"].includes(host)
        ? url.searchParams.get("v") || url.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1]
        : null;
    if (videoId && /^[\w-]{6,}$/.test(videoId)) {
      return { kind: "embed", src: `https://www.youtube-nocookie.com/embed/${videoId}` };
    }
    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const videoId = url.pathname.match(/\/(?:video\/)?(\d+)/)?.[1];
      if (videoId) return { kind: "embed", src: `https://player.vimeo.com/video/${videoId}` };
    }
    if (/\.(mp4|webm|ogg)$/i.test(url.pathname)) return { kind: "file", src: isAbsoluteUrl ? url.toString() : value };
    return null;
  } catch {
    return null;
  }
}

function BlogVideo({ url, title }: { url: string; title: string }) {
  const video = resolveVideoEmbed(url);
  if (!video) return null;
  if (video.kind === "file") {
    return <video className="blog-inline-video" controls playsInline preload="metadata" src={video.src} aria-label={title} />;
  }
  return (
    <div className="blog-inline-video-frame">
      <iframe
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        src={video.src}
        title={title}
      />
    </div>
  );
}

function articleFromApi(post: PublicPost): BlogArticle {
  const parsed = new DOMParser().parseFromString(post.content, "text/html");
  const images = Array.from(parsed.body.querySelectorAll("img[src]"))
    .map((image) => {
      const rawSource = image.getAttribute("src") || "";
      try {
        const source = new URL(rawSource, window.location.origin);
        return (source.protocol === "https:" || source.origin === window.location.origin)
          ? { src: source.toString(), alt: image.getAttribute("alt") || post.title }
          : null;
      } catch {
        return null;
      }
    })
    .filter((image): image is { src: string; alt: string } => image !== null);
  const paragraphs = Array.from(parsed.body.querySelectorAll("p, li, h2, h3, blockquote"))
    .map((node) => node.textContent?.trim() ?? "")
    .filter(Boolean);
  if (paragraphs.length === 0) {
    paragraphs.push(...(parsed.body.textContent ?? "").split(/\n+/).map((part) => part.trim()).filter(Boolean));
  }
  return {
    id: post.id,
    slug: post.slug,
    title: post.title,
    category: post.category || "Geral",
    excerpt: post.excerpt || paragraphs.join(" ").slice(0, 200),
    image: post.coverImage || "/softhard-field.jpg",
    imageAlt: post.title,
    mediaUrl: post.mediaUrl || undefined,
    author: post.author || "Softhard",
    publishedAt: post.publishedAt,
    seo: post.seo,
    images,
    paragraphs,
  };
}

function articlePath(post: BlogArticle) {
  const slug = post.slug || post.title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `/noticias/${slug}/`;
}

function ArticleReadMore({ post }: { post: BlogArticle }) {
  return (
    <a className="blog-article-link" href={articlePath(post)}>
      {post.mediaUrl ? "Ver reportagem" : "Ler artigo"}
      <ArrowUpRight aria-hidden="true" size={17} />
    </a>
  );
}

function NewsPage() {
  const [activeCategory, setActiveCategory] = useState("Todos");
  const [posts, setPosts] = useState<BlogArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadMessage, setLoadMessage] = useState("");
  const [showingDemo, setShowingDemo] = useState(false);
  const [visibleCount, setVisibleCount] = useState(6);

  useEffect(() => {
    const controller = new AbortController();
    getPublicPosts(controller.signal)
      .then((remotePosts) => {
        const articles = remotePosts.map(articleFromApi);
        const useDemoContent = import.meta.env.DEV && articles.length === 0;
        setPosts(useDemoContent ? blogPosts : articles);
        setShowingDemo(useDemoContent);
        setLoadMessage(useDemoContent
          ? "A mostrar conteúdos de demonstração; os artigos publicados no CMS substituirão esta selecção."
          : articles.length === 0 ? "Ainda não há publicações." : "");
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        if (import.meta.env.DEV) {
          setPosts(blogPosts);
          setShowingDemo(true);
          setLoadMessage("A mostrar conteúdos de demonstração; configure a ligação à API para carregar artigos publicados.");
        } else {
          setPosts([]);
          setShowingDemo(false);
          setLoadMessage("Não foi possível carregar as notícias neste momento. Tente novamente mais tarde.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const visiblePosts = activeCategory === "Todos"
    ? posts
    : posts.filter((post) => post.category === activeCategory);
  const categories = ["Todos", ...new Set(posts.map((post) => post.category))];
  const featuredPost = posts[0];
  const featuredList = posts.slice(1, 4);
  const latestPosts = visiblePosts.slice(0, visibleCount);
  const hasMorePosts = visiblePosts.length > visibleCount;

  function formatPublishedDate(value?: string | null) {
    if (!value) return "Softhard";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Softhard";
    return new Intl.DateTimeFormat("pt-AO", { day: "2-digit", month: "short", year: "numeric" }).format(date);
  }

  function readingTime(post: BlogArticle) {
    const words = post.paragraphs.join(" ").split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.ceil(words / 190));
  }

  return (
    <>
      <section aria-labelledby="news-page-title" className="news-hero">
        <div className="page-shell news-hero-content" data-reveal>
          <p className="eyebrow"><span className="eyebrow-mark" />Notícias Softhard</p>
          <h1 id="news-page-title">Histórias que <span>põem marcas em movimento.</span></h1>
          <p className="news-hero-description">Ideias, reportagens e bastidores da comunicação que aproxima empresas e pessoas.</p>
        </div>
        <div className="page-shell news-highlight-layout">
          {featuredPost ? (
            <article className="news-featured" aria-label="Post em destaque">
              <a className="news-featured-visual" href={articlePath(featuredPost)} aria-label={`Ler: ${featuredPost.title}`}>
                <img src={featuredPost.image} alt={featuredPost.imageAlt} fetchPriority="high" />
                {featuredPost.mediaUrl && <span className="news-media-badge"><Play aria-hidden="true" size={13} fill="currentColor" /> Vídeo</span>}
              </a>
              <div className="news-featured-copy">
                <div className="news-featured-meta"><span>{featuredPost.category}</span><span>{formatPublishedDate(featuredPost.publishedAt)}</span></div>
                <h2><a href={articlePath(featuredPost)}>{featuredPost.title}</a></h2>
                <p>{featuredPost.excerpt}</p>
                <ArticleReadMore post={featuredPost} />
              </div>
            </article>
          ) : (
            <div className="news-featured-empty"><span>SOFTHARD / EDITORIAL</span><strong>{loading ? "A preparar os destaques." : "Ideias com impacto."}</strong></div>
          )}
          <aside aria-label="Outros posts em destaque" className="news-featured-list">
            <div className="news-featured-list-heading"><h2>Destaques</h2><span>{featuredList.length.toString().padStart(2, "0")}</span></div>
            {featuredList.length ? featuredList.map((post) => (
              <article className="news-featured-list-item" key={post.id ?? post.title}>
                <p>{post.category}</p>
                <h3><a href={articlePath(post)}>{post.title}</a></h3>
                <p className="news-featured-list-excerpt">{post.excerpt}</p>
              </article>
            )) : <p className="news-featured-list-empty">Mais histórias da Softhard serão destacadas aqui.</p>}
          </aside>
        </div>
      </section>
      <section aria-labelledby="news-articles-title" className="page-shell inner-section blog-section" id="news-articles">
        <div className="blog-category-heading"><div><p className="section-kicker">IDEIAS E PERSPECTIVAS</p><h2 className="section-heading" id="news-articles-title">Categorias</h2></div><span>{posts.length} {posts.length === 1 ? "publicação" : "publicações"}</span></div>
        <div aria-label="Filtrar artigos por tema" className="blog-filters" role="group">
          {categories.map((category) => (
            <button aria-pressed={activeCategory === category} className={activeCategory === category ? "is-active" : ""} key={category} onClick={() => { setActiveCategory(category); setVisibleCount(6); }} type="button">
              {category}
            </button>
          ))}
        </div>
        {loading && <p className="blog-load-message" role="status">A carregar publicações…</p>}
        {!loading && loadMessage && <p className={`blog-load-message${showingDemo ? " is-demo" : ""}`} role="status">{loadMessage}</p>}
        <div className="blog-recent-heading"><h3>Publicações recentes</h3><span>O que estamos a criar e a pensar</span></div>
        {latestPosts.length > 0 ? (
          <div aria-live="polite" className="blog-grid">
            {latestPosts.map((post) => (
              <article className="blog-card" key={post.id ?? post.title}>
                <div className="blog-card-art">
                  <img alt={post.imageAlt} decoding="async" loading="lazy" src={post.image} />
                  {post.mediaUrl && <span className="blog-card-video"><Play aria-hidden="true" size={12} fill="currentColor" /> Vídeo</span>}
                </div>
                <div className="blog-card-content">
                  <div className="blog-card-meta"><p className="section-kicker">{post.category}</p><span>{formatPublishedDate(post.publishedAt)}</span></div>
                  <h3>{post.title}</h3>
                  <p className="blog-card-excerpt">{post.excerpt}</p>
                  <div className="blog-card-bottom"><span><Clock3 aria-hidden="true" size={14} /> {readingTime(post)} min de leitura</span><ArticleReadMore post={post} /></div>
                </div>
              </article>
            ))}
          </div>
        ) : !loading && !featuredPost ? (
          <div className="blog-empty-state">As próximas histórias da Softhard serão publicadas aqui.</div>
        ) : null}
        {hasMorePosts && <button className="blog-load-more" onClick={() => setVisibleCount((count) => count + 6)} type="button">Carregar mais publicações <ArrowDown aria-hidden="true" size={16} /></button>}
      </section>
      <section className="inner-band">
        <div className="page-shell inner-band-layout" data-reveal>
          <h2>Tem uma ideia para partilhar connosco?</h2>
          <PageLink href="/contactos/">Vamos conversar</PageLink>
        </div>
      </section>
    </>
  );
}
function BlogPostPage({ slug }: { slug: string }) {
  const [article, setArticle] = useState<BlogArticle | null>(null);
  const [related, setRelated] = useState<BlogArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const demoArticle = import.meta.env.DEV ? blogPosts.find((post) => post.slug === slug) : undefined;
    if (demoArticle) {
      setArticle(demoArticle);
      setRelated(blogPosts.filter((post) => post.slug !== slug));
      setLoading(false);
      setError(false);
      return () => controller.abort();
    }

    setLoading(true);
    setError(false);
    getPublicPost(slug, controller.signal)
      .then((post) => setArticle(articleFromApi(post)))
      .catch(() => { if (!controller.signal.aborted) { setArticle(null); setError(true); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    getPublicPosts(controller.signal)
      .then((posts) => setRelated(posts.map(articleFromApi).filter((post) => post.slug !== slug)))
      .catch(() => undefined);

    return () => controller.abort();
  }, [slug]);

  useEffect(() => {
    if (!article) return;
    const title = article.seo?.metaTitle || `${article.title} | Notícias Softhard`;
    const description = article.seo?.metaDescription || article.excerpt || article.paragraphs.join(" ").slice(0, 180);
    const canonicalUrl = `https://website-softhard.vercel.app/noticias/${encodeURIComponent(article.slug || slug)}/`;
    document.title = title;
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
    const descriptionMeta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (descriptionMeta) descriptionMeta.content = description;
    const ogTitle = document.querySelector<HTMLMetaElement>('meta[property="og:title"]');
    if (ogTitle) ogTitle.content = title;
    const ogDescription = document.querySelector<HTMLMetaElement>('meta[property="og:description"]');
    if (ogDescription) ogDescription.content = description;
    const ogImage = document.querySelector<HTMLMetaElement>('meta[property="og:image"]');
    if (ogImage) ogImage.content = new URL(article.image, window.location.origin).toString();
    const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (ogUrl) ogUrl.content = canonicalUrl;
    const twitterTitle = document.querySelector<HTMLMetaElement>('meta[name="twitter:title"]');
    if (twitterTitle) twitterTitle.content = title;
    const twitterDescription = document.querySelector<HTMLMetaElement>('meta[name="twitter:description"]');
    if (twitterDescription) twitterDescription.content = description;
  }, [article]);

  useEffect(() => {
    if (!article || article.slug !== slug) return;
    trackEvent("view_article", { article_slug: article.slug || slug });
  }, [article, slug]);

  function formatDate(value?: string | null) {
    if (!value) return "Data não indicada";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Data não indicada" : new Intl.DateTimeFormat("pt-AO", { day: "2-digit", month: "long", year: "numeric" }).format(date);
  }

  const readingMinutes = article ? Math.max(1, Math.ceil(article.paragraphs.join(" ").split(/\s+/).filter(Boolean).length / 190)) : 1;

  return (
    <section className="blog-detail-page">
      <div className="page-shell blog-detail-shell">
        <a className="blog-detail-back" href="/noticias/"><ChevronLeft aria-hidden="true" size={17} /> Voltar às notícias</a>
        {loading ? (
          <p className="blog-detail-message" role="status">A carregar artigo…</p>
        ) : !article ? (
          <section className="blog-detail-missing"><p className="section-kicker">NOTÍCIAS SOFTHARD</p><h1>{error ? "Este artigo não está disponível." : "Artigo não encontrado."}</h1><p>A notícia pode ter sido removida ou ainda não foi publicada.</p><a className="blog-detail-return" href="/noticias/">Explorar notícias <ArrowUpRight aria-hidden="true" size={16} /></a></section>
        ) : (
          <>
            <header className="blog-detail-heading">
              <p className="section-kicker"><span>{article.category}</span></p>
              <h1>{article.title}</h1>
              <p className="blog-detail-excerpt">{article.excerpt}</p>
              <div className="blog-detail-byline"><span>{article.author || "Softhard"}</span><i aria-hidden="true" /><span>{formatDate(article.publishedAt)}</span><i aria-hidden="true" /><span>{readingMinutes} min de leitura</span></div>
            </header>
            <figure className="blog-detail-cover"><img src={article.image} alt={article.imageAlt || article.title} fetchPriority="high" /></figure>
            <div className="blog-detail-layout">
              <article className="blog-detail-body">
                {article.mediaUrl && <BlogVideo title={article.title} url={article.mediaUrl} />}
                {article.paragraphs.map((paragraph, index) => <p key={`${index}-${paragraph.slice(0, 24)}`}>{paragraph}</p>)}
                {article.images?.map((image) => <figure className="blog-article-image" key={image.src}><img src={image.src} alt={image.alt || article.title} loading="lazy" decoding="async" /></figure>)}
              </article>
              <aside className="blog-detail-aside"><span className="section-kicker">SOFTHARD / NOTÍCIAS</span><p>Ideias, experiências e histórias de comunicação partilhadas pela nossa equipa.</p><a href="/contactos/">Fale connosco <ArrowUpRight aria-hidden="true" size={15} /></a></aside>
            </div>
            {related.length > 0 && <section className="blog-related"><div className="blog-related-heading"><p className="section-kicker">CONTINUE A LER</p><h2>Mais notícias da Softhard.</h2></div><div className="blog-related-grid">{related.slice(0, 3).map((post) => <a className="blog-related-card" href={articlePath(post)} key={post.slug ?? post.title}><img src={post.image} alt="" loading="lazy" /><span>{post.category}</span><h3>{post.title}</h3><ArrowUpRight aria-hidden="true" size={17} /></a>)}</div></section>}
          </>
        )}
      </div>
    </section>
  );
}

function TalentsPage({
  talentAreas,
  contactEmail,
}: {
  talentAreas: TalentArea[];
  contactEmail: string;
}) {
  return (
    <>
      <PageIntro
        eyebrow="Talentos"
        title="Boas ideias começam"
        highlight="com pessoas."
        description="Explore as áreas profissionais da Softhard e apresente a sua candidatura espontânea à equipa."
      />
      <section className="inner-values-section">
        <div className="page-shell">
          <div className="inner-section-heading" data-reveal>
            <p className="section-kicker section-kicker-light">
              <span>01</span> / ÁREAS PROFISSIONAIS
            </p>
            <h2 className="section-heading">
              Há espaço para diferentes <span>talentos.</span>
            </h2>
          </div>
          <div className="inner-values-grid">
            {talentAreas.map(({ title, text }, index) => (
              <article className="inner-value-card" data-reveal key={title}>
                <span className="inner-card-number">
                  0{index + 1} / TALENTOS
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="page-shell inner-section lead-contact-section talents-application-section">
        <div className="inner-section-heading" data-reveal>
          <p className="section-kicker">
            <span>02</span> / CANDIDATURA ESPONTÂNEA
          </p>
          <h2 className="section-heading">
            Vamos conhecer <span>o seu talento.</span>
          </h2>
          <p className="section-intro">
            Conte-nos sobre si, escolha a área em que gostaria de colaborar e
            partilhe um link para o seu portfólio ou perfil profissional, se
            tiver.
          </p>
        </div>
        <TalentsApplicationForm interests={talentAreas.map(({ title }) => title)} contactEmail={contactEmail} />
      </section>
    </>
  );
}

function TalentsApplicationForm({ interests, contactEmail }: { interests: string[]; contactEmail: string }) {
  const [submissionState, setSubmissionState] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [submissionMessage, setSubmissionMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setSubmissionState("sending");
    setSubmissionMessage("A preparar e enviar a candidatura…");
    try {
      const selectedResume = fields.get("resume");
      const resume = selectedResume instanceof File && selectedResume.size > 0
        ? await prepareResumeFile(selectedResume)
        : undefined;
      const created = await submitApplication({
        name: String(fields.get("name") ?? ""),
        email: String(fields.get("email") ?? ""),
        phone: String(fields.get("phone") ?? ""),
        interest: String(fields.get("interest") ?? ""),
        portfolio: String(fields.get("portfolio") ?? ""),
        message: String(fields.get("message") ?? ""),
        website: String(fields.get("website") ?? ""),
        ...(resume ? { resume: { filename: resume.name, base64: await resumeToBase64(resume) } } : {}),
      });
      if (created) trackEvent("submit_application", { form_name: "talent_application" });
      form.reset();
      setSubmissionState("success");
      setSubmissionMessage("Candidatura recebida. A equipa Softhard entrará em contacto consigo.");
    } catch (error) {
      setSubmissionState("error");
      setSubmissionMessage(error instanceof Error ? error.message : "Não foi possível enviar agora. Tente novamente.");
    }
  }

  return (
    <form aria-busy={submissionState === "sending"} className="lead-form" onSubmit={handleSubmit}>
      <label aria-hidden="true" className="lead-honeypot">
        Website
        <input autoComplete="off" name="website" tabIndex={-1} />
      </label>
      <div className="lead-form-grid">
        <label>
          Nome completo
          <input autoComplete="name" name="name" required />
        </label>
        <label>
          E-mail
          <input
            autoComplete="email"
            name="email"
            required
            type="email"
          />
        </label>
        <label>
          Telefone (opcional)
          <input autoComplete="tel" name="phone" type="tel" />
        </label>
        <label>
          Área de interesse
          <select defaultValue="" name="interest" required>
            <option disabled value="">
              Seleccione uma área
            </option>
            {interests.map((interest) => <option key={interest}>{interest}</option>)}
            <option>Candidatura espontânea</option>
          </select>
        </label>
        <label className="lead-form-wide">
          Portfólio, LinkedIn ou outro link (opcional)
          <input
            autoComplete="url"
            name="portfolio"
            placeholder="https://"
            type="url"
          />
        </label>
        <label className="lead-form-wide">
          Apresentação
          <textarea
            name="message"
            required
            rows={4}
            placeholder="Conte-nos sobre a sua experiência e motivação."
          />
        </label>
        <label className="lead-form-wide">
          CV (PDF, DOC ou DOCX; até 2 MB)
          <input
            accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            name="resume"
            type="file"
          />
          <span className="lead-form-help">
            Opcional. Ficheiros maiores são optimizados localmente; o CV é guardado de forma privada e só fica acessível à equipa autorizada.
          </span>
        </label>
      </div>
      <div className="lead-form-footer">
        <p
          aria-live="polite"
          className={`lead-form-status${submissionState === "error" ? " is-error" : ""}`}
          role={submissionState === "error" ? "alert" : "status"}
        >
          {submissionMessage || "Envie a sua candidatura espontânea para a equipa Softhard."}
          {submissionState === "error" && <> <a href={`mailto:${contactEmail}`}>{contactEmail}</a></>}
        </p>
        <button disabled={submissionState === "sending"} type="submit">
          {submissionState === "sending" ? "A enviar…" : "Enviar candidatura"} <ArrowRight aria-hidden="true" size={17} />
        </button>
      </div>
    </form>
  );
}

function ContactsPage({ contactEmail, services }: { contactEmail: string; services: ServiceItem[] }) {
  return (
    <>
      <PageIntro
        eyebrow="Contactos"
        title="Vamos conhecer"
        highlight="o seu desafio."
        description="Partilhe o que pretende alcançar e indique como podemos entrar em contacto."
      />
      <section className="page-shell inner-section lead-contact-section">
        <div className="inner-section-heading" data-reveal>
          <p className="section-kicker">
            <span>01</span> / FALE CONNOSCO
          </p>
          <h2 className="section-heading">
            Uma boa conversa começa <span>com contexto.</span>
          </h2>
          <p className="section-intro">
            Conte-nos sobre a sua organização, o tema que procura e os
            resultados que pretende alcançar.
          </p>
        </div>
        <LeadCaptureForm contactEmail={contactEmail} services={services} />
      </section>
    </>
  );
}

export default function ContentPages({
  route,
  services = serviceItems,
  projects = portfolioItems,
  clients = clientNames,
  talentAreas = defaultTalentAreas,
  sitePages = defaultSitePages,
  contactEmail = "softhard@dcinvestimentos.com",
  contentLoaded = false,
}: {
  route: AppRoute;
  services?: ServiceItem[];
  projects?: PortfolioItem[];
  clients?: string[];
  talentAreas?: TalentArea[];
  sitePages?: SitePagesContent;
  contactEmail?: string;
  contentLoaded?: boolean;
}) {
  if (isBlogPostRoute(route)) {
    return <BlogPostPage slug={route.slice("/noticias/".length)} />;
  }
  if (route.startsWith("/servicos/")) {
    const exists = services.some((service) => route === `/servicos/${service.slug}`);
    if (!exists) return contentLoaded ? <NotFoundPage /> : <div aria-busy="true" className="page-shell py-20 text-sm text-zinc-500">A carregar conteúdo...</div>;
    return <ServiceDetailPage route={route} services={services} />;
  }
  if (route.startsWith("/portfolio/")) {
    const exists = projects.some((project) => route === `/portfolio/${project.slug}`);
    if (!exists) return contentLoaded ? <NotFoundPage /> : <div aria-busy="true" className="page-shell py-20 text-sm text-zinc-500">A carregar conteúdo...</div>;
    return <ProjectDetailPage route={route} projects={projects} />;
  }

  switch (route) {
    case "/sobre":
      return <AboutPage content={sitePages.about} />;
    case "/servicos":
      return <ServicesPage services={services} />;
    case "/productos":
      return <ProductsPage content={sitePages.products} product={sitePages.homepage.product} />;
    case "/portfolio":
      return <PortfolioPage projects={projects} clients={clients} />;
    case "/noticias":
      return <NewsPage />;
    case "/talentos":
      return <TalentsPage talentAreas={talentAreas} contactEmail={contactEmail} />;
    case "/contactos":
      return <ContactsPage contactEmail={contactEmail} services={services} />;
    default:
      return null;
  }
}

export function NotFoundPage() {
  return (
    <section
      aria-labelledby="not-found-title"
      className="not-found-page"
    >
      <div className="page-shell not-found-layout">
        <div className="not-found-copy" data-reveal>
          <p className="section-kicker">
            <span>404</span> / P?GINA N?O ENCONTRADA
          </p>
          <h1 id="not-found-title" tabIndex={-1}>
            Este caminho não leva a <span>nenhuma página.</span>
          </h1>
          <p>
            O endereço pode estar errado ou a página já não existe. Vamos
            ajudar a encontrar o próximo passo.
          </p>
          <div className="not-found-actions">
            <PageLink href="/">Voltar à página inicial</PageLink>
            <a className="not-found-secondary" href="/portfolio/">
              Explorar o portfólio
              <ArrowUpRight aria-hidden="true" size={17} />
            </a>
          </div>
        </div>
        <div aria-hidden="true" className="not-found-art" data-reveal>
          <span className="not-found-orbit not-found-orbit-one" />
          <span className="not-found-orbit not-found-orbit-two" />
          <span className="not-found-art-number">404</span>
          <div className="not-found-compass">
            <Compass size={64} strokeWidth={1.2} />
          </div>
          <span className="not-found-coordinate">LUANDA · ANGOLA</span>
        </div>
      </div>
    </section>
  );
}
