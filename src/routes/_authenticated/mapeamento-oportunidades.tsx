import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { FormularioMapeamentoOportunidadesLacunas } from "@/components/jornada/FormularioMapeamentoOportunidadesLacunas";
import { MeuNucleoProvider } from "@/context/MeuNucleoContext";
import { missaoMapeamentoOportunidadesId } from "@/data/mapeamentoOportunidadesLacunas";

export const Route = createFileRoute("/_authenticated/mapeamento-oportunidades")({
  head: () => ({ meta: [{ title: "Mapeamento de Oportunidades — ROTA da Inovação" }] }),
  component: MapeamentoOportunidadesPage,
});

function MapeamentoOportunidadesPage() {
  const navigate = useNavigate();
  const voltar = () => void navigate({ to: "/missoes" });

  return <MeuNucleoProvider>
    <AppShell titulo="Mapeamento de Oportunidades" subtitulo="Traduzir" mostrarPontos={false} ampla jornadaResponsiva>
      <div className="space-y-4">
        <FormularioMapeamentoOportunidadesLacunas
          missaoId={missaoMapeamentoOportunidadesId}
          origem={null}
          onClose={voltar}
          apresentarComoPagina
        />
      </div>
    </AppShell>
  </MeuNucleoProvider>;
}
