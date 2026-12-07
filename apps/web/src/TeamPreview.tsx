import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Instagram, X } from "lucide-react";

const team = [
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

export default function TeamPreview() {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const member = activeIndex === null ? null : team[activeIndex];

  useEffect(() => {
    if (activeIndex === null) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveIndex(null);
      if (event.key === "ArrowRight") setActiveIndex((index) => index === null ? 0 : (index + 1) % team.length);
      if (event.key === "ArrowLeft") setActiveIndex((index) => index === null ? 0 : (index - 1 + team.length) % team.length);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeIndex]);

  return (
    <>
      <section aria-labelledby="team-title" className="team-section" id="equipa">
        <div className="page-shell">
          <div className="team-heading" data-reveal>
            <div>
              <p className="section-kicker">SOFTHARD / PESSOAS</p>
              <h2 className="section-heading" id="team-title">Quem traça o rumo e conduz <span>a visão.</span></h2>
            </div>
            <p className="team-intro">Conheça a equipa que orienta e concretiza o trabalho da SOFTHARD.</p>
          </div>
          <div className="team-roster" aria-label="Equipa SOFTHARD">
            {team.map((person, index) => (
              <button className="team-member-card" key={person.name} onClick={() => setActiveIndex(index)} type="button" aria-label={`Ver perfil de ${person.name}, ${person.role}`}>
                <span className="team-member-portrait" aria-hidden="true">
                  <img alt="" className="team-portrait-image" decoding="async" loading="lazy" src={person.image} />
                </span>
                <span className="team-member-meta"><span className="team-member-number">{String(index + 1).padStart(2, "0")} / SOFTHARD</span><strong>{person.name}</strong><span>{person.role}</span></span>
              </button>
            ))}
          </div>
          <p className="team-roster-note">Seleccione um perfil para conhecer a liderança da equipa.</p>
        </div>
      </section>
      {member && activeIndex !== null && (
        <div className="team-profile-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setActiveIndex(null); }}>
          <section aria-labelledby="team-profile-name" aria-modal="true" className="team-profile-dialog" role="dialog">
            <div className="team-profile-visual" aria-hidden="true">
              <img alt="" className="team-profile-image" decoding="async" src={member.image} />
            </div>
            <div className="team-profile-copy">
              <button aria-label="Fechar perfil" className="team-profile-close" onClick={() => setActiveIndex(null)} type="button"><X size={20} /></button>
              <p className="section-kicker">EQUIPA SOFTHARD / {String(activeIndex + 1).padStart(2, "0")}</p>
              <h2 id="team-profile-name">{member.name}</h2>
              <p className="team-profile-role">{member.role}</p>
              <div className="team-profile-rule" />
              <p className="team-profile-description">A biografia e as informações profissionais deste perfil serão acrescentadas quando estiverem disponíveis.</p>
              <a
                className="team-profile-social"
                href={member.instagram}
                rel="noopener noreferrer"
                target="_blank"
              >
                <Instagram aria-hidden="true" size={18} />
                Instagram de {member.name}
              </a>
              <div className="team-profile-controls">
                <span>← → Para percorrer a equipa</span>
                <div>
                  <button aria-label="Perfil anterior" onClick={() => setActiveIndex((activeIndex - 1 + team.length) % team.length)} type="button"><ChevronLeft size={20} /></button>
                  <button aria-label="Perfil seguinte" onClick={() => setActiveIndex((activeIndex + 1) % team.length)} type="button"><ChevronRight size={20} /></button>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
