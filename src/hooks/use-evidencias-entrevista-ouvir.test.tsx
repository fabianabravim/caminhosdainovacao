import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { useEvidenciasEntrevistaOuvir } from "@/hooks/use-evidencias-entrevista-ouvir";

const mocks = vi.hoisted(() => ({
  listar: vi.fn(), vincular: vi.fn(), restaurarLista: vi.fn(), enviarFotos: vi.fn(), alterar: vi.fn(),
}));

vi.mock("@/lib/ouvir.functions", () => ({
  listarEvidenciasEntrevistaOuvir: mocks.listar,
  vincularEvidenciasEntrevistaOuvir: mocks.vincular,
}));
vi.mock("@/hooks/use-evidencias-fotograficas", () => ({
  useEvidenciasFotograficas: () => ({
    fotos: [], progresso: null, erro: undefined, alterar: mocks.alterar,
    restaurar: vi.fn(), restaurarLista: mocks.restaurarLista, validar: vi.fn(() => true), enviar: mocks.enviarFotos,
  }),
}));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("vínculo de evidências em entrevistas OUVIR", () => {
  it("carrega as fotos autorizadas e restaura as miniaturas no formulário", async () => {
    const foto = { id: "00000000-0000-4000-8000-000000000001", caminho: "autor/foto.jpg", fonte: "Fonte", url: "https://signed.example/foto" };
    mocks.listar.mockResolvedValue([foto]);
    const { result } = renderHook(() => useEvidenciasEntrevistaOuvir("00000000-0000-4000-8000-000000000002"));
    await waitFor(() => expect(mocks.restaurarLista).toHaveBeenCalledWith([foto]));
    expect(result.current.evidencias).toEqual([foto]);
  });

  it("chama o vínculo com lista vazia quando fotos existentes foram removidas", async () => {
    const id = "00000000-0000-4000-8000-000000000002";
    mocks.listar.mockResolvedValue([{ id: "00000000-0000-4000-8000-000000000001", caminho: "autor/foto.jpg", fonte: "", url: "https://signed.example/foto" }]);
    mocks.enviarFotos.mockResolvedValue([]);
    const { result } = renderHook(() => useEvidenciasEntrevistaOuvir(id));
    await waitFor(() => expect(result.current.carregando).toBe(false));
    await result.current.salvarVinculos(id);
    expect(mocks.vincular).toHaveBeenCalledWith({ data: { entrevistaId: id, evidencias: [] } });
  });

  it("não chama a RPC quando entrevista nova permanece sem fotos", async () => {
    mocks.enviarFotos.mockResolvedValue([]);
    const { result } = renderHook(() => useEvidenciasEntrevistaOuvir(undefined));
    await result.current.salvarVinculos("00000000-0000-4000-8000-000000000002");
    expect(mocks.vincular).not.toHaveBeenCalled();
  });

  it("propaga falha ao vincular para impedir a continuação do envio", async () => {
    const id = "00000000-0000-4000-8000-000000000002";
    mocks.enviarFotos.mockResolvedValue(["00000000-0000-4000-8000-000000000001"]);
    mocks.vincular.mockRejectedValue(new Error("Falha de vínculo"));
    const { result } = renderHook(() => useEvidenciasEntrevistaOuvir(undefined));
    await expect(result.current.salvarVinculos(id)).rejects.toThrow("Falha de vínculo");
    expect(mocks.vincular).toHaveBeenCalledWith({ data: { entrevistaId: id, evidencias: ["00000000-0000-4000-8000-000000000001"] } });
  });
});
