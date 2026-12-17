export type PortfolioFormat = "projects-campaigns" | "event-coverage" | "audiovisual-production" | "digital-communication";

export type PortfolioItem = {
  slug: string;
  title: string;
  category: string;
  format: PortfolioFormat;
  image: string;
  alt: string;
  summary: string;
  story: string;
  focusItems: string[];
  videoUrl?: string;
  gallery?: { src: string; alt: string }[];
  client?: string;
  objective?: string;
  concept?: string;
  execution?: string;
  results?: string;
  eventDate?: string;
  location?: string;
};

export type ServiceItem = {
  slug: string;
  category: string;
  title: string;
  description: string;
  image: string;
  detail: string;
  supportItems: string[];
};

export type TalentArea = { title: string; text: string };

export type TeamMember = {
  name: string;
  role: string;
  image: string;
  instagram?: string;
  bio?: string;
};

export const portfolioCategories: { id: PortfolioFormat; number: string; title: string; description: string }[] = [
  {
    id: "projects-campaigns",
    number: "01",
    title: "Projectos e campanhas",
    description: "Trabalhos para clientes com objectivos, conceito criativo, execução e resultados disponíveis.",
  },
  {
    id: "event-coverage",
    number: "02",
    title: "Cobertura de eventos",
    description: "Aftermovies, entrevistas, reels, bastidores e fotografias que registam a experiência.",
  },
  {
    id: "audiovisual-production",
    number: "03",
    title: "Produção audiovisual",
    description: "Vídeos institucionais, spots publicitários, videoclipes e conteúdos de campanha.",
  },
  {
    id: "digital-communication",
    number: "04",
    title: "Comunicação digital",
    description: "Campanhas para redes sociais, calendários editoriais e gestão da presença digital.",
  },
];

export const portfolioItems: PortfolioItem[] = [
  {
    slug: "acqua-eta",
    title: "Acqua ETA",
    category: "Projecto em destaque",
    format: "projects-campaigns",
    image: "/acqua-eta.jpg",
    alt: "Equipa de profissionais junto à instalação da ETA Sudeste",
    summary: "Um registo visual de uma equipa de profissionais junto à instalação da ETA Sudeste.",
    story: "Este destaque apresenta um contexto de trabalho no terreno e aproxima quem visita o portfólio das pessoas e da instalação retratada.",
    focusItems: ["ETA Sudeste", "Equipa no terreno", "Registo de projecto"],
  },
  {
    slug: "visita-de-campo",
    title: "Visita de campo",
    category: "Tecnologia no terreno",
    format: "projects-campaigns",
    image: "/softhard-field.jpg",
    alt: "Profissionais numa visita de campo a uma instalação industrial",
    summary: "Profissionais numa visita de campo a uma instalação industrial.",
    story: "A imagem dá destaque à presença no terreno e ao contacto com um ambiente industrial, reforçando a dimensão prática deste registo.",
    focusItems: ["Ambiente industrial", "Presença no terreno", "Tecnologia"],
  },
  {
    slug: "corrida-odebrecht",
    title: "Corrida Odebrecht",
    category: "Evento",
    format: "event-coverage",
    image: "/odebrecht-corrida.jpg",
    alt: "Participantes junto ao arco de partida da corrida Odebrecht",
    summary: "Participantes reunidos junto ao arco de partida da corrida Odebrecht.",
    story: "Este registo destaca o momento de partida e a participação colectiva numa actividade apresentada no portfólio Softhard.",
    focusItems: ["Evento", "Participação", "Experiência colectiva"],
  },
];

export const clientLogos = [
  { name: "NP Gandour Angola", image: "/NP_Gandoor.png" },
  { name: "Refriango", image: "/refriango.jpg" },
  { name: "Chefe's Borges", image: "/Chefes-borges.jpg" },
  { name: "Restaurante Moquecas", image: "/moquecas.jpg" },
  { name: "Restaurante Ceano", image: "/ceano.jpg" },
  { name: "Royal Language Academy", image: "/Royal.jpeg", imageClass: "client-logo-image-royal" },
  { name: "Torinho Eventos", image: "/ju-torinho.jpeg" },
  { name: "Delicate Angola", image: "/delicate.jpeg" },
];
export const clientNames = clientLogos.map(({ name }) => name);

export const defaultSiteSettings = {
  email: "softhard@dcinvestimentos.com",
  phone: "+244 932 799 790",
  address: "",
  city: "Luanda, Angola",
  footerDescription: "Estratégia digital corporativa, comunicação e produção audiovisual para organizações em Angola.",
  instagram: "",
};

export const defaultTalentAreas: TalentArea[] = [
  { title: "Marketing", text: "Estratégia, posicionamento e comunicação para marcas e organizações." },
  { title: "Tráfego pago", text: "Planeamento e optimização de campanhas em canais digitais." },
  { title: "Social media", text: "Conteúdo e gestão da presença de marcas nas redes sociais." },
  { title: "Design", text: "Identidade visual e materiais gráficos para comunicação." },
  { title: "Fotógrafo(a)", text: "Produção de fotografia para projectos, campanhas e eventos." },
  { title: "Desenvolvedor(a) de software", text: "Criação e manutenção de aplicações e soluções digitais." },
];

export const serviceItems: ServiceItem[] = [
  {
    slug: "estrategia-digital",
    category: "ESTRATÉGIA",
    title: "Estratégia digital",
    description: "Planeamento orientado por objectivos para aproximar marcas, pessoas e canais digitais.",
    image: "/softhard-field.jpg",
    detail: "Definimos prioridades digitais a partir do contexto, dos objectivos e das pessoas que cada organização pretende alcançar.",
    supportItems: [
      "Clarificação de objectivos e públicos",
      "Planeamento de canais e conteúdos",
      "Critérios para acompanhar a evolução",
    ],
  },
  {
    slug: "marketing-corporativo",
    category: "MARKETING",
    title: "Gestão de Marketing Institucional",
    description: "Comunicação integrada para reforçar a presença, a mensagem e a reputação da sua organização.",
    image: "/odebrecht-corrida.jpg",
    detail: "Apoiamos organizações a alinhar posicionamento, mensagens e pontos de contacto para comunicar com consistência.",
    supportItems: [
      "Posicionamento e mensagens institucionais",
      "Comunicação interna e externa",
      "Planeamento de iniciativas de marca",
    ],
  },
  {
    slug: "conteudo-e-criatividade",
    category: "CRIATIVIDADE",
    title: "Cobertura de Eventos Corporativos",
    description: "Ideias e conteúdos consistentes com a identidade e os objectivos de cada marca.",
    image: "/acqua-eta.jpg",
    detail: "Transformamos a estratégia da marca em ideias e conteúdos claros, relevantes para os canais e públicos definidos.",
    supportItems: [
      "Desenvolvimento de conceitos criativos",
      "Planeamento de conteúdos",
      "Adaptação de mensagens aos canais",
    ],
  },
  {
    slug: "solucoes-tecnologicas",
    category: "TECNOLOGIA",
    title: "Soluções tecnológicas",
    description: "Ferramentas e experiências digitais pensadas para responder a necessidades reais.",
    image: "/softhard-field.jpg",
    detail: "Exploramos soluções digitais alinhadas com os processos e as necessidades concretas de cada organização.",
    supportItems: [
      "Levantamento de necessidades",
      "Enquadramento de soluções digitais",
      "Integração da tecnologia na experiência",
    ],
  },
];

export const defaultTeam: TeamMember[] = [
  {
    name: "Denilson Costa",
    role: "Director Geral",
    image: "/team/ceo-softhard.jpg",
    instagram: "https://www.instagram.com/denilson__costa/",
  },
  {
    name: "Vanessa Costa",
    role: "Directora de Recursos Humanos",
    image: "/team/Vanessa_Costa.jpg",
    instagram: "https://www.instagram.com/vanessa_vilhenarh/",
  },
  {
    name: "André Bravo",
    role: "Director Tecnológico",
    image: "/team/Andre_bravo.jpg",
    instagram: "https://www.instagram.com/andrebravo_ao/",
  },
  {
    name: "Husmane André",
    role: "Coordenador de Operações de Marketing & CRM",
    image: "/team/Josue_muanza.jpg",
    instagram: "https://www.instagram.com/husmane_andre30/",
  },
  {
    name: "Josué Muanza",
    role: "Coordenador de Criações Gráficas",
    image: "/team/Josue_muanza.jpg",
    instagram: "https://www.instagram.com/josue.muanza.378/",
  },
];

export type HeroSlide = {
  image: string;
  eyebrow: string;
  title: string;
  highlight: string;
  description: string;
  action: string;
  href: string;
};

export type HomeHighlight = {
  number: string;
  title: string;
  description: string;
  href: string;
};

export type SitePagesContent = {
  homepage: {
    heroSlides: HeroSlide[];
    highlights: HomeHighlight[];
    about: {
      kicker: string;
      title: string;
      highlight: string;
      description: string;
      linkLabel: string;
      showcaseImage: string;
      showcaseAlt: string;
      showcaseEyebrow: string;
      showcaseTitle: string;
      showcaseDescription: string;
      showcaseLinkLabel: string;
      ribbonItems: string[];
    };
    product: {
      sectionNumber: string;
      eyebrow: string;
      title: string;
      highlight: string;
      description: string;
      spotlightTitle: string;
      headline: string;
      summary: string;
      details: string[];
      closing: string;
      actionLabel: string;
      href: string;
    };
  };
  about: {
    intro: { eyebrow: string; title: string; highlight: string; description: string };
    storyKicker: string;
    storyTitle: string;
    storyHighlight: string;
    storyDescription: string;
    storyImage: string;
    storyImageAlt: string;
    storyCaption: string;
    ceoImage: string;
    ceoImageAlt: string;
    ceoEyebrow: string;
    ceoHeading: string;
    ceoQuote: string;
    ceoName: string;
    valuesKicker: string;
    valuesTitle: string;
    valuesHighlight: string;
    values: { title: string; text: string }[];
    ctaTitle: string;
    ctaLabel: string;
  };
  products: {
    intro: { eyebrow: string; title: string; highlight: string; description: string };
    sectionKicker: string;
    sectionTitle: string;
    sectionHighlight: string;
    sectionDescription: string;
    productAction: string;
    relatedKicker: string;
    relatedTitle: string;
    relatedDescription: string;
    relatedAction: string;
  };
};

export const defaultSitePages: SitePagesContent = {
  homepage: {
    heroSlides: [
      {
        image: "/softhard-field.jpg",
        eyebrow: "Marketing corporativo e estratégia digital",
        title: "Estratégia que aproxima",
        highlight: "marcas e pessoas.",
        description: "Ajudamos organizações a alinhar a sua comunicação, presença digital e objectivos de negócio.",
        action: "Conheça os nossos serviços",
        href: "/servicos/",
      },
      {
        image: "/acqua-eta.jpg",
        eyebrow: "Soluções pensadas para o impacto",
        title: "Ideias que ganham",
        highlight: "vida no terreno.",
        description: "Conheça projectos e experiências que fazem parte do portfólio da Softhard.",
        action: "Explorar o portfólio",
        href: "/portfolio/",
      },
      {
        image: "/odebrecht-corrida.jpg",
        eyebrow: "Criatividade, comunicação e experiência",
        title: "Cada marca tem",
        highlight: "uma história.",
        description: "Criamos ligações entre organizações, comunidades e as pessoas que lhes dão vida.",
        action: "Fale connosco",
        href: "/contactos/",
      },
    ],
    highlights: [
      {
        number: "01",
        title: "Serviços",
        description: "Marketing corporativo e estratégia digital para aproximar marcas, pessoas e organizações.",
        href: "/servicos/",
      },
      {
        number: "02",
        title: "Productos",
        description: "Conheça o OPS e os productos relacionados com Marketing da Softhard.",
        href: "/productos/",
      },
      {
        number: "03",
        title: "Portfólio",
        description: "Conheça alguns trabalhos e experiências realizados pela Softhard.",
        href: "/portfolio/",
      },
    ],
    about: {
      kicker: "QUEM SOMOS",
      title: "Estratégia digital corporativa com",
      highlight: "propósito.",
      description: "A SOFTHARD é uma empresa angolana especializada em Estratégia Digital Corporativa. Conheça a nossa abordagem, serviços, productos e os nossos feitos pelo mercado angolano.",
      linkLabel: "Saiba mais sobre a SOFTHARD",
      showcaseImage: "/softhard-field.jpg",
      showcaseAlt: "Profissionais numa visita de campo a uma instalação industrial",
      showcaseEyebrow: "SOFTHARD / ANGOLA",
      showcaseTitle: "Da estratégia à experiência no terreno.",
      showcaseDescription: "Aproximamos estratégia, comunicação e tecnologia para apoiar marcas e organizações no contexto angolano.",
      showcaseLinkLabel: "Conheça a nossa abordagem",
      ribbonItems: ["Marketing corporativo", "Estratégia digital", "Ideias que avançam"],
    },
    product: {
      sectionNumber: "03",
      eyebrow: "PRODUCTOS",
      title: "Tecnologia com",
      highlight: "identidade Softhard.",
      description: "Conheça os productos tecnológicos e as soluções relacionadas com Marketing que integram o nosso portefólio.",
      spotlightTitle: "OPS",
      headline: "Mais controlo para o seu negócio. Mais motivos para os seus clientes voltarem.",
      summary: "Uma solução inteligente de gestão operacional e fidelização, desenvolvida especialmente para restaurantes e negócios de restauração.",
      details: [
        "Tenha uma visão clara do desempenho do seu negócio, identifique onde está a ganhar ou perder dinheiro, descubra quais são os produtos mais vendidos e quais precisam de maior atenção.",
        "Com relatórios e recomendações estratégicas, o sistema transforma os dados do seu estabelecimento em informações úteis para optimizar operações, melhorar resultados e tomar decisões mais inteligentes.",
      ],
      closing: "Mais inteligência na gestão. Mais clientes fidelizados. Melhores resultados para o seu negócio.",
      actionLabel: "Explorar o OPS",
      href: "/productos/",
    },
  },
  about: {
    intro: {
      eyebrow: "Sobre a Softhard",
      title: "Estratégia que dá",
      highlight: "forma às ideias.",
      description: "Somos uma empresa angolana de marketing corporativo e estratégia digital. Ajudamos organizações a pensar, comunicar e evoluir num mundo cada vez mais digital.",
    },
    storyKicker: "QUEM SOMOS",
    storyTitle: "Pensamento estratégico.",
    storyHighlight: "Acção com propósito.",
    storyDescription: "A Softhard combina marketing corporativo, estratégia digital e tecnologia para criar soluções relevantes para os desafios das organizações. Trabalhamos a partir do contexto de cada projecto, com clareza nos objectivos e atenção à experiência das pessoas.",
    storyImage: "/softhard-field.jpg",
    storyImageAlt: "Equipa reunida numa visita técnica em Angola",
    storyCaption: "Ideias que avançam, em conjunto.",
    ceoImage: "/ceo-softhard.jpg",
    ceoImageAlt: "Retrato do CEO da Softhard",
    ceoEyebrow: "Mensagem do CEO",
    ceoHeading: "Uma palavra de quem lidera a Softhard.",
    ceoQuote: "Se todos os grandes caminham para uma direção, é muito provável que seja aquele o caminho para o crescimento!",
    ceoName: "CEO da Softhard",
    valuesKicker: "COMO PENSAMOS",
    valuesTitle: "A nossa forma de",
    valuesHighlight: "fazer acontecer.",
    values: [
      { title: "Direcção", text: "Começamos por compreender o contexto e definir o que importa." },
      { title: "Criatividade", text: "Transformamos desafios em ideias claras e experiências relevantes." },
      { title: "Evolução", text: "Usamos canais e ferramentas digitais para aproximar marcas e pessoas." },
    ],
    ctaTitle: "O próximo capítulo começa com uma conversa.",
    ctaLabel: "Fale com a nossa equipa",
  },
  products: {
    intro: {
      eyebrow: "Productos Softhard",
      title: "Ferramentas criadas",
      highlight: "para fazer mais.",
      description: "Conheça os productos Softhard e as soluções que fazem parte do nosso ecossistema.",
    },
    sectionKicker: "PRODUCTOS",
    sectionTitle: "Tecnologia com",
    sectionHighlight: "identidade Softhard.",
    sectionDescription: "Damos destaque ao OPS, producto tecnológico da Softhard. Peça uma apresentação para conhecer melhor a solução.",
    productAction: "Pedir apresentação",
    relatedKicker: "OUTRAS SOLUÇÕES",
    relatedTitle: "Productos relacionados com Marketing",
    relatedDescription: "Fale connosco para conhecer as soluções disponíveis para a sua organização.",
    relatedAction: "Pedir informações",
  },
};
