import { normalizar } from "../lib/formatar";
import fotoGrooming from "../assets/petcare/grooming.jpg";
import fotoPasseios from "../assets/petcare/passeios.jpg";
import fotoPetSitting from "../assets/petcare/petsitting.jpg";

// Textos e fotos das páginas PetCare do Figma (Grooming, Passeios, Pet Sitting).
// Os preços e os serviços que se podem marcar vêm sempre do backend.
export const CONTEUDO_PETCARE = {
  grooming: {
    titulo: "Grooming",
    sub: "Banho, tosquia e cuidados de higiene para cães e gatos",
    tags: ["Domicílio ou loja", "60–90 min", "Cães e gatos"],
    foto: fotoGrooming,
    texto:
      "Deixe o grooming connosco. Usamos produtos adequados ao pelo e à pele do seu animal e adaptamos o ritmo ao seu feitio.",
    inclui: [
      "Banho com champô adequado ao pelo",
      "Secagem e escovagem",
      "Desembaraçar e remover pelo morto",
      "Corte de unhas",
      "Limpeza de ouvidos e olhos",
      "Tosquia (opcional, conforme a raça)",
      "Perfume final",
    ],
    nota: "Preços para cães até 30 kg. Pelo muito longo ou emaranhado pode ter acréscimo.",
    perguntas: [
      ["Preciso de algum espaço especial em casa?", "Basta uma casa de banho ou zona com ponto de água. Levamos o equipamento e os produtos."],
      ["Posso escolher quem trata do meu animal?", "Atribuímos automaticamente o primeiro profissional disponível nesse horário."],
      ["E se o meu animal for muito nervoso?", "Fazemos pausas e adaptamos o ritmo. Pode deixar notas no perfil do animal."],
    ],
    procura: ["banho", "tosquia", "grooming"],
  },
  passeios: {
    titulo: "Passeios",
    sub: "Exercício e companhia, com recolha e entrega em casa",
    tags: ["Domicílio", "30 ou 60 min", "Individual ou em grupo"],
    foto: fotoPasseios,
    texto:
      "Passeios à medida da energia do seu cão, com profissionais que o conhecem pelo nome e o devolvem a casa feliz.",
    inclui: [
      "Recolha e entrega em sua casa",
      "Passeio adaptado à energia do seu cão",
      "Água fresca e recolha de dejetos",
      "Fotos e resumo no final do passeio",
      "Individual ou em grupo pequeno (até 3 cães)",
    ],
    nota: "Os grupos são formados por cães compatíveis em porte e temperamento.",
    perguntas: [
      ["O meu cão pode passear com outros?", "Sim, em grupos de até 3 cães compatíveis. Também há passeios individuais."],
      ["E se chover?", "Adaptamos o percurso e a duração, sempre com a sua autorização."],
      ["Posso marcar passeios recorrentes?", "Pode marcar vários dias no mesmo carrinho."],
    ],
    procura: ["passeio"],
  },
  petsitting: {
    titulo: "Pet Sitting",
    sub: "Cuidados em sua casa enquanto está fora",
    tags: ["Domicílio", "Por hora ou por dia", "Cães e gatos"],
    foto: fotoPetSitting,
    texto:
      "O seu animal fica no conforto de casa, com visitas de alguém de confiança que cuida da rotina e envia notícias.",
    inclui: [
      "Alimentação e água nos horários habituais",
      "Brincadeira e carinho",
      "Passeio curto (cães)",
      "Limpeza da caixa de areia (gatos)",
      "Administração de medicação",
      "Fotos e atualizações durante a visita",
    ],
    nota: "Pernoitas sob consulta. Primeira visita de apresentação sem custo.",
    perguntas: [
      ["O sitter já conhece o meu animal?", "Pode pedir uma visita de apresentação sem custo antes da primeira marcação."],
      ["E se houver uma emergência?", "Contactamos de imediato o tutor e o veterinário indicado no perfil do animal."],
      ["Posso ter sempre o mesmo profissional?", "Pode pedir na marcação; atribuímos o profissional disponível nesse horário."],
    ],
    procura: ["pet sitting", "petsitting", "visita"],
  },
};

/** Qual das páginas do Figma corresponde a um serviço do backend (pelo nome), ou null */
export function tipoDoServico(servico) {
  if (!servico) return null;
  const nome = normalizar(servico.nome);
  return Object.keys(CONTEUDO_PETCARE).find((t) => CONTEUDO_PETCARE[t].procura.some((p) => nome.includes(p))) ?? null;
}
