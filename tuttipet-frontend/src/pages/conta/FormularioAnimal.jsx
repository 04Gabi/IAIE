import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../auth/AuthContext";
import { ESPECIES, emojiDe, reduzirFoto } from "../../lib/animais";
const VAZIO = {
  nome: "",
  especie: "Cão",
  raca: "",
  sexo: "",
  data_nascimento: "",
  peso_kg: "",
  vacinas: "",
  notas: "",
  foto_url: "",
};

/** Janela para adicionar (animal = null) ou editar um animal. */
export default function FormularioAnimal({ animal, onFechar, onGuardado }) {
  const { pedido } = useAuth();
  const janela = useRef(null);
  const [dados, setDados] = useState(() =>
    animal ? Object.fromEntries(Object.keys(VAZIO).map((k) => [k, animal[k] ?? ""])) : VAZIO,
  );
  const [erro, setErro] = useState("");
  const [aGuardar, setAGuardar] = useState(false);

  // <dialog> nativo: prende o foco lá dentro e fecha com Esc
  useEffect(() => {
    janela.current?.showModal();
  }, []);

  const mudar = (campo) => (e) => setDados((d) => ({ ...d, [campo]: e.target.value }));

  async function escolherFoto(e) {
    const ficheiro = e.target.files?.[0];
    e.target.value = ""; // permite voltar a escolher o mesmo ficheiro
    if (!ficheiro) return;
    setErro("");
    try {
      const foto_url = await reduzirFoto(ficheiro);
      setDados((d) => ({ ...d, foto_url }));
    } catch (err) {
      setErro(err.message);
    }
  }

  // Animais antigos podem ter uma espécie que já não está na lista
  const especies = ESPECIES.some((e) => e.nome === dados.especie)
    ? ESPECIES
    : [...ESPECIES, { nome: dados.especie, emoji: emojiDe(dados.especie) }];

  async function guardar(e) {
    e.preventDefault();
    setErro("");
    setAGuardar(true);
    try {
      const body = { ...dados, foto_url: dados.foto_url || null, peso_kg: dados.peso_kg === "" ? null : Number(dados.peso_kg) };
      await pedido(animal ? `/api/client/animals/${animal.animal_id}` : "/api/client/animals", {
        method: animal ? "PUT" : "POST",
        body,
      });
      onGuardado();
    } catch (err) {
      setErro(err.message);
      setAGuardar(false);
    }
  }

  async function remover() {
    if (!window.confirm(`Remover ${animal.nome} da sua conta?`)) return;
    setAGuardar(true);
    try {
      await pedido(`/api/client/animals/${animal.animal_id}`, { method: "DELETE" });
      onGuardado();
    } catch (err) {
      setErro(err.message);
      setAGuardar(false);
    }
  }

  const hoje = new Date().toISOString().slice(0, 10);

  return (
    <dialog ref={janela} className="janela" onClose={onFechar} aria-labelledby="titulo-animal">
      <form onSubmit={guardar} className="janela__form">
        <h2 id="titulo-animal">{animal ? `Editar ${animal.nome}` : "Adicionar animal"}</h2>

        <div className="janela__perfil">
          <span className="janela__avatar">
            {dados.foto_url ? (
              <img src={dados.foto_url} alt={`Fotografia de ${dados.nome || "o animal"}`} />
            ) : (
              <span aria-hidden="true">{emojiDe(dados.especie)}</span>
            )}
          </span>
          <div className="janela__foto-acoes">
            <label className="botao botao--contorno-verde botao--compacto janela__escolher">
              {dados.foto_url ? "Trocar fotografia" : "Escolher fotografia"}
              <input type="file" accept="image/*" onChange={escolherFoto} />
            </label>
            {dados.foto_url && (
              <button type="button" className="janela__sem-foto" onClick={() => setDados((d) => ({ ...d, foto_url: "" }))}>
                Remover fotografia
              </button>
            )}
            <small>Sem fotografia, o perfil mostra o emoji da espécie.</small>
          </div>
        </div>

        <div className="janela__grelha">
          <label className="campo-conta campo-conta--largo">
            <span>Nome *</span>
            <input value={dados.nome} onChange={mudar("nome")} required maxLength={60} autoFocus />
          </label>
          <label className="campo-conta">
            <span>Espécie *</span>
            <select value={dados.especie} onChange={mudar("especie")} required>
              {especies.map((e) => (
                <option key={e.nome} value={e.nome}>
                  {e.emoji} {e.nome}
                </option>
              ))}
            </select>
          </label>
          <label className="campo-conta">
            <span>Raça</span>
            <input value={dados.raca} onChange={mudar("raca")} placeholder="ex: Europeu comum" />
          </label>
          <label className="campo-conta">
            <span>Sexo</span>
            <select value={dados.sexo} onChange={mudar("sexo")}>
              <option value="">—</option>
              <option>Macho</option>
              <option>Fêmea</option>
            </select>
          </label>
          <label className="campo-conta">
            <span>Data de nascimento</span>
            <input type="date" value={dados.data_nascimento} onChange={mudar("data_nascimento")} max={hoje} />
          </label>
          <label className="campo-conta">
            <span>Peso (kg)</span>
            <input type="number" min="0.01" step="0.01" value={dados.peso_kg} onChange={mudar("peso_kg")} />
          </label>
          <label className="campo-conta">
            <span>Vacinas</span>
            <input value={dados.vacinas} onChange={mudar("vacinas")} placeholder="ex: Em dia" />
          </label>
          <label className="campo-conta campo-conta--largo">
            <span>Notas</span>
            <textarea
              value={dados.notas}
              onChange={mudar("notas")}
              rows={2}
              placeholder="Alergias, medos, cuidados especiais…"
            />
          </label>
        </div>

        {erro && (
          <p className="janela__erro" role="alert">
            {erro}
          </p>
        )}

        <div className="janela__acoes">
          {animal && (
            <button type="button" className="janela__remover" onClick={remover} disabled={aGuardar}>
              Remover animal
            </button>
          )}
          <button
            type="button"
            className="botao botao--contorno-verde botao--compacto"
            onClick={() => janela.current?.close()}
          >
            Cancelar
          </button>
          <button type="submit" className="botao botao--laranja botao--compacto" disabled={aGuardar}>
            {aGuardar ? "A guardar…" : "Guardar"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
