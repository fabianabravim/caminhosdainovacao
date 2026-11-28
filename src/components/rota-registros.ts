export type RegistroRota = {
  id: string;
  categoria: string;
  titulo: string;
  data?: string;
  local?: string;
  descricao: string;
  fotografias: { src: string; alt: string; credito?: string }[];
};

export const registrosRota: RegistroRota[] = [
  {
    id: "capacitacao-conectores",
    categoria: "Formação e desenvolvimento",
    titulo: "Capacitação dos Conectores",
    descricao: "Encontro formativo voltado à preparação dos Conectores, promovendo a troca de experiências, o aprendizado e a construção coletiva de conhecimentos para a atuação nos territórios capixabas.",
    fotografias: [
      { src: "/images/rota/conectores/img_3609.webp", alt: "Uma participante apresenta informações diante de uma tela." },
      { src: "/images/rota/conectores/img_4280.webp", alt: "Participantes sentados ao redor de uma mesa consultam papéis e acompanham a conversa." },
      { src: "/images/rota/conectores/img_3622.webp", alt: "Duas participantes acompanham uma apresentação sentadas à mesa." },
      { src: "/images/rota/conectores/img_4276.webp", alt: "Participantes conversam e consultam documentos reunidas ao redor de uma mesa." },
      { src: "/images/rota/conectores/img_4283.webp", alt: "Participantes reunidos ao redor de uma mesa conversam e consultam documentos." },
      { src: "/images/rota/conectores/img_3629.webp", alt: "Participantes acompanham uma conversa em uma sala de reunião." },
      { src: "/images/rota/conectores/img_4285.webp", alt: "Participantes conversam e fazem anotações ao redor de uma mesa." },
    ],
  },
];
