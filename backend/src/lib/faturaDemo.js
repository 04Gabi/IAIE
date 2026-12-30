// PDF de demonstração da compra, gerado pela Tutti Pet a partir do Supabase.
// NÃO é uma fatura: não tem ATCUD, código QR nem número de série comunicada à AT.
import PDFDocument from "pdfkit";
import { calcularTotais, nomeItem } from "./faturacao.js";

const VERDE = "#2E6B21";
const TEXTO = "#1F2A1C";
const CINZA = "#66705F";
const ESQ = 50;
const DIR = 545; // A4 tem 595 pt de largura
const FUNDO = 720; // abaixo disto fica o rodapé

// Pata do logótipo (tuttipet-frontend/src/assets/home/logo-pata.svg)
const PATA = [
  "M7.6527 23.3198C6.69218 23.7511 4.83449 24.4373 3.88594 23.6154C3.22672 23.0442 3.26338 21.6041 3.31027 20.8169C3.45918 18.3249 4.87564 15.8671 6.37317 13.9356C8.16352 11.627 10.8431 9.8653 13.763 9.76678C15.9796 9.69195 18.1633 10.5816 19.8941 11.9684C21.6248 13.3552 22.9325 15.2119 23.9369 17.1891C24.4271 18.1538 24.8578 19.1852 24.8743 20.2672C24.8905 21.3492 24.4121 22.4965 23.461 23.0126C22.6986 23.4263 21.7567 23.3777 20.9317 23.1096C20.1066 22.8417 19.363 22.3753 18.5991 21.964C17.1898 21.2055 15.6262 20.6149 14.0289 20.7119C11.7195 20.8526 9.76356 22.372 7.6527 23.3198Z",
  "M5.46221 11.1433C5.74581 13.4806 3.97017 14.7521 2.15663 12.995C1.04446 11.9175 0.178717 10.0007 0.0235771 8.45949C-0.0544918 7.68279 0.0405378 6.80508 0.62618 6.28902C1.18738 5.79442 2.06484 5.79168 2.73454 6.12516C3.40424 6.45863 3.89535 7.06797 4.2812 7.70898C4.90999 8.75381 5.3153 9.93257 5.46221 11.1433Z",
  "M12.1668 4.84918C12.5405 6.42228 12.0968 8.85015 9.97144 8.67157C7.42734 8.45781 7.13177 4.06774 7.40689 2.25869C7.5099 1.58026 7.77354 0.82277 8.4133 0.574845C8.85378 0.403991 9.36684 0.535186 9.75569 0.803813C10.1443 1.07219 10.4311 1.46154 10.6988 1.85089C11.332 2.7735 11.9082 3.76021 12.1668 4.84918Z",
  "M21.0138 3.82031C21.0367 2.77798 20.8043 1.68377 20.1199 0.897339C19.4354 0.110913 18.2257 -0.268956 17.3019 0.214173C16.3429 0.715511 15.9899 1.89877 15.8318 2.96904C15.6168 4.42241 15.2699 7.09322 16.3314 8.31763C16.9958 9.0841 17.9923 8.68528 18.7543 8.24255C20.2491 7.37357 20.9776 5.47647 21.0138 3.82031Z",
  "M27.2741 13.3564C25.7773 14.7681 22.7179 14.3307 22.988 11.8956C23.1706 10.2484 24.2918 8.55131 25.3079 7.28749C25.9277 6.51678 26.8346 5.7725 27.8001 5.98725C28.5659 6.15761 29.0926 6.91336 29.2266 7.68631C29.3603 8.45927 29.1774 9.24944 28.9697 10.0059C28.6337 11.2286 28.1967 12.4864 27.2741 13.3564Z",
];

const euros = (v) =>
  Number(v).toLocaleString("pt-PT", { style: "currency", currency: "EUR" }).replace(/\u202f/g, "\u00a0");
const dataPt = (iso) => String(iso).slice(0, 10).split("-").reverse().join("/");

/** Número próprio da demonstração, sempre igual para a mesma encomenda. */
export const numeroDemo = (f) =>
  `DEMO-${String(f.data_emissao).slice(0, 4)}/${f.fatura_id.slice(0, 8).toUpperCase()}`;

/** Só há PDF do Moloni para Faturas-Recibo fechadas; o resto usa a demonstração. */
export const temPdfMoloni = (f) => Boolean(f.moloni_invoice_id) && /^FR /.test(f.numero_documento ?? "");

function decorarPagina(doc) {
  const { x, y } = doc;
  doc.save().rotate(-45, { origin: [297, 421] });
  doc.font("Helvetica-Bold").fontSize(62).fillColor(VERDE, 0.07);
  doc.text("DEMONSTRAÇÃO", 0, 395, { width: 595, align: "center", lineBreak: false });
  doc.restore();

  doc.moveTo(ESQ, 748).lineTo(DIR, 748).lineWidth(0.5).strokeColor("#C9D3C4").stroke();
  doc.font("Helvetica").fontSize(8).fillColor(CINZA, 1);
  doc.text(
    "Documento de demonstração, sem validade fiscal. Não serve de fatura nem de comprovativo de pagamento.",
    ESQ, 756, { width: DIR - ESQ, align: "center", lineBreak: false }
  );
  doc.text("Tutti Pet · Projeto académico IAIE · Universidade do Minho", ESQ, 768, {
    width: DIR - ESQ, align: "center", lineBreak: false,
  });
  doc.x = x;
  doc.y = y;
}

const COLUNAS = [
  { titulo: "Artigo", x: 58, w: 217 },
  { titulo: "Qtd.", x: 280, w: 35, align: "right" },
  { titulo: "Preço s/ IVA", x: 320, w: 75, align: "right" },
  { titulo: "IVA", x: 400, w: 40, align: "right" },
  { titulo: "Total s/ IVA", x: 445, w: 92, align: "right" },
];

function cabecalhoTabela(doc, y) {
  doc.rect(ESQ, y, DIR - ESQ, 22).fill(VERDE);
  doc.font("Helvetica-Bold").fontSize(9).fillColor("#FFFFFF");
  for (const c of COLUNAS) doc.text(c.titulo, c.x, y + 7, { width: c.w, align: c.align, lineBreak: false });
  return y + 22;
}

/** Devolve um Buffer com o PDF. `f` traz Cliente e Item_Encomenda (ver SELECT_FATURA_DEMO). */
export function gerarPdfDemo(f) {
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 50, left: ESQ, right: 50, bottom: 20 },
    info: { Title: `${numeroDemo(f)} - Tutti Pet (demonstração)`, Author: "Tutti Pet" },
  });
  const partes = [];
  const pronto = new Promise((resolve, reject) => {
    doc.on("data", (p) => partes.push(p));
    doc.on("end", () => resolve(Buffer.concat(partes)));
    doc.on("error", reject);
  });
  doc.on("pageAdded", () => decorarPagina(doc));
  decorarPagina(doc);

  // Cabeçalho
  doc.save().translate(ESQ, 48).scale(1.25);
  PATA.forEach((d) => doc.path(d).fill(VERDE));
  doc.restore();
  doc.font("Helvetica-Bold").fontSize(22).fillColor(VERDE).text("TuttiPet", 95, 54, { lineBreak: false });
  doc.fontSize(15).fillColor(TEXTO).text("Fatura simulada", 300, 50, { width: 245, align: "right" });
  doc.font("Helvetica").fontSize(10).fillColor(CINZA);
  doc.text(`N.º ${numeroDemo(f)}`, 300, 70, { width: 245, align: "right" });
  doc.text(`Data: ${dataPt(f.data_emissao)}`, 300, 84, { width: 245, align: "right" });

  doc.roundedRect(ESQ, 108, DIR - ESQ, 26, 5).fill("#FFF1DC");
  doc.font("Helvetica-Bold").fontSize(10.5).fillColor("#8A4B00");
  doc.text("Documento de demonstração – sem validade fiscal", ESQ, 116, { width: DIR - ESQ, align: "center" });

  // Cliente e pagamento
  const c = f.Cliente ?? {};
  const localidade = [c.codigo_postal, c.cidade].filter(Boolean).join(" ");
  const bloco = (titulo, linhas, x) => {
    doc.font("Helvetica-Bold").fontSize(9).fillColor(VERDE).text(titulo, x, 154, { width: 235 });
    doc.font("Helvetica").fontSize(10).fillColor(TEXTO);
    linhas.filter(Boolean).forEach((l) => doc.text(l, x, doc.y + 2, { width: 235 }));
    return doc.y;
  };
  const fimCliente = bloco("CLIENTE", [c.nome, c.nif && `NIF: ${c.nif}`, c.morada, localidade, c.email], ESQ);
  const fimPagamento = bloco(
    "PAGAMENTO",
    [`Método: ${f.metodo_pagamento ?? "-"}`, "Estado: pago (simulação)", f.moloni_invoice_id && `Moloni: ${f.numero_documento}`],
    310
  );

  // Artigos
  const itens = f.Item_Encomenda;
  const { subtotal, iva, taxa_iva: taxa } = calcularTotais(itens);
  let y = cabecalhoTabela(doc, Math.max(fimCliente, fimPagamento) + 20);
  for (const i of itens) {
    const nome = nomeItem(i);
    doc.font("Helvetica").fontSize(9.5);
    const altura = doc.heightOfString(nome, { width: COLUNAS[0].w }) + 14;
    if (y + altura > FUNDO) {
      doc.addPage();
      y = cabecalhoTabela(doc, 50);
    }
    doc.font("Helvetica").fontSize(9.5).fillColor(TEXTO);
    const valores = [nome, i.quantidade, euros(i.preco_unitario), `${taxa}%`, euros(i.preco_unitario * i.quantidade)];
    valores.forEach((v, n) => doc.text(String(v), COLUNAS[n].x, y + 7, { width: COLUNAS[n].w, align: COLUNAS[n].align }));
    y += altura;
    doc.moveTo(ESQ, y).lineTo(DIR, y).lineWidth(0.5).strokeColor("#DDE5D9").stroke();
  }

  // Totais
  if (y + 90 > FUNDO) {
    doc.addPage();
    y = 40;
  }
  y += 14;
  const linhaTotal = (rotulo, valor) => {
    doc.text(rotulo, 330, y, { width: 100 });
    doc.text(euros(valor), 430, y, { width: 107, align: "right" });
    y += 17;
  };
  doc.font("Helvetica").fontSize(10).fillColor(TEXTO);
  linhaTotal("Total sem IVA", subtotal);
  linhaTotal(`IVA (${taxa}%)`, iva);
  doc.rect(322, y, DIR - 322, 28).fill("#E9F2E5");
  y += 8;
  doc.font("Helvetica-Bold").fontSize(12).fillColor(VERDE);
  linhaTotal("Total", f.valor_total);

  doc.end();
  return pronto;
}
