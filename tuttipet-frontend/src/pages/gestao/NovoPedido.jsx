import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../auth/AuthContext";

/** Janela "Novo pedido a fornecedor": produto + quantidade -> POST /api/manager/purchases */
export default function NovoPedido({ produtos, onFechar, onCriado }) {
  const { pedido } = useAuth();
  const dialogo = useRef(null);
  const comFornecedor = produtos.filter((p) => p.fornecedor);
  const [idProduto, setIdProduto] = useState(comFornecedor[0]?.id_produto ?? "");
  const [quantidade, setQuantidade] = useState(10);
  const [erro, setErro] = useState("");
  const [duplicado, setDuplicado] = useState(false);
  const [aEnviar, setAEnviar] = useState(false);

  useEffect(() => {
    dialogo.current?.showModal();
  }, []);

  const produto = comFornecedor.find((p) => String(p.id_produto) === String(idProduto));

  async function enviar(e) {
    e.preventDefault();
    setErro("");
    setAEnviar(true);
    try {
      await pedido("/api/manager/purchases", {
        method: "POST",
        body: { id_produto: produto.id_produto, quantidade: Number(quantidade), forcar: duplicado || undefined },
      });
      onCriado(`Pedido de ${quantidade} un. de "${produto.nome}" enviado a ${produto.fornecedor.nome}.`);
    } catch (e) {
      // 409: já existe um pedido pendente para este produto -> deixa confirmar
      if (e.status === 409) setDuplicado(true);
      setErro(e.message);
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <dialog ref={dialogo} className="dialogo-g" onClose={onFechar} aria-labelledby="titulo-novo-pedido">
      <form onSubmit={enviar} className="formulario-g">
        <h2 id="titulo-novo-pedido">Novo pedido a fornecedor</h2>
        <label>
          Produto
          <select
            value={idProduto}
            onChange={(e) => {
              setIdProduto(e.target.value);
              setDuplicado(false);
              setErro("");
            }}
            required
          >
            {comFornecedor.map((p) => (
              <option key={p.id_produto} value={p.id_produto}>
                {p.nome} — stock {p.stock_total}
              </option>
            ))}
          </select>
        </label>
        {produto && (
          <p className="formulario-g__nota">
            Fornecedor: <strong>{produto.fornecedor.nome}</strong> · mínimo {produto.stock_minimo} un.
            {produto.ja_encomendado > 0 && <> · já há {produto.ja_encomendado} un. pedidas</>}
          </p>
        )}
        <label>
          Quantidade
          <input
            type="number"
            min="1"
            step="1"
            value={quantidade}
            onChange={(e) => setQuantidade(e.target.value)}
            required
          />
        </label>
        {erro && (
          <p className="formulario-g__erro" role="alert">
            {erro}
            {duplicado && " Carregue em “Enviar mesmo assim” para fazer outro pedido."}
          </p>
        )}
        <div className="formulario-g__acoes">
          <button type="button" className="botao-g botao-g--contorno" onClick={() => dialogo.current.close()}>
            Cancelar
          </button>
          <button type="submit" className="botao-g botao-g--laranja" disabled={!produto || aEnviar}>
            {aEnviar ? "A enviar…" : duplicado ? "Enviar mesmo assim" : "Enviar pedido"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
