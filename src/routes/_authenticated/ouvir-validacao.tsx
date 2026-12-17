import { createFileRoute, Navigate } from "@tanstack/react-router";
import { itemMenuCoordenacaoPorId } from "@/data/navegacaoCoordenacao";

export const Route = createFileRoute("/_authenticated/ouvir-validacao")({
  head: () => ({ meta: [
    { title: itemMenuCoordenacaoPorId("central-aprovacoes").tituloAba },
    { name: "description", content: "Avaliação das entrevistas enviadas pelos Conectores." },
  ] }),
  component: () => <Navigate to="/admin-mapeamentos" search={{ aba: "ouvir" }} replace />,
});
