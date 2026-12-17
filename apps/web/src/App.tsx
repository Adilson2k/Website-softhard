import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent,
} from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BriefcaseBusiness,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Instagram,
  Mail,
  MapPin,
  Menu,
  MoveHorizontal,
  Newspaper,
  Pause,
  Package,
  Phone,
  Play,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { trackEvent, trackPageView } from "./lib/analytics";
import ContentPages, {
  LeadCaptureForm,
  NotFoundPage,
  clientLogos,
  clientNames,
  defaultSiteSettings,
  portfolioItems,
  ProductSpotlight,
  ServiceCards,
  serviceItems,
} from "./ContentPages";
import TeamPreview from "./TeamPreview";
import { getPublicSiteContent, type PublicSiteContent } from "./lib/api";
import { defaultSitePages } from "../../shared/site-defaults";
import {
  normalizePageRoute,
  notFoundRoute,
  getPageMetadata,
  isContentDetailRoute,
  isBlogPostRoute,
  pageRoutes,
  type AppRoute,
  type PageRoute,
} from "./routes";

const navigation = [
  { label: "Sobre nós", href: "/sobre/" },
  { label: "Serviços", href: "/servicos/" },
  { label: "Portfólio", href: "/portfolio/" },
  { label: "Notícias", href: "/noticias/" },
  { label: "Talentos", href: "/talentos/" },
  { label: "Contactos", href: "/contactos/" },
];

const highlightIcons = [Cpu, Package, ArrowUpRight];

function SiteFooter({
  isHome,
  settings,
}: {
  isHome: boolean;
  settings: PublicSiteContent["settings"];
}) {
  const email = settings?.email ?? defaultSiteSettings.email;
  const phone = settings?.phone ?? defaultSiteSettings.phone;
  const city = settings ? settings.city : defaultSiteSettings.city;
  const footerDescription = settings?.footerDescription ?? defaultSiteSettings.footerDescription;
  return (
    <footer className="site-footer">
      <div className="page-shell footer-main">
        <div className="footer-about">
          <a aria-label="Softhard — página inicial" className="footer-brand" href="/">
            <img alt="Softhard" className="brand-logo" src="/logo-softhard.png" />
            <span className="brand-tagline">CRESCIMENTO DIGITAL &amp; CORPORATIVO</span>
          </a>
          <p>{footerDescription}</p>
          {(city || settings?.address) && <span className="footer-location"><MapPin aria-hidden="true" size={15} /> {[settings?.address, city].filter(Boolean).join(", ")}</span>}
        </div>

        <nav aria-label="Navegação do rodapé" className="footer-column">
          <h2>Explore</h2>
          {[
            { label: "Sobre nós", href: "/sobre/" },
            { label: "Serviços", href: "/servicos/" },
            { label: "Portfólio", href: "/portfolio/" },
            { label: "Notícias", href: "/noticias/" },
            { label: "Talentos", href: "/talentos/" },
          ].map((item) => <a href={item.href} key={item.href}>{item.label}</a>)}
        </nav>

        <nav aria-label="Serviços Softhard" className="footer-column">
          <h2>O que fazemos</h2>
          <a href="/servicos/">Marketing corporativo</a>
          <a href="/servicos/">Estratégia digital</a>
          <a href="/servicos/">Cobertura de eventos</a>
          <a href="/servicos/">Produção audiovisual</a>
          <a href="/productos/">OPS para restauração</a>
        </nav>

        <div className="footer-column footer-contact">
          <h2>Fale connosco</h2>
          <a href={`mailto:${email}`}><Mail aria-hidden="true" size={16} /> {email}</a>
          <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}><Phone aria-hidden="true" size={16} /> {phone}</a>
          {settings?.instagram && <a href={settings.instagram} rel="noopener noreferrer" target="_blank"><Instagram aria-hidden="true" size={16} /> Instagram</a>}
          <a className="footer-contact-cta" href="/contactos/">Contactos e pedidos <ArrowUpRight aria-hidden="true" size={16} /></a>
        </div>
      </div>
      <div className="page-shell footer-bottom">
        <p>© {new Date().getFullYear()} Softhard. Todos os direitos reservados.</p>
        <span>Crescimento Digital &amp; Corporativo</span>
        {isHome ? <a className="back-to-top" href="#inicio">Voltar ao topo <ArrowUpRight aria-hidden="true" size={16} /></a> : <a className="back-to-top" href="/">Página inicial <ArrowUpRight aria-hidden="true" size={16} /></a>}
      </div>
    </footer>
  );
}

function App({ initialPath }: { initialPath?: string } = {}) {
  const [pathname, setPathname] = useState<AppRoute>(() =>
    normalizePageRoute(
      initialPath ??
        (typeof window === "undefined" ? "/" : window.location.pathname),
    ),
  );
  const isHome = pathname === "/";
  const [menuOpen, setMenuOpen] = useState(false);
  const [heroSlideIndex, setHeroSlideIndex] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [portfolioIndex, setPortfolioIndex] = useState(0);
  const portfolioTrackRef = useRef<HTMLDivElement>(null);
  const portfolioDragRef = useRef({
    pointerId: -1,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });
  const suppressPortfolioClickRef = useRef(false);
  const hasMountedRef = useRef(false);
  const [siteContent, setSiteContent] = useState<PublicSiteContent | null>(null);
  const [siteContentLoaded, setSiteContentLoaded] = useState(false);
  const homeServices = siteContent?.managed.services ? siteContent.services : serviceItems;
  const homePortfolioItems = siteContent?.managed.portfolio ? siteContent.portfolioProjects : portfolioItems;
  const homeClientLogos = siteContent?.managed.clients
    ? siteContent.clients.map(({ name, image }) => ({ name, image }))
    : clientLogos;
  const pageClients = siteContent?.managed.clients ? siteContent.clients.map(({ name }) => name) : clientNames;
  const pageTalentAreas = siteContent?.managed.talentAreas ? siteContent.talentAreas : undefined;
  const sitePages = siteContent?.managed.pages && siteContent.pages ? siteContent.pages : defaultSitePages;
  const homePage = sitePages.homepage;
  const heroSlides = homePage.heroSlides;
  const contactEmail = siteContent?.settings?.email ?? "softhard@dcinvestimentos.com";
  const contentDetailExists = !isContentDetailRoute(pathname) || (pathname.startsWith("/servicos/")
    ? homeServices.some((service) => pathname === `/servicos/${service.slug}`)
    : homePortfolioItems.some((project) => pathname === `/portfolio/${project.slug}`));
  const isNotFound = pathname === notFoundRoute || (siteContentLoaded && !contentDetailExists);
  const activeHeroSlide = heroSlides[heroSlideIndex % heroSlides.length];

  useEffect(() => {
    const controller = new AbortController();
    void getPublicSiteContent(controller.signal)
      .then(setSiteContent)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          console.error("Could not load dynamic website content; static content remains active.", error);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setSiteContentLoaded(true);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    setPortfolioIndex(0);
    portfolioTrackRef.current?.scrollTo({ left: 0 });
  }, [homePortfolioItems.length]);

  useEffect(() => {
    setHeroSlideIndex((index) => index % heroSlides.length);
  }, [heroSlides.length]);

  useEffect(() => {
    if (
      !isHome ||
      heroPaused ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setHeroSlideIndex((index) => (index + 1) % heroSlides.length);
    }, 6500);

    return () => window.clearInterval(timer);
  }, [heroPaused, heroSlides.length, isHome]);

  useEffect(() => {
    const revealItems = Array.from(
      document.querySelectorAll<HTMLElement>("[data-reveal]"),
    );

    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !("IntersectionObserver" in window)
    ) {
      revealItems.forEach((item) => item.classList.add("is-visible"));
      return;
    }

    document.documentElement.classList.add("motion-ready");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -32px 0px" },
    );

    revealItems.forEach((item) => observer.observe(item));

    return () => {
      observer.disconnect();
      document.documentElement.classList.remove("motion-ready");
    };
  }, [pathname]);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(normalizePageRoute(window.location.pathname));
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    const service = pathname.startsWith("/servicos/")
      ? homeServices.find((item) => pathname === `/servicos/${item.slug}`)
      : undefined;
    const project = pathname.startsWith("/portfolio/")
      ? homePortfolioItems.find((item) => pathname === `/portfolio/${item.slug}`)
      : undefined;
    const metadata = isNotFound
      ? getPageMetadata(notFoundRoute)
      : service
        ? { title: `${service.title} | Serviços SOFTHARD`, description: service.description }
        : project
          ? { title: `${project.title} | Portfólio SOFTHARD`, description: project.summary }
          : getPageMetadata(pathname);
    document.title = metadata.title;
    const description = document.querySelector<HTMLMetaElement>(
      'meta[name="description"]',
    );
    if (description) description.content = metadata.description;
    const robots = document.querySelector<HTMLMetaElement>(
      'meta[name="robots"]',
    );
    if (robots) {
      robots.content = isNotFound ? "noindex, follow" : "index, follow, max-image-preview:large";
    }
    const siteUrl = "https://website-softhard.vercel.app";
    const canonicalUrl = `${siteUrl}${pathname === "/" ? "/" : `/${pathname.replace(/^\/|\/$/g, "")}/`}`;
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
    const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (ogUrl) ogUrl.content = canonicalUrl;

    if (hasMountedRef.current) {
      document
        .querySelector<HTMLElement>("#conteudo h1")
        ?.focus({ preventScroll: true });
    } else {
      hasMountedRef.current = true;
    }
  }, [homePortfolioItems, homeServices, isNotFound, pathname]);

  useEffect(() => {
    trackPageView(pathname);
  }, [pathname]);

  useEffect(() => {
    const handleContactLinkClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>('a[href^="tel:"], a[href^="mailto:"]');
      if (!link) return;
      trackEvent("contact_link_click", {
        method: link.protocol === "tel:" ? "phone" : "email",
      });
    };

    document.addEventListener("click", handleContactLinkClick);
    return () => document.removeEventListener("click", handleContactLinkClick);
  }, []);

  function closeMenu() {
    setMenuOpen(false);
  }

  function handleInternalNavigation(event: ReactMouseEvent<HTMLDivElement>) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const target = event.target;
    if (!(target instanceof Element)) return;

    const link = target.closest<HTMLAnchorElement>("a[href]");
    if (
      !link ||
      link.target === "_blank" ||
      link.hasAttribute("download")
    ) {
      return;
    }

    const destination = new URL(link.href, window.location.href);
    if (destination.origin !== window.location.origin) return;

    if (destination.hash && destination.pathname === window.location.pathname) {
      return;
    }

    const destinationPath = destination.pathname.replace(/\/+$/, "") || "/";
    if (!pageRoutes.includes(destinationPath as PageRoute) && !isBlogPostRoute(destinationPath)) return;
    const nextPath = normalizePageRoute(destinationPath);

    event.preventDefault();
    const urlPath =
      nextPath === "/" ? "/" : `${nextPath}/${destination.search}${destination.hash}`;
    window.history.pushState({}, "", urlPath);
    const viewTransitionDocument = document as Document & {
      startViewTransition?: (callback: () => void) => unknown;
    };
    if (viewTransitionDocument.startViewTransition) {
      viewTransitionDocument.startViewTransition(() => setPathname(nextPath));
    } else {
      setPathname(nextPath);
    }
    setMenuOpen(false);

    if (destination.hash) {
      window.setTimeout(() => {
        document
          .getElementById(destination.hash.slice(1))
          ?.scrollIntoView({ behavior: "smooth" });
      }, 0);
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function updatePortfolioIndex() {
    const track = portfolioTrackRef.current;
    if (!track) return;

    const trackLeft = track.getBoundingClientRect().left;
    const cards = Array.from(
      track.querySelectorAll<HTMLElement>("[data-portfolio-card]"),
    );
    const activeIndex = cards.reduce(
      (closestIndex, card, index) => {
        const distance = Math.abs(card.getBoundingClientRect().left - trackLeft);
        return distance < closestIndex.distance
          ? { index, distance }
          : closestIndex;
      },
      { index: 0, distance: Number.POSITIVE_INFINITY },
    ).index;

    setPortfolioIndex(activeIndex);
  }

  function scrollToPortfolioItem(index: number) {
    const card = portfolioTrackRef.current?.querySelectorAll<HTMLElement>(
      "[data-portfolio-card]",
    )[index];
    card?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
  }

  function scrollPortfolio(direction: -1 | 1) {
    const track = portfolioTrackRef.current;
    const card = track?.querySelector<HTMLElement>("[data-portfolio-card]");
    if (!track || !card) return;

    track.scrollBy({
      left: direction * (card.getBoundingClientRect().width + 16),
      behavior: "smooth",
    });
  }

  function handlePortfolioPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || event.button !== 0) return;

    const track = portfolioTrackRef.current;
    if (!track) return;

    portfolioDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: track.scrollLeft,
      moved: false,
    };
    track.classList.add("is-dragging");
    track.setPointerCapture(event.pointerId);
  }

  function handlePortfolioPointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = portfolioDragRef.current;
    const track = portfolioTrackRef.current;
    if (!track || drag.pointerId !== event.pointerId) return;

    const delta = event.clientX - drag.startX;
    if (Math.abs(delta) > 5) drag.moved = true;
    if (drag.moved) track.scrollLeft = drag.startScrollLeft - delta;
  }

  function handlePortfolioPointerUp(event: PointerEvent<HTMLDivElement>) {
    const drag = portfolioDragRef.current;
    const track = portfolioTrackRef.current;
    if (!track || drag.pointerId !== event.pointerId) return;

    suppressPortfolioClickRef.current = drag.moved;
    portfolioDragRef.current.pointerId = -1;
    track.classList.remove("is-dragging");

    if (track.hasPointerCapture(event.pointerId)) {
      track.releasePointerCapture(event.pointerId);
    }

    window.setTimeout(() => {
      suppressPortfolioClickRef.current = false;
    }, 0);
  }

  function handlePortfolioClickCapture(event: ReactMouseEvent<HTMLDivElement>) {
    if (!suppressPortfolioClickRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    suppressPortfolioClickRef.current = false;
  }

  return (
    <div className="app-shell" onClick={handleInternalNavigation}>
      <svg
        aria-hidden="true"
        className="logo-filter-defs"
        focusable="false"
        width="0"
        height="0"
      >
        <defs>
          <filter
            colorInterpolationFilters="sRGB"
            id="logo-black-to-transparent"
          >
            <feColorMatrix
              type="matrix"
              values="1 0 0 0 0
                0 1 0 0 0
                0 0 1 0 0
                1 1 1 0 0"
            />
          </filter>
        </defs>
      </svg>
      <a className="skip-link" href="#conteudo">
        Saltar para o conteúdo
      </a>
      <header className="site-header">
        <nav
          aria-label="Navegação principal"
          className="site-nav page-shell"
        >
          <a
            aria-label="Softhard — página inicial"
            className="brand-lockup"
            href="/"
            onClick={closeMenu}
          >
            <img alt="" className="brand-logo" src="/logo-softhard.png" />
            <span className="brand-tagline">
              MARKETING CORPORATIVO &amp; ESTRATÉGIA DIGITAL
            </span>
          </a>

          <button
            aria-controls="primary-navigation"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
            className="menu-toggle"
            onClick={() => setMenuOpen((open) => !open)}
            type="button"
          >
            {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>

          <div
            className={`nav-content${menuOpen ? " nav-content-open" : ""}`}
            id="primary-navigation"
          >
            <ul className="nav-links">
              {navigation.map((item) => (
                <li key={item.href}>
                  <a
                    aria-current={
                      pathname === normalizePageRoute(item.href) ||
                      pathname.startsWith(
                        `${normalizePageRoute(item.href)}/`,
                      )
                        ? "page"
                        : undefined
                    }
                    href={item.href}
                    onClick={closeMenu}
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
            <a className="nav-ops-cta" href="/#productos" onClick={closeMenu}>
              Conheça o OPS <ArrowUpRight aria-hidden="true" size={16} />
            </a>
          </div>
        </nav>
      </header>

      <main id="conteudo" tabIndex={-1}>
        {isNotFound ? (
          <NotFoundPage />
        ) : isHome ? (
          <>
        <section
          aria-labelledby="hero-title"
          className="hero-section"
          id="inicio"
        >
          <div aria-hidden="true" className="hero-slides">
            {heroSlides.map((slide, index) => (
              <img
                alt=""
                className={
                  index === heroSlideIndex
                    ? "hero-background hero-background-active"
                    : "hero-background"
                }
                decoding="async"
                draggable={false}
                fetchPriority={index === 0 ? "high" : "auto"}
                key={slide.image}
                loading="eager"
                src={slide.image}
              />
            ))}
          </div>
          <div className="hero-content page-shell">
            <div className="hero-copy hero-copy-enter" key={activeHeroSlide.image}>
              <p className="eyebrow">
                <span className="eyebrow-mark" />
                {activeHeroSlide.eyebrow}
              </p>
              <h1 id="hero-title" tabIndex={-1}>
                {activeHeroSlide.title}{" "}
                <span>{activeHeroSlide.highlight}</span>
              </h1>
              <p className="hero-description">
                {activeHeroSlide.description}
              </p>
              <div className="hero-actions">
                <Button asChild className="brand-button" size="lg">
                  <a href={activeHeroSlide.href}>
                    {activeHeroSlide.action}{" "}
                    <ArrowRight aria-hidden="true" size={18} />
                  </a>
                </Button>
                <a className="text-link" href="/sobre/">
                  Sobre a Softhard{" "}
                  <ArrowDown aria-hidden="true" size={16} />
                </a>
              </div>
              <p className="hero-note">
                Marketing corporativo <span>·</span> Estratégia digital{" "}
                <span>·</span> Inovação
              </p>
            </div>
            <div className="hero-meta">
              <div aria-hidden="true" className="hero-location">
                <span>SOFTHARD</span>
                <span className="hero-meta-divider" />
                <span>LUANDA, ANGOLA</span>
              </div>
              <div className="hero-carousel-controls">
                <div
                  aria-label="Escolher imagem do banner"
                  className="hero-carousel-pagination"
                  role="group"
                >
                  {heroSlides.map((slide, index) => (
                    <button
                      aria-label={`Mostrar imagem ${index + 1} de ${heroSlides.length}`}
                      aria-pressed={heroSlideIndex === index}
                      className={
                        heroSlideIndex === index
                          ? "hero-carousel-dot hero-carousel-dot-active"
                          : "hero-carousel-dot"
                      }
                      key={slide.image}
                      onClick={() => {
                        setHeroSlideIndex(index);
                        setHeroPaused(true);
                      }}
                      type="button"
                    />
                  ))}
                </div>
                <button
                  aria-label={
                    heroPaused
                      ? "Retomar rotação do banner"
                      : "Pausar rotação do banner"
                  }
                  aria-pressed={heroPaused}
                  className="hero-carousel-toggle"
                  onClick={() => setHeroPaused((paused) => !paused)}
                  type="button"
                >
                  {heroPaused ? (
                    <Play aria-hidden="true" size={16} />
                  ) : (
                    <Pause aria-hidden="true" size={16} />
                  )}
                </button>
              </div>
            </div>
          </div>
        </section>

        <section aria-label="Áreas em destaque" className="highlights-section">
          <div className="page-shell highlights-grid">
            {homePage.highlights.map(
              ({ number, title, description, href }, index) => {
                const Icon = highlightIcons[index % highlightIcons.length];
                return (
                <a
                  className="highlight-card"
                  data-reveal
                  href={href}
                  key={number}
                >
                  <div className="highlight-topline">
                    <span>{number}</span>
                    <Icon aria-hidden="true" size={20} strokeWidth={1.7} />
                  </div>
                  <h2>{title}</h2>
                  <p>{description}</p>
                  <span aria-hidden="true" className="highlight-arrow">
                    <ArrowUpRight size={18} />
                  </span>
                </a>
                );
              },
            )}
          </div>
        </section>

        <section
          aria-labelledby="about-title"
          className="about-section page-shell section-space"
          id="sobre"
        >
          <div className="section-kicker">
            <span>01</span> / {homePage.about.kicker}
          </div>
          <div className="about-grid" data-reveal>
            <h2 className="section-heading" id="about-title">
              {homePage.about.title}{" "}
              <span>{homePage.about.highlight}</span>
            </h2>
            <div className="about-copy">
              <p>{homePage.about.description}</p>
              <a className="text-link" href="/sobre/">
                {homePage.about.linkLabel}{" "}
                <ArrowRight aria-hidden="true" size={17} />
              </a>
            </div>
          </div>
          <div className="about-showcase" data-reveal>
            <img
              alt={homePage.about.showcaseAlt}
              decoding="async"
              loading="lazy"
              src={homePage.about.showcaseImage}
            />
            <div className="about-showcase-copy">
              <p className="section-kicker">{homePage.about.showcaseEyebrow}</p>
              <h3>{homePage.about.showcaseTitle}</h3>
              <p>{homePage.about.showcaseDescription}</p>
              <a className="text-link" href="/sobre/">
                {homePage.about.showcaseLinkLabel}{" "}
                <ArrowRight aria-hidden="true" size={17} />
              </a>
            </div>
          </div>
          <div className="about-ribbon">
            {homePage.about.ribbonItems.map((item, index) => (
              <Fragment key={`${index}-${item}`}>
                {index > 0 && <span aria-hidden="true" />}
                <span>{item}</span>
              </Fragment>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="clients-title"
          className="clients-section"
        >
          <div className="page-shell clients-heading" data-reveal>
            <p className="section-kicker">CLIENTES / PARCERIAS</p>
            <h2 className="section-heading" id="clients-title">
              Empresas que confiam em <span> nós.</span>
            </h2>
          </div>
          <div
            aria-label="Logótipos dos clientes e parceiros da SOFTHARD"
            className="client-marquee"
            role="region"
            tabIndex={0}
          >
            <div className="client-logo-track">
              {[false, true].map((isDuplicate) => (
                <ul
                  aria-hidden={isDuplicate}
                  className={`client-logo-group${isDuplicate ? " client-logo-group-duplicate" : ""}`}
                  key={isDuplicate ? "duplicate" : "original"}
                >
                  {homeClientLogos.map((logo) => (
                    <li className="client-logo-card" key={logo.name}>
                      {logo.image ? (
                        <img
                          alt={isDuplicate ? "" : logo.name}
                          className={`client-logo-image${"imageClass" in logo && logo.imageClass ? ` ${logo.imageClass}` : ""}`}
                          decoding="async"
                          loading="lazy"
                          src={logo.image}
                        />
                      ) : <span>{logo.name}</span>}
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          </div>
        </section>

        <TeamPreview items={siteContent?.managed.team ? siteContent.teamMembers : undefined} />

        <section
          aria-labelledby="services-title"
          className="services-section section-space"
          id="servicos"
        >
          <div className="page-shell">
            <div className="section-kicker section-kicker-light">
              <span>02</span> / O QUE FAZEMOS
            </div>
            <div className="services-heading-row">
              <div>
                <h2 className="section-heading" id="services-title">
                  Descruba as soluções que levamos{" "}
                  <span>ao mercado angolano.</span>
                </h2>
                <p className="section-intro">
                  Combinamos marketing, estratégia digital e tecnologia para
                  responder aos desafios das organizações.
                </p>
              </div>
              <a className="text-link text-link-light" href="/servicos/">
                Ver todos os serviços{" "}
                <ArrowUpRight aria-hidden="true" size={17} />
              </a>
            </div>
            <ServiceCards
              actionLabel="Saber mais"
              limit={3}
              services={homeServices}
            />
          </div>
        </section>

        <section
          aria-labelledby="products-title"
          className="products-section page-shell section-space"
          id="productos"
        >
          <div className="section-kicker">
            <span>{homePage.product.sectionNumber}</span> / {homePage.product.eyebrow}
          </div>
          <div className="products-intro">
            <h2 className="section-heading" id="products-title">
              {homePage.product.title} <span>{homePage.product.highlight}</span>
            </h2>
            <p className="section-intro">{homePage.product.description}</p>
          </div>
          <ProductSpotlight
            actionLabel={homePage.product.actionLabel}
            productTitle={homePage.product.spotlightTitle}
            description={
              <div className="product-spotlight-description">
                <h4>{homePage.product.headline}</h4>
                <p>{homePage.product.summary}</p>
                {homePage.product.details.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                <p><strong>{homePage.product.closing}</strong></p>
              </div>
            }
            href={homePage.product.href}
          />
        </section>

        <section
          aria-labelledby="portfolio-title"
          className="portfolio-section section-space"
          id="portfolio"
        >
          <div className="page-shell portfolio-inner">
            <div className="section-kicker">
              <span>04</span> / PORTFÓLIO
            </div>
            <div className="portfolio-heading">
              <div>
                <h2 className="section-heading" id="portfolio-title">
                  Experiências que mostram o que é <span>possível.</span>
                </h2>
                <p className="section-intro">
                  Uma selecção de trabalhos e experiências realizados pela
                  Softhard.
                </p>
              </div>
              <span className="portfolio-drag-hint">
                <MoveHorizontal aria-hidden="true" size={17} />
                Arraste para explorar
              </span>
            </div>
          </div>
          <div
            aria-label="Portfólio Softhard. Use as setas do teclado ou arraste para percorrer."
            aria-roledescription="carrossel"
            className="portfolio-track"
            onClickCapture={handlePortfolioClickCapture}
            onPointerCancel={handlePortfolioPointerUp}
            onPointerDown={handlePortfolioPointerDown}
            onPointerMove={handlePortfolioPointerMove}
            onPointerUp={handlePortfolioPointerUp}
            onScroll={updatePortfolioIndex}
            ref={portfolioTrackRef}
            role="region"
            tabIndex={0}
          >
            {homePortfolioItems.map((item, index) => (
              <figure
                className="portfolio-card"
                data-portfolio-card
                key={item.title}
              >
                <img
                  alt={item.alt}
                  className="portfolio-image"
                  decoding="async"
                  draggable={false}
                  loading={index === 0 ? "eager" : "lazy"}
                  onDragStart={(event) => event.preventDefault()}
                  src={item.image}
                />
                <figcaption className="portfolio-caption">
                  <div>
                    <span>{item.category}</span>
                    <h3>{item.title}</h3>
                  </div>
                  <a
                    aria-label={`Ver projecto ${item.title}`}
                    href={`/portfolio/${item.slug}/`}
                  >
                    <ArrowUpRight aria-hidden="true" size={24} />
                  </a>
                </figcaption>
              </figure>
            ))}
          </div>
          <div className="page-shell portfolio-controls">
            <p className="portfolio-count">
              {String(homePortfolioItems.length ? portfolioIndex + 1 : 0).padStart(2, "0")} /{" "}
              {String(homePortfolioItems.length).padStart(2, "0")}
            </p>
            <div className="portfolio-control-group">
              <div aria-label="Escolher trabalho" className="portfolio-pagination">
                {homePortfolioItems.map((item, index) => (
                  <button
                    aria-label={`Ver ${item.title}`}
                    aria-pressed={portfolioIndex === index}
                    className={
                      portfolioIndex === index
                        ? "portfolio-dot portfolio-dot-active"
                        : "portfolio-dot"
                    }
                    key={item.title}
                    onClick={() => scrollToPortfolioItem(index)}
                    type="button"
                  />
                ))}
              </div>
              <div className="portfolio-arrows">
                <button
                  aria-label="Trabalho anterior"
                  disabled={portfolioIndex === 0}
                  onClick={() => scrollPortfolio(-1)}
                  type="button"
                >
                  <ChevronLeft aria-hidden="true" size={19} />
                </button>
                <button
                  aria-label="Próximo trabalho"
                  disabled={portfolioIndex >= homePortfolioItems.length - 1}
                  onClick={() => scrollPortfolio(1)}
                  type="button"
                >
                  <ChevronRight aria-hidden="true" size={19} />
                </button>
              </div>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="news-title"
          className="news-section page-shell section-space"
          id="noticias"
        >
          <div className="section-kicker">
            <span>05</span> / NOTÍCIAS
          </div>
          <div className="news-content">
            <div className="news-icon">
              <Newspaper aria-hidden="true" size={26} strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="section-heading" id="news-title">
                Ideias, eventos e novidades <span>da SOFTHARD.</span>
              </h2>
              <p className="section-intro">
                Acompanhe eventos, actividades e temas relevantes para a
                comunidade SOFTHARD.
              </p>
            </div>
          </div>
          <article className="home-news-highlight" data-reveal>
            <img
              alt="Participantes reunidos num evento desportivo em Angola"
              decoding="async"
              loading="lazy"
              src="/odebrecht-corrida.jpg"
            />
            <div>
              <p className="section-kicker">ACTIVIDADES EM DESTAQUE</p>
              <h3>Ideias que também ganham vida em comunidade.</h3>
              <p>
                Veja registos de eventos e actividades apresentados pela
                SOFTHARD.
              </p>
            </div>
            <a href="/noticias/">
              Ver notícias <ArrowUpRight aria-hidden="true" size={17} />
            </a>
          </article>
        </section>

        <section
          aria-labelledby="talents-title"
          className="talents-section page-shell"
          id="talentos"
        >
          <div className="talents-panel">
            <div className="talents-icon">
              <BriefcaseBusiness
                aria-hidden="true"
                size={27}
                strokeWidth={1.5}
              />
            </div>
            <div className="talents-copy">
              <p className="section-kicker">TALENTOS</p>
              <h2 id="talents-title">
                O seu talento também pode fazer parte desta história.
              </h2>
              <p>
                Consulte oportunidades profissionais e saiba como apresentar
                uma candidatura espontânea.
              </p>
            </div>
            <a className="talents-link" href="/talentos/">
              Saiba mais <ArrowUpRight aria-hidden="true" size={18} />
            </a>
          </div>
        </section>

        <section
          aria-labelledby="contact-title"
          className="contact-section page-shell section-space"
          id="contactos"
        >
          <div className="contact-panel">
            <div className="section-kicker section-kicker-light">
              <span>06</span> / CONTACTOS
            </div>
            <div className="contact-layout">
              <div>
                <h2 id="contact-title">
                  Conte-nos sobre a sua <span>próxima ideia.</span>
                </h2>
                <p>
                  Partilhe o seu desafio. A equipa SOFTHARD irá conhecer o seu
                  contexto e o que pretende alcançar.
                </p>
              </div>
              <LeadCaptureForm contactEmail={contactEmail} services={homeServices} />
            </div>
            <span aria-hidden="true" className="contact-decoration">
              SOFTHARD
            </span>
          </div>
        </section>
          </>
        ) : (
          <ContentPages
            route={pathname}
            services={homeServices}
            projects={homePortfolioItems}
            clients={pageClients}
            talentAreas={pageTalentAreas}
            sitePages={sitePages}
            contactEmail={contactEmail}
            contentLoaded={siteContentLoaded}
          />
        )}
      </main>

      <SiteFooter isHome={isHome} settings={siteContent?.settings ?? null} />
    </div>
  );
}

export default App;
