/** Texto estático que explica a ROTA na seção #jornada da home pública. */
export interface PontoComoFuncionaRota {
  id: "quem-participa" | "o-que-fazem" | "onde-registram";
  termo: string;
  texto: string;
}

export const COMO_FUNCIONA_ROTA: { titulo: string; pontos: readonly PontoComoFuncionaRota[] } = {
  titulo: "Como funciona a ROTA?",
  pontos: [
    {
      id: "quem-participa",
      termo: "Quem participa?",
      texto: "Os Conectores, pessoas que atuam nos Núcleos Territoriais do Espírito Santo.",
    },
    {
      id: "o-que-fazem",
      termo: "O que fazem?",
      texto: "Percorrem os quatro movimentos da ROTA: Reconhecer, Ouvir, Traduzir e Articular.",
    },
    {
      id: "onde-registram",
      termo: "Onde registram?",
      texto:
        "Ao entrar na plataforma, cada Conector cadastra suas atividades como missões, e os registros aprovados pela Coordenação alimentam os resultados do seu Núcleo Territorial.",
    },
  ],
};
