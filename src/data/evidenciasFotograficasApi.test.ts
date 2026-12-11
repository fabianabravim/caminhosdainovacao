import { beforeEach, describe, expect, it, vi } from "vitest";
import jpeg from "jpeg-js";
import { Route } from "@/routes/api/evidencias-fotograficas";

const servico = vi.hoisted(() => ({
  getUser: vi.fn(), rpc: vi.fn(), upload: vi.fn(), confirmar: vi.fn(), assinar: vi.fn(), download: vi.fn(),
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    auth: { getUser: servico.getUser },
    rpc: servico.rpc,
    storage: { from: () => ({ upload: servico.upload, createSignedUrl: servico.assinar, download: servico.download }) },
    from: () => {
      const consulta = { eq: () => consulta, select: () => consulta, single: servico.confirmar };
      return { update: () => consulta };
    },
  },
}));

const id = "d497ff91-a82c-4827-8595-944a644511c4";
const autor = "18dc8096-fac7-45f3-8a40-d07a56733217";
const handlers = Route.options.server?.handlers as { POST: (ctx: { request: Request }) => Promise<Response> };
const fotoValida = () => jpeg.encode({ width: 2, height: 2, data: new Uint8Array(16).fill(160) }).data;

function enviar(bytes: Uint8Array, token = "token.sintetico.local") {
  return handlers.POST({
    request: new Request("http://localhost/api/evidencias-fotograficas", {
      method: "POST",
      headers: {
        Authorization: token ? `Bearer ${token}` : "",
        "Content-Type": "image/jpeg",
        "X-Fonte-Foto": encodeURIComponent("IJSN · Documento"),
        "X-Chave-Foto": id,
      },
      body: Uint8Array.from(bytes).buffer,
    }),
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  servico.getUser.mockResolvedValue({ data: { user: { id: autor } }, error: null });
  servico.rpc.mockImplementation(async (nome: string) => ({ data: nome === "reservar_evidencia_fotografica" ? id : [] }));
  servico.upload.mockResolvedValue({ error: null });
  servico.confirmar.mockResolvedValue({ data: { id }, error: null });
  servico.download.mockResolvedValue({ data: null, error: {} });
  servico.assinar.mockResolvedValue({ data: { signedUrl: "https://exemplo.invalid/foto" } });
});

describe("rota de upload de evidências", () => {
  it("bloqueia requisições sem autenticação", async () => {
    expect((await enviar(new Uint8Array(), "")).status).toBe(401);
    expect(servico.rpc).not.toHaveBeenCalled();
  });

  it.each([
    ["PT403", 403, /Somente Conectores/],
    ["PT429", 429, /limite temporário/],
    ["PGRST202", 503, /não está disponível neste ambiente/],
    ["42501", 502, /preparar o envio/],
  ] as const)("traduz o retorno da reserva %s", async (code, status, mensagem) => {
    servico.rpc.mockResolvedValue({ data: null, error: { code, message: "Detalhe interno" } });
    const resultado = await enviar(fotoValida());
    expect(resultado.status).toBe(status);
    expect((await resultado.json()).erro).toMatch(mensagem);
    expect(servico.upload).not.toHaveBeenCalled();
  });

  it("rejeita conteúdo forjado antes de armazenar", async () => {
    expect((await enviar(new Uint8Array([255, 216, 255, 217]))).status).toBe(400);
    expect(servico.rpc).not.toHaveBeenCalled();
    expect(servico.upload).not.toHaveBeenCalled();
  });

  it("armazena somente bytes revalidados usando a chave que o servidor gerou", async () => {
    const resultado = await enviar(fotoValida());
    expect(resultado.status).toBe(201);
    expect(servico.rpc).toHaveBeenCalledWith("reservar_evidencia_fotografica", { p_autor: autor, p_fonte: "IJSN · Documento", p_id: id });
    expect(servico.upload).toHaveBeenCalledWith(`${autor}/${id}.jpg`, expect.any(ArrayBuffer), { contentType: "image/jpeg", upsert: false });
    expect(await resultado.json()).toMatchObject({ id, fonte: "IJSN · Documento" });
  });

  it("confirma a mesma foto quando a primeira resposta se perde", async () => {
    servico.upload.mockImplementationOnce(async (_caminho: string, bytes: ArrayBuffer) => {
      servico.download.mockResolvedValue({ data: new Blob([bytes]), error: null });
      return { error: null };
    });
    servico.confirmar.mockResolvedValueOnce({ error: { code: "08006" } });
    expect((await enviar(fotoValida())).status).toBe(502);
    servico.upload.mockResolvedValueOnce({ error: { statusCode: "409", message: "Duplicate" } });
    const reenvio = await enviar(fotoValida());
    expect(reenvio.status).toBe(200);
    expect(await reenvio.json()).toMatchObject({ id });
    expect(servico.confirmar).toHaveBeenCalledTimes(2);
  });
});
