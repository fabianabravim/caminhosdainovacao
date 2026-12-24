import { GLOSSARIO_HOME, type TermoGlossarioHome } from "./glossarioHome";

/** Glossário compacto logo abaixo da faixa de números do herói. */
export function BlocoGlossarioHome({ termos = GLOSSARIO_HOME }: { termos?: readonly TermoGlossarioHome[] }) {
  return (
    <div className="home-glossario" data-glossario-home>
      <div className="home-glossario-conteudo">
        <p className="home-glossario-titulo">Para começar</p>
        <dl className="home-glossario-lista">
          {termos.map((item) => (
            <div key={item.id} className="home-glossario-item" data-termo={item.id}>
              <dt className="home-glossario-termo">{item.termo}</dt>
              <dd className="home-glossario-definicao">{item.definicao}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
