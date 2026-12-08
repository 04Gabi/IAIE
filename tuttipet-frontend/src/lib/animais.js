// Espécies que o cliente pode escolher, com o emoji que aparece no perfil quando o animal não tem foto.
export const ESPECIES = [
  { nome: "Cão", emoji: "🐶" },
  { nome: "Gato", emoji: "🐱" },
  { nome: "Periquito", emoji: "🦜" },
  { nome: "Pássaro", emoji: "🐦" },
  { nome: "Coelho", emoji: "🐰" },
  { nome: "Hamster", emoji: "🐹" },
  { nome: "Porquinho-da-índia", emoji: "🐹" },
  { nome: "Cobra", emoji: "🐍" },
  { nome: "Lagarto", emoji: "🦎" },
  { nome: "Tartaruga", emoji: "🐢" },
  { nome: "Peixe", emoji: "🐟" },
  { nome: "Cavalo", emoji: "🐴" },
  { nome: "Outro", emoji: "🐾" },
];

// Nomes antigos (dados de teste e animais criados antes desta lista)
const ANTIGOS = { Ave: "🐦", Roedor: "🐹", Réptil: "🦎", Papagaio: "🦜", Caturra: "🦜" };

export function emojiDe(especie) {
  return ESPECIES.find((e) => e.nome === especie)?.emoji ?? ANTIGOS[especie] ?? "🐾";
}

/**
 * Lê uma imagem escolhida no dispositivo, recorta-a ao centro em quadrado e
 * reduz para `lado` px em JPEG. Devolve um data URL pequeno (~15–30 KB) que
 * pode ir diretamente no campo foto_url.
 */
export function reduzirFoto(ficheiro, lado = 320) {
  return new Promise((resolve, reject) => {
    if (!ficheiro?.type?.startsWith("image/")) {
      reject(new Error("Escolha um ficheiro de imagem (JPG, PNG…)."));
      return;
    }
    const url = URL.createObjectURL(ficheiro);
    const img = new Image();
    img.onload = () => {
      const corte = Math.min(img.naturalWidth, img.naturalHeight);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = lado;
      canvas
        .getContext("2d")
        .drawImage(
          img,
          (img.naturalWidth - corte) / 2,
          (img.naturalHeight - corte) / 2,
          corte,
          corte,
          0,
          0,
          lado,
          lado,
        );
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Não foi possível ler esta imagem."));
    };
    img.src = url;
  });
}
