import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import HomePage from "./pages/HomePage";
import LoginPage from "./pages/LoginPage";
import RegistoPage from "./pages/RegistoPage";
import LojaPage from "./pages/LojaPage";
import CarrinhoPage from "./pages/CarrinhoPage";
import PetCarePage from "./pages/PetCarePage";
import ContaLayout from "./pages/conta/ContaLayout";
import MeusAnimais from "./pages/conta/MeusAnimais";
import { DadosPessoais, Encomendas, Faturas, Favoritos, MarcacoesConta } from "./pages/conta/Seccoes";
import GestaoLayout from "./pages/gestao/GestaoLayout";
import Stock from "./pages/gestao/Stock";
import { Fornecedores, Integracoes, MarcacoesGestao, PainelGestao } from "./pages/gestao/Paginas";
import RotaProtegida from "./auth/RotaProtegida";
import { PERFIS_EQUIPA } from "./auth/perfis";
import { useAuth } from "./auth/AuthContext";
import TuttiChat from "./TuttiChat";

// Mesmos níveis que o backend exige em cada rota
const GESTORES = ["gestor", "admin"];

function App() {
  const { pathname } = useLocation();
  const { user } = useAuth();

  return (
    <>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/entrar" element={<LoginPage />} />
        <Route path="/registo" element={<RegistoPage />} />
        <Route path="/loja" element={<LojaPage />} />
        <Route path="/petcare" element={<PetCarePage />} />
        <Route path="/carrinho" element={<CarrinhoPage />} />

        {/* Área do cliente: só o perfil "cliente" */}
        <Route
          path="/conta"
          element={
            <RotaProtegida perfis={["cliente"]}>
              <ContaLayout />
            </RotaProtegida>
          }
        >
          <Route index element={<MeusAnimais />} />
          <Route path="dados" element={<DadosPessoais />} />
          <Route path="encomendas" element={<Encomendas />} />
          <Route path="marcacoes" element={<MarcacoesConta />} />
          <Route path="faturas" element={<Faturas />} />
          <Route path="favoritos" element={<Favoritos />} />
        </Route>

        {/* Área de gestão: funcionário, gestor e administrador, cada página com o seu nível */}
        <Route
          path="/gestao"
          element={
            <RotaProtegida perfis={PERFIS_EQUIPA}>
              <GestaoLayout />
            </RotaProtegida>
          }
        >
          <Route index element={<PainelGestao />} />
          <Route path="marcacoes" element={<MarcacoesGestao />} />
          <Route
            path="stock"
            element={
              <RotaProtegida perfis={GESTORES}>
                <Stock />
              </RotaProtegida>
            }
          />
          <Route
            path="fornecedores"
            element={
              <RotaProtegida perfis={GESTORES}>
                <Fornecedores />
              </RotaProtegida>
            }
          />
          <Route
            path="integracoes"
            element={
              <RotaProtegida perfis={["admin"]}>
                <Integracoes />
              </RotaProtegida>
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {/* O modo da Tutti vem do perfil da sessão. A key recria o chat (e apaga a conversa)
          quando alguém inicia ou termina sessão, para não passar mensagens de uma conta para outra. */}
      {!["/entrar", "/registo"].includes(pathname) && <TuttiChat key={user?.id ?? "visitante"} />}
    </>
  );
}

export default App;
