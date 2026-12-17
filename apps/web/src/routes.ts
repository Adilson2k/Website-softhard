export const pageRoutes = [
  "/",
  "/sobre",
  "/servicos",
  "/servicos/estrategia-digital",
  "/servicos/marketing-corporativo",
  "/servicos/conteudo-e-criatividade",
  "/servicos/solucoes-tecnologicas",
  "/productos",
  "/portfolio",
  "/portfolio/acqua-eta",
  "/portfolio/visita-de-campo",
  "/portfolio/corrida-odebrecht",
  "/noticias",
  "/talentos",
  "/contactos",
] as const;

export type PageRoute = (typeof pageRoutes)[number];
export const notFoundRoute = "/404" as const;
export type BlogPostRoute = `/noticias/${string}`;
export type ServiceDetailRoute = `/servicos/${string}`;
export type PortfolioProjectRoute = `/portfolio/${string}`;
export type AppRoute = PageRoute | typeof notFoundRoute | BlogPostRoute | ServiceDetailRoute | PortfolioProjectRoute;

export const pageMetadata: Record<
  PageRoute | typeof notFoundRoute,
  { title: string; description: string }
> = {
  "/": {
    title: "SOFTHARD | Marketing corporativo e estratégia digital em Angola",
    description:
      "Conheça a SOFTHARD, empresa angolana de marketing corporativo e estratégia digital.",
  },
  "/sobre": {
    title: "Sobre nós | SOFTHARD Angola",
    description:
      "Conheça a SOFTHARD, empresa angolana de marketing corporativo e estratégia digital.",
  },
  "/servicos": {
    title: "Serviços | SOFTHARD Angola",
    description:
      "Explore os serviços de marketing corporativo, estratégia digital, comunicação e tecnologia da SOFTHARD.",
  },
  "/servicos/estrategia-digital": {
    title: "Estratégia digital | Serviços SOFTHARD",
    description:
      "Planeamento digital orientado por objectivos, canais e públicos para organizações em Angola.",
  },
  "/servicos/marketing-corporativo": {
    title: "Marketing corporativo | Serviços SOFTHARD",
    description:
      "Posicionamento, mensagens e comunicação integrada para reforçar a presença das organizações.",
  },
  "/servicos/conteudo-e-criatividade": {
    title: "Conteúdo e criatividade | Serviços SOFTHARD ",
    description:
      "Conceitos criativos e conteúdos alinhados com a estratégia, identidade e públicos de cada marca.",
  },
  "/servicos/solucoes-tecnologicas": {
    title: "Soluções tecnológicas | Serviços SOFTHARD",
    description:
      "Soluções digitais pensadas para as necessidades e experiências das organizações.",
  },
  "/productos": {
    title: "Productos | SOFTHARD Angola",
    description:
      "Conheça os productos SOFTHARD, incluindo OPS e soluções relacionadas com Marketing.",
  },
  "/portfolio": {
    title: "Portfólio | SOFTHARD Angola",
    description:
      "Veja uma selecção de trabalhos, projectos e actividades apresentados pela SOFTHARD.",
  },
  "/portfolio/acqua-eta": {
    title: "Acqua ETA | Portfólio SOFTHARD",
    description:
      "Registo visual de uma equipa de profissionais junto à instalação da ETA Sudeste.",
  },
  "/portfolio/visita-de-campo": {
    title: "Visita de campo | Portfólio SOFTHARD",
    description:
      "Profissionais numa visita de campo a uma instalação industrial.",
  },
  "/portfolio/corrida-odebrecht": {
    title: "Corrida Odebrecht | Portfólio SOFTHARD",
    description:
      "Registo de participantes junto ao arco de partida da corrida Odebrecht.",
  },
  "/noticias": {
    title: "Notícias | SOFTHARD Angola",
    description:
      "Leia notícias e perspectivas da SOFTHARD sobre marketing corporativo, estratégia digital e experiências de marca.",
  },
  "/talentos": {
    title: "Talentos | SOFTHARD Angola",
    description:
      "Conheça as áreas profissionais da SOFTHARD e envie uma candidatura espontânea.",
  },
  "/contactos": {
    title: "Contactos | SOFTHARD Angola",
    description:
      "Entre em contacto com a equipa SOFTHARD em Luanda para falar sobre serviços, productos e projectos.",
  },
  [notFoundRoute]: {
    title: "404 | Página não encontrada | SOFTHARD Angola",
    description:
      "A página que procura não foi encontrada. Volte à página inicial da SOFTHARD ou explore o nosso portfólio.",
  },
};

export function normalizePageRoute(pathname: string): AppRoute {
  const normalizedPath = pathname.replace(/\/+$/, "") || "/";
  if (pageRoutes.includes(normalizedPath as PageRoute)) return normalizedPath as PageRoute;
  if (isBlogPostRoute(normalizedPath)) return normalizedPath;
  if (isContentDetailRoute(normalizedPath)) return normalizedPath;
  return notFoundRoute;
}

export function isBlogPostRoute(pathname: string): pathname is BlogPostRoute {
  return /^\/noticias\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(pathname);
}

export function isContentDetailRoute(pathname: string): pathname is ServiceDetailRoute | PortfolioProjectRoute {
  return /^\/(?:servicos|portfolio)\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(pathname);
}

export function getPageMetadata(route: AppRoute) {
  if (isBlogPostRoute(route)) {
    return {
      title: "Artigo | Notícias SOFTHARD",
      description: "Leia esta notícia no site da SOFTHARD.",
    };
  }
  if (route in pageMetadata) return pageMetadata[route as PageRoute | typeof notFoundRoute];
  if (route.startsWith("/portfolio/")) {
    return { title: "Projecto | Portfólio SOFTHARD", description: "Conheça este projecto da SOFTHARD." };
  }
  if (route.startsWith("/servicos/")) {
    return { title: "Serviço | SOFTHARD Angola", description: "Conheça os serviços da SOFTHARD." };
  }
  return pageMetadata[notFoundRoute];
}
