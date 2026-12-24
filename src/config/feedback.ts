/**
 * Formulário externo (Google Forms) para os usuários da área logada relatarem
 * problemas durante a homologação. Nenhum dado do usuário nem a página atual
 * são anexados à URL.
 */
export const LINK_REPORTAR_PROBLEMA: string =
  "https://docs.google.com/forms/d/e/1FAIpQLScvyc_6Yfy3cbtLrqebO-llbVKCnRUvrYxKGGws_Q-2hB5fgQ/viewform";

const MARCADORES_DE_PLACEHOLDER = /placeholder|seu[_-]?link|your[_-]?link|example\.(com|org)|xxxx|[<>{}]/i;

/** Indica se o link pode ser exibido: não vazio, https, com host e sem texto de exemplo. */
export function linkReportarProblemaValido(link: string | null | undefined): link is string {
  const valor = link?.trim() ?? "";
  if (!valor || valor !== link || MARCADORES_DE_PLACEHOLDER.test(valor)) return false;
  try {
    const url = new URL(valor);
    return url.protocol === "https:" && url.hostname.includes(".");
  } catch {
    return false;
  }
}
