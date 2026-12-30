// Peças reutilizadas pelas várias secções da conta do cliente
import { useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import { dataCurta, estadoMarcacao, euros } from "../../lib/formatar";
import { produtosDe } from "../../lib/historico";
import { Etiqueta } from "../../components/Blocos";

// Também usados aqui pelas secções da conta
export { EstadoCarregamento, Etiqueta, Painel } from "../../components/Blocos";

export function TituloConta({ titulo, descricao, acao }) {
  return (
    <div className="conta__titulo">
      <div>
        <h1>{titulo}</h1>
        {descricao && <p>{descricao}</p>}
      </div>
      {acao}
    </div>
  );
}

/** Linha de uma marcação: "Nala · Banho e Tosquia" / "20 nov 2026, 10:00 · ao domicílio · Ana M." */
export function LinhaMarcacao({ m }) {
  const { texto, cor } = estadoMarcacao(m.estado);
  const servico = m.Servico?.descricao ?? "Serviço";
  const detalhes = [
    dataCurta(m.data_hora, { hora: true }),
    Number(m.duracao_horas) > 1 ? `${Number(m.duracao_horas)} h` : null,
    m.morada_servico ? "ao domicílio" : null,
    m.Funcionario?.nome,
  ].filter(Boolean);

  return (
    <li>
      <div className="linha">
        <span className="linha__texto">
          <strong>{m.Animal?.nome ? `${m.Animal.nome} · ${servico}` : servico}</strong>
          <span>{detalhes.join(" · ")}</span>
        </span>
        <Etiqueta cor={cor}>{texto}</Etiqueta>
      </div>
    </li>
  );
}

/** Abre o PDF num separador novo: o do Moloni (link) ou o de demonstração (ficheiro). */
export function BotaoPdf({ fatura }) {
  const { pedido } = useAuth();
  const [erro, setErro] = useState("");
  const [aAbrir, setAAbrir] = useState(false);

  if (fatura.estado_faturacao !== "emitida") {
    return <span className="linha__nota">Fatura em emissão</span>;
  }

  async function abrir() {
    setErro("");
    setAAbrir(true);
    // Abre já o separador (os browsers bloqueiam janelas abertas depois de um pedido)
    const janela = window.open("", "_blank");
    try {
      const r = await pedido(`/api/invoices/${fatura.fatura_id}/pdf`);
      const url = r instanceof Blob ? URL.createObjectURL(r) : r.url;
      if (janela) janela.location.href = url;
      else window.location.href = url;
    } catch (e) {
      janela?.close();
      setErro(e.message);
    } finally {
      setAAbrir(false);
    }
  }

  return (
    <button type="button" className="link-pdf" onClick={abrir} disabled={aAbrir} title={erro || undefined}>
      {erro ? "PDF indisponível" : aAbrir ? "A abrir…" : "Fatura (PDF)"}
    </button>
  );
}

/** Linha de uma encomenda: "#TP-1088 · 12 nov 2026" / "3 produtos · 46,83 €" */
export function LinhaEncomenda({ f, children }) {
  const produtos = produtosDe(f);
  const unidades = produtos.reduce((s, i) => s + i.quantidade, 0);
  return (
    <li>
      <div className="linha">
        <span className="linha__texto">
          <strong>
            #{f.numero_documento ?? f.fatura_id.slice(0, 8).toUpperCase()} · {dataCurta(f.data_emissao)}
          </strong>
          <span>
            {unidades} {unidades === 1 ? "produto" : "produtos"} · {euros(f.valor_total)}
          </span>
        </span>
        <span className="linha__direita">
          <Etiqueta cor={f.estado_pagamento === "pago" ? "verde" : "laranja"}>
            {f.estado_pagamento === "pago" ? "Paga" : "Pagamento falhado"}
          </Etiqueta>
          <BotaoPdf fatura={f} />
        </span>
      </div>
      {children}
    </li>
  );
}
