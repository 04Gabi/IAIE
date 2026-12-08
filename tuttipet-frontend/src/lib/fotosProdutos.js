import { normalizar } from "./formatar";
import produtoPurenatural from "../assets/home/produto-purenatural.png";
import produtoRoyalCanin from "../assets/home/produto-royalcanin.png";
import produtoProPlan from "../assets/home/produto-proplan.png";
import produtoChuckit from "../assets/home/produto-chuckit.png";
import produtoLeeby from "../assets/home/produto-leeby.png";

// Fotos dos produtos do mockup (Figma). A base de dados ainda não guarda imagens,
// por isso a foto é escolhida pelo nome e pela descrição do produto.
//  - marcas: se o produto for dessa marca, mostra a foto;
//  - parecidos: só para produtos SEM marca (para não pôr a foto de outra marca).
const FOTOS = [
  {
    img: produtoPurenatural,
    imgClass: "crop-purenatural",
    marca: "PURENATURAL",
    detalhe: "emb. 100 g",
    marcas: [["purenatural"], ["pure natural"]],
    parecidos: [["humida", "gato"]],
  },
  {
    img: produtoRoyalCanin,
    imgClass: "crop-royalcanin",
    marca: "ROYAL CANIN",
    detalhe: "emb. 400 g",
    marcas: [["royal canin"]],
    parecidos: [["racao", "gato"]],
  },
  {
    img: produtoProPlan,
    imgClass: "crop-cover",
    marca: "Purina Pro Plan",
    detalhe: "emb. 14 kg",
    marcas: [["pro plan"]],
    parecidos: [["racao", "cao"]],
  },
  {
    img: produtoChuckit,
    imgClass: "crop-chuckit",
    marca: "Chuckit!",
    detalhe: "emb. 1 un",
    marcas: [["chuckit"]],
    parecidos: [["bola"]],
  },
  {
    img: produtoLeeby,
    imgClass: "crop-leeby",
    marca: "Leeby",
    detalhe: "Medidas: 15 x 50 x 50 cm",
    marcas: [["leeby"]],
    parecidos: [["cama"]],
  },
];

const tem = (texto, grupos) => grupos.some((palavras) => palavras.every((p) => texto.includes(p)));

/** Marca do produto: a descrição da base de dados começa por "Marca · texto" */
export function marcaDe(produto) {
  const partes = String(produto?.descricao ?? "").split(" · ");
  return partes.length > 1 && partes[0].length <= 30 ? partes[0].trim() : null;
}

/** Embalagem tirada do nome, como no Figma: "Ração ... 400 g" -> "emb. 400 g" */
export function embalagemDe(nome) {
  const m = String(nome ?? "").match(/(\d+(?:[.,]\d+)?)\s?(kg|g|ml|l|un)\.?(?=\W|$)/i);
  return m ? `emb. ${m[1]} ${m[2].toLowerCase()}` : null;
}

/**
 * Foto do Figma para um produto ({ nome, descricao }) ou só um nome.
 * Devolve { img, imgClass, marca?, detalhe? } ou null se não houver foto.
 */
export function fotoProduto(produto) {
  const p = typeof produto === "string" ? { nome: produto } : produto ?? {};
  const texto = normalizar(`${p.nome ?? ""} ${p.descricao ?? ""}`);
  const daMarca = FOTOS.find((f) => tem(texto, f.marcas));
  if (daMarca) return daMarca;
  if (marcaDe(p)) return null; // produto de outra marca: sem foto, em vez da foto errada
  const parecido = FOTOS.find((f) => tem(normalizar(p.nome ?? ""), f.parecidos));
  return parecido ? { img: parecido.img, imgClass: parecido.imgClass } : null;
}
