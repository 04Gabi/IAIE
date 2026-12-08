import { normalizar } from "./formatar";
import produtoPurenatural from "../assets/home/produto-purenatural.png";
import produtoRoyalCanin from "../assets/home/produto-royalcanin.png";
import produtoProPlan from "../assets/home/produto-proplan.png";
import produtoChuckit from "../assets/home/produto-chuckit.png";
import produtoLeeby from "../assets/home/produto-leeby.png";

// Fotos dos produtos do mockup (Figma). A base de dados ainda não guarda imagens,
// por isso a foto é escolhida pelo nome do produto.
//  - marcas: se o nome tiver a marca, mostra também a marca e o detalhe do Figma;
//  - parecidos: produtos do mesmo género recebem só a foto.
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

const tem = (nome, grupos) => grupos.some((palavras) => palavras.every((p) => nome.includes(p)));

/** Devolve { img, imgClass, marca?, detalhe? } para o produto, ou null se não houver foto. */
export function fotoProduto(nome) {
  const n = normalizar(nome ?? "");
  const daMarca = FOTOS.find((f) => tem(n, f.marcas));
  if (daMarca) return daMarca;
  const parecido = FOTOS.find((f) => tem(n, f.parecidos));
  return parecido ? { img: parecido.img, imgClass: parecido.imgClass } : null;
}
