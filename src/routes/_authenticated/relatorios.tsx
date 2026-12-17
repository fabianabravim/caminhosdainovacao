import { createFileRoute, Navigate } from "@tanstack/react-router";
import { itemMenuCoordenacaoPorId } from "@/data/navegacaoCoordenacao";

export const Route = createFileRoute("/_authenticated/relatorios")({
  head: () => ({ meta: [
    { title: itemMenuCoordenacaoPorId("relatorios").tituloAba },
    { name: "description", content: "Esta área foi descontinuada pela Coordenação." },
  ] }),
  component: () => <Navigate to="/coordenacao" replace />,
});
