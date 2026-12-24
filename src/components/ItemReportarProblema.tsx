import { MessageSquareWarning } from "lucide-react";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { LINK_REPORTAR_PROBLEMA, linkReportarProblemaValido } from "@/config/feedback";

/** Item discreto do menu do perfil que abre o formulário externo em nova aba. Some se o link não for válido. */
export function ItemReportarProblema({ link = LINK_REPORTAR_PROBLEMA }: { link?: string }) {
  if (!linkReportarProblemaValido(link)) return null;
  return (
    <DropdownMenuItem
      asChild
      className="min-h-11 cursor-pointer text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring sm:min-h-0"
    >
      <a
        href={link}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Reportar problema (abre em nova aba)"
        data-reportar-problema
      >
        <MessageSquareWarning aria-hidden="true" focusable="false" />
        Reportar problema
      </a>
    </DropdownMenuItem>
  );
}
