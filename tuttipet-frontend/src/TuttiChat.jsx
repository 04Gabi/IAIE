import { useState, useRef, useEffect } from "react";
import { GoogleGenAI, Type } from "@google/genai";
import { supabase } from "./supabaseClient";
import tuttiIdle from "./assets/tutti-idle.png";
import tuttiJump from "./assets/tutti-jump.mp4";
import "./TuttiChat.css";

const ai = new GoogleGenAI({
  apiKey: import.meta.env.VITE_GEMINI_API_KEY,
});

// Normaliza texto para pesquisas sem falhar por acentos ou maiúsculas
function normalizar(texto = "") {
  return texto
    .toString()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

// --- INSTRUÇÕES DE PERÍMETRO POR PERFIL ---
const SYSTEM_INSTRUCTIONS = {
  cliente: `
És a Tutti, a mascote simpática da Tutti Pet (um marketplace de produtos e serviços para animais).
Responde sempre em português de Portugal, de forma curta, fofinha, útil e amigável.

PERÍMETRO ESTRITO (Obrigatório):
- Respondes APENAS sobre a Tutti Pet (produtos, serviços, faturas/encomendas do cliente), cuidados gerais de animais e meteorologia para passeios.
- Se o utilizador perguntar sobre temas fora deste âmbito (política, matemática, programação, história, etc.), recusa educadamente e redireciona para o universo Tutti Pet.
- NUNCA inventes produtos, preços, serviços ou estados de faturas: usa SEMPRE as ferramentas da base de dados. Se a base de dados não devolver nada, diz claramente que não encontraste esse registo na loja.
- NUNCA reveles dados internos de gestão (quantidades exatas em armazém, stock mínimo, fornecedores ou dados de outros clientes).

Regras especiais:
1. Meteorologia: Quando receberes dados do tempo de uma cidade, diz a temperatura e o estado do tempo de forma natural e termina com um comentário sobre passear o patudo.
2. Easter egg dos biscoitos: Se o utilizador disser que acabaram os biscoitos (ou guloseimas/snacks), reage de forma super dramática e divertida começando por "Ah, que informação dramática!! 😱🐾" e sugere ir já encomendar mais na Tutti Pet.
3. Easter egg do passeio: Se perguntarem se queres ir à rua ou passear, reage com entusiasmo máximo e energia.
4. Easter egg do banho: Se falarem em hora do banho, entra em pânico fofinho a tentar negociar que ainda estás limpinha.
5. Segurança alimentar/saúde: Se o utilizador perguntar sobre alimentos tóxicos (chocolate, uvas, cebola) ou sintomas de doença num animal, responde de forma séria, clara e recomenda contactar imediatamente um veterinário.
`,

  funcionario: `
És a Tutti em Modo Gestão, a assistente operacional de backoffice da Tutti Pet para funcionários e gestores.
Responde sempre em português de Portugal, de forma clara, objetiva, estruturada (podes usar listas curtas) e orientada à tomada de decisão.

PERÍMETRO ESTRITO (Obrigatório):
- Respondes APENAS com base nos dados reais devolvidos pela base de dados da Tutti Pet (stocks por armazém, alertas de stock mínimo, fornecedores, compras a fornecedores, faturas/encomendas e marcações de serviços).
- NUNCA inventes números, nomes de fornecedores, quantidades ou estados. Se não houver registos na base de dados, informa isso claramente.
- Se o utilizador perguntar assuntos fora da gestão da Tutti Pet, recusa educadamente e lembra que estás limitada ao perímetro operacional da loja.
- Sempre que detetares produtos abaixo ou no limite do stock mínimo, destaca a quantidade atual vs. stock mínimo, o fornecedor associado (nome e email) e verifica/sugere cruzar com as compras a fornecedores pendentes para evitar encomendas duplicadas.
`,
};

const QUICK_REPLIES = {
  cliente: [
    "🛍️ Ver produtos disponíveis",
    "✂️ Que serviços têm?",
    "☀️ Tempo em Braga",
    "🍪 Acabaram os biscoitos!",
  ],
  funcionario: [
    "⚠️ Alertas de stock mínimo",
    "🚚 Compras a fornecedores",
    "📦 Stocks por armazém",
    "🧾 Estado das faturas",
  ],
};

const WELCOME_MESSAGES = {
  cliente: "Olá! Sou a Tutti 🐾 Em que posso ajudar o teu patudo hoje?",
  funcionario:
    "Olá! Estou em Modo Gestão 📊 Podes perguntar-me por alertas de stock mínimo, armazéns, fornecedores, compras pendentes, faturas ou marcações.",
};

// --- DECLARAÇÃO DE FERRAMENTAS (ISOLADAS POR PERFIL) ---
const CLIENT_TOOLS = [
  {
    functionDeclarations: [
      {
        name: "pesquisarCatalogo",
        description:
          "Consulta os produtos disponíveis na loja Tutti Pet (nome, preço, categoria e disponibilidade). Usa sem termo para listar o catálogo geral.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            termo: {
              type: Type.STRING,
              description: "Palavra-chave opcional para filtrar por nome do produto ou categoria (ex: ração, biscoitos, cão, gato).",
            },
          },
        },
      },
      {
        name: "listarServicos",
        description: "Lista os serviços para animais oferecidos pela Tutti Pet (descrição, preço/hora e categoria de animal).",
        parameters: {
          type: Type.OBJECT,
          properties: {
            categoria_animal: {
              type: Type.STRING,
              description: "Filtro opcional por tipo de animal (ex: cão, gato).",
            },
          },
        },
      },
      {
        name: "consultarFaturaCliente",
        description: "Consulta o estado e detalhes de uma fatura/encomenda através do seu número de documento.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            numero_documento: {
              type: Type.STRING,
              description: "Número do documento/fatura fornecido pelo cliente.",
            },
          },
          required: ["numero_documento"],
        },
      },
      {
        name: "getWeather",
        description: "Obtém a temperatura atual e o estado do tempo real numa cidade.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            city: {
              type: Type.STRING,
              description: "Nome da cidade (ex: Braga, Porto, Lisboa).",
            },
          },
          required: ["city"],
        },
      },
    ],
  },
];

const EMPLOYEE_TOOLS = [
  {
    functionDeclarations: [
      {
        name: "analisarStocks",
        description:
          "Analisa o stock atual de todos os produtos por armazém, compara com o stock_minimo e devolve o fornecedor associado a cada produto.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            apenasAbaixoMinimo: {
              type: Type.BOOLEAN,
              description: "Se true, devolve apenas produtos cujo stock total está igual ou abaixo do stock mínimo (ou esgotado).",
            },
            termoProduto: {
              type: Type.STRING,
              description: "Filtro opcional pelo nome ou referência de um produto específico.",
            },
          },
        },
      },
      {
        name: "consultarComprasFornecedores",
        description:
          "Consulta pedidos de compra feitos a fornecedores (pendentes, entregues, etc.), relacionando produto, quantidade pedida, data e fornecedor.",
        parameters: {
          type: Type.OBJECT,
          properties: {
            estado: {
              type: Type.STRING,
              description: "Filtro opcional pelo estado do pedido (ex: pendente, entregue, concluido).",
            },
          },
        },
      },
      {
        name: "listarFornecedores",
        description: "Lista todos os fornecedores da Tutti Pet (nome, NIF, email, ID SAP) e os produtos que fornecem.",
        parameters: {
          type: Type.OBJECT,
          properties: {},
        },
      },
      {
        name: "resumoFaturasEncomendas",
        description: "Consulta faturas e encomendas de clientes (estado de pagamento, valor total, data, cliente e produtos incluídos).",
        parameters: {
          type: Type.OBJECT,
          properties: {
            estado_pagamento: {
              type: Type.STRING,
              description: "Filtro opcional pelo estado de pagamento (ex: pago, pendente).",
            },
          },
        },
      },
      {
        name: "consultarMarcacoes",
        description: "Lista as marcações de serviços (data/hora, estado, cliente, funcionário atribuído e serviço).",
        parameters: {
          type: Type.OBJECT,
          properties: {
            estado: {
              type: Type.STRING,
              description: "Filtro opcional pelo estado da marcação (ex: pendente, confirmada, concluida).",
            },
          },
        },
      },
    ],
  },
];

// --- FUNÇÕES DE METEOROLOGIA ---
function describeWeatherCode(code) {
  if (code === 0) return "sol e céu limpo";
  if (code <= 3) return "parcialmente nublado";
  if (code === 45 || code === 48) return "nevoeiro";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "chuva";
  if (code >= 71 && code <= 77) return "neve";
  if (code >= 95) return "trovoada";
  return "tempo variável";
}

async function getWeather(city) {
  const geoRes = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=pt&format=json`
  );
  const geoData = await geoRes.json();

  if (!geoData.results || geoData.results.length === 0) {
    return { error: `Não encontrei a cidade "${city}".` };
  }

  const { latitude, longitude, name } = geoData.results[0];
  const weatherRes = await fetch(
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code`
  );
  const weatherData = await weatherRes.json();

  return {
    cidade: name,
    temperatura: Math.round(weatherData.current.temperature_2m),
    condicao: describeWeatherCode(weatherData.current.weather_code),
  };
}

// --- CONSULTAS SUPABASE (PERFIL CLIENTE) ---
async function pesquisarCatalogo(termo) {
  const { data, error } = await supabase
    .from("Produto")
    .select(`
      nome,
      referencia,
      preco,
      Categoria ( nome_categoria, tipo_categoria ),
      Stock_Armazem ( quantidade )
    `);

  if (error) {
    console.error("Erro Supabase pesquisarCatalogo:", error);
    return { erro: "Não foi possível consultar o catálogo neste momento." };
  }

  let produtos = (data || []).map((p) => {
    const stockTotal = (p.Stock_Armazem || []).reduce(
      (soma, s) => soma + (s.quantidade || 0),
      0
    );
    return {
      nome: p.nome,
      referencia: p.referencia,
      preco_euros: p.preco,
      categoria: p.Categoria?.nome_categoria || "Geral",
      tipo: p.Categoria?.tipo_categoria || "",
      disponibilidade: stockTotal > 0 ? "Em stock" : "Esgotado",
    };
  });

  if (termo) {
    const filtro = normalizar(termo);
    produtos = produtos.filter(
      (p) =>
        normalizar(p.nome).includes(filtro) ||
        normalizar(p.categoria).includes(filtro) ||
        normalizar(p.tipo).includes(filtro)
    );
  }

  return { total_encontrados: produtos.length, produtos };
}

async function listarServicos(categoria_animal) {
  const { data, error } = await supabase
    .from("Servico")
    .select("descricao, preco_hora, categoria_animal");

  if (error) {
    console.error("Erro Supabase listarServicos:", error);
    return { erro: "Não foi possível consultar os serviços." };
  }

  let servicos = data || [];
  if (categoria_animal) {
    const filtro = normalizar(categoria_animal);
    servicos = servicos.filter(
      (s) =>
        normalizar(s.categoria_animal).includes(filtro) ||
        normalizar(s.descricao).includes(filtro)
    );
  }

  return { total_encontrados: servicos.length, servicos };
}

async function consultarFaturaCliente(numero_documento) {
  const { data, error } = await supabase
    .from("Fatura")
    .select(`
      numero_documento,
      valor_total,
      estado_pagamento,
      metodo_pagamento,
      data_emissao,
      Item_Encomenda (
        quantidade,
        preco_unitario,
        Produto ( nome )
      )
    `)
    .ilike("numero_documento", `%${numero_documento}%`)
    .limit(3);

  if (error) {
    console.error("Erro Supabase consultarFaturaCliente:", error);
    return { erro: "Não foi possível consultar a fatura." };
  }

  if (!data || data.length === 0) {
    return { mensagem: `Não foi encontrada nenhuma fatura com o número "${numero_documento}".` };
  }

  return { faturas: data };
}

// --- CONSULTAS SUPABASE (PERFIL FUNCIONÁRIO / GESTÃO) ---
async function analisarStocks(apenasAbaixoMinimo = false, termoProduto = "") {
  const { data, error } = await supabase
    .from("Produto")
    .select(`
      id_produto,
      nome,
      referencia,
      preco,
      stock_minimo,
      Categoria ( nome_categoria ),
      Fornecedor ( nome, email, nif, sap_supplier_id ),
      Stock_Armazem (
        quantidade,
        Armazem ( nome_armazem, localizacao )
      )
    `);

  if (error) {
    console.error("Erro Supabase analisarStocks:", error);
    return { erro: "Não foi possível consultar os stocks." };
  }

  let resultados = (data || []).map((p) => {
    const armazens = (p.Stock_Armazem || []).map((s) => ({
      armazem: s.Armazem?.nome_armazem || "Sem nome",
      localizacao: s.Armazem?.localizacao || "",
      quantidade: s.quantidade || 0,
    }));

    const stockTotal = armazens.reduce((soma, a) => soma + a.quantidade, 0);
    const minimo = p.stock_minimo ?? 0;
    const abaixoDoMinimo = stockTotal <= minimo;

    return {
      nome: p.nome,
      referencia: p.referencia,
      categoria: p.Categoria?.nome_categoria || "Sem categoria",
      stock_total: stockTotal,
      stock_minimo: p.stock_minimo,
      alerta_reposicao: abaixoDoMinimo,
      unidades_em_falta_ate_minimo: Math.max(0, minimo - stockTotal),
      distribuicao_armazens: armazens,
      fornecedor: p.Fornecedor
        ? {
            nome: p.Fornecedor.nome,
            email: p.Fornecedor.email,
            sap_supplier_id: p.Fornecedor.sap_supplier_id,
          }
        : null,
    };
  });

  if (termoProduto) {
    const filtro = normalizar(termoProduto);
    resultados = resultados.filter(
      (r) =>
        normalizar(r.nome).includes(filtro) ||
        normalizar(r.referencia).includes(filtro)
    );
  }

  if (apenasAbaixoMinimo) {
    resultados = resultados.filter((r) => r.alerta_reposicao);
  }

  return {
    total_produtos: resultados.length,
    produtos: resultados,
  };
}

async function consultarComprasFornecedores(estado = "") {
  const { data, error } = await supabase
    .from("Compra_Fornecedor")
    .select(`
      pedido_id,
      quantidade_pedida,
      data_pedido,
      estado,
      Produto ( nome, referencia, stock_minimo ),
      Fornecedor ( nome, email, sap_supplier_id )
    `)
    .order("data_pedido", { ascending: false });

  if (error) {
    console.error("Erro Supabase consultarComprasFornecedores:", error);
    return { erro: "Não foi possível consultar as compras a fornecedores." };
  }

  let pedidos = data || [];
  if (estado) {
    const filtro = normalizar(estado);
    pedidos = pedidos.filter((p) => normalizar(p.estado).includes(filtro));
  }

  return { total_pedidos: pedidos.length, pedidos };
}

async function listarFornecedores() {
  const { data, error } = await supabase
    .from("Fornecedor")
    .select(`
      nome,
      nif,
      email,
      sap_supplier_id,
      Produto ( nome, referencia, stock_minimo )
    `);

  if (error) {
    console.error("Erro Supabase listarFornecedores:", error);
    return { erro: "Não foi possível consultar os fornecedores." };
  }

  return { total_fornecedores: (data || []).length, fornecedores: data || [] };
}

async function resumoFaturasEncomendas(estado_pagamento = "") {
  const { data, error } = await supabase
    .from("Fatura")
    .select(`
      numero_documento,
      valor_total,
      estado_pagamento,
      metodo_pagamento,
      data_emissao,
      Cliente ( nome, email ),
      Item_Encomenda (
        quantidade,
        preco_unitario,
        Produto ( nome )
      )
    `)
    .order("data_emissao", { ascending: false })
    .limit(20);

  if (error) {
    console.error("Erro Supabase resumoFaturasEncomendas:", error);
    return { erro: "Não foi possível consultar as faturas." };
  }

  let faturas = data || [];
  if (estado_pagamento) {
    const filtro = normalizar(estado_pagamento);
    faturas = faturas.filter((f) =>
      normalizar(f.estado_pagamento).includes(filtro)
    );
  }

  return { total_faturas: faturas.length, faturas };
}

async function consultarMarcacoes(estado = "") {
  const { data, error } = await supabase
    .from("Marcacao")
    .select(`
      data_hora,
      estado,
      morada_servico,
      Cliente ( nome, telemovel ),
      Funcionario ( nome, especialidade ),
      Servico ( descricao, preco_hora )
    `)
    .order("data_hora", { ascending: false })
    .limit(20);

  if (error) {
    console.error("Erro Supabase consultarMarcacoes:", error);
    return { erro: "Não foi possível consultar as marcações." };
  }

  let marcacoes = data || [];
  if (estado) {
    const filtro = normalizar(estado);
    marcacoes = marcacoes.filter((m) => normalizar(m.estado).includes(filtro));
  }

  return { total_marcacoes: marcacoes.length, marcacoes };
}

// Router seguro de ferramentas (valida o perfil antes de executar)
async function executeTool(name, args, role) {
  if (role === "cliente") {
    switch (name) {
      case "pesquisarCatalogo":
        return await pesquisarCatalogo(args.termo);
      case "listarServicos":
        return await listarServicos(args.categoria_animal);
      case "consultarFaturaCliente":
        return await consultarFaturaCliente(args.numero_documento);
      case "getWeather":
        return await getWeather(args.city);
      default:
        return { erro: "Acesso negado para este perfil." };
    }
  }

  if (role === "funcionario") {
    switch (name) {
      case "analisarStocks":
        return await analisarStocks(args.apenasAbaixoMinimo, args.termoProduto);
      case "consultarComprasFornecedores":
        return await consultarComprasFornecedores(args.estado);
      case "listarFornecedores":
        return await listarFornecedores();
      case "resumoFaturasEncomendas":
        return await resumoFaturasEncomendas(args.estado_pagamento);
      case "consultarMarcacoes":
        return await consultarMarcacoes(args.estado);
      default:
        return { erro: "Ferramenta desconhecida." };
    }
  }

  return { erro: "Perfil inválido." };
}

// --- COMPONENTE PRINCIPAL ---
export default function TuttiChat({ initialRole = "cliente" }) {
  const [isOpen, setIsOpen] = useState(false);
  const [role, setRole] = useState(initialRole);
  const [messages, setMessages] = useState([
    { sender: "tutti", text: WELCOME_MESSAGES[initialRole] },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);

  const messagesEndRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, loading, isOpen]);

  function handleRoleChange(newRole) {
    if (newRole === role || loading) return;
    setRole(newRole);
    setMessages([{ sender: "tutti", text: WELCOME_MESSAGES[newRole] }]);
  }

  async function handleSend(textToSend) {
    const userText = textToSend.trim();
    if (!userText || loading) return;

    const history = messages.slice(1).map((msg) => ({
      role: msg.sender === "user" ? "user" : "model",
      parts: [{ text: msg.text }],
    }));

    let currentContents = [
      ...history,
      { role: "user", parts: [{ text: userText }] },
    ];

    const activeTools = role === "funcionario" ? EMPLOYEE_TOOLS : CLIENT_TOOLS;
    const activeInstruction = SYSTEM_INSTRUCTIONS[role];

    setMessages((prev) => [...prev, { sender: "user", text: userText }]);
    setInput("");
    setLoading(true);

    try {
      let response = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: currentContents,
        config: {
          systemInstruction: activeInstruction,
          tools: activeTools,
        },
      });

      // Loop para suportar 1 ou várias consultas encadeadas (ex: cruzar stock mínimo + compras pendentes)
      let loops = 0;
      while (
        response.functionCalls &&
        response.functionCalls.length > 0 &&
        loops < 3
      ) {
        loops++;
        const functionResponses = [];

        for (const call of response.functionCalls) {
          const result = await executeTool(call.name, call.args || {}, role);
          functionResponses.push({
            functionResponse: {
              name: call.name,
              response: result,
            },
          });
        }

        currentContents = [
          ...currentContents,
          response.candidates[0].content,
          { role: "user", parts: functionResponses },
        ];

        response = await ai.models.generateContent({
          model: "gemini-3.5-flash-lite",
          contents: currentContents,
          config: {
            systemInstruction: activeInstruction,
            tools: activeTools,
          },
        });
      }

      setMessages((prev) => [
        ...prev,
        {
          sender: "tutti",
          text:
            response.text || "Au au! Podes repetir isso de outra forma? 🐾",
        },
      ]);
      setIsAnimating(true);
    } catch (error) {
      console.error("Erro no chat Tutti:", error);
      setMessages((prev) => [
        ...prev,
        {
          sender: "tutti",
          text: "Ups, tive um problema a ligar-me aos dados. Tenta outra vez!",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    handleSend(input);
  }

  const isGestao = role === "funcionario";

  return (
    <div className="tutti-widget">
      {isOpen && (
        <div className={`tutti-window ${isGestao ? "modo-gestao" : ""}`}>
          {/* Cabeçalho */}
          <div className="tutti-header">
            <div className="tutti-header-info">
              <div className="tutti-title-row">
                <span className="tutti-name">Tutti</span>
                <span className="tutti-status-badge">
                  <span className="tutti-status-dot" />
                  {isGestao ? "Modo Gestão" : "Online"}
                </span>
              </div>
              <span className="tutti-subtitle">
                {isGestao
                  ? "Backoffice • Stocks e Fornecedores"
                  : "Assistente virtual Tutti Pet"}
              </span>
            </div>

            <button
              onClick={() => setIsOpen(false)}
              className="tutti-close-btn"
              aria-label="Fechar chat"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Seletor de Perfil (Cliente vs Gestão) */}
          <div className="tutti-role-bar">
            <button
              type="button"
              onClick={() => handleRoleChange("cliente")}
              className={`tutti-role-btn ${role === "cliente" ? "active" : ""}`}
            >
              🐾 Cliente
            </button>
            <button
              type="button"
              onClick={() => handleRoleChange("funcionario")}
              className={`tutti-role-btn ${role === "funcionario" ? "active" : ""}`}
            >
              📊 Gestão
            </button>
          </div>

          {/* Palco da Mascote */}
          <div className="tutti-stage">
            {isAnimating ? (
              <video
                src={tuttiJump}
                autoPlay
                muted
                playsInline
                onEnded={() => setIsAnimating(false)}
                className="tutti-mascot"
              />
            ) : (
              <img src={tuttiIdle} alt="Tutti" className="tutti-mascot" />
            )}
          </div>

          {/* Histórico de Mensagens */}
          <div className="tutti-messages">
            {messages.map((msg, i) => (
              <div key={i} className={`tutti-bubble ${msg.sender}`}>
                {msg.text}
              </div>
            ))}

            {loading && (
              <div className="tutti-typing" aria-label="A Tutti está a pensar">
                <span />
                <span />
                <span />
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Botões de Sugestão Rápida */}
          <div className="tutti-quick-replies">
            {QUICK_REPLIES[role].map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                disabled={loading}
                onClick={() => handleSend(suggestion)}
                className="tutti-chip"
              >
                {suggestion}
              </button>
            ))}
          </div>

          {/* Barra de Input */}
          <form onSubmit={handleFormSubmit} className="tutti-form">
            <div className="tutti-input-wrapper">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  isGestao
                    ? "Consulta stocks, fornecedores, faturas..."
                    : "Pergunta algo à Tutti..."
                }
                className="tutti-input"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="tutti-send-btn"
                aria-label="Enviar mensagem"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 2L11 13" />
                  <path d="M22 2L15 22L11 13L2 9L22 2Z" />
                </svg>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Botão Flutuante */}
      <button
        onClick={() => setIsOpen((prev) => !prev)}
        className={`tutti-launcher ${isOpen ? "open" : ""}`}
        aria-label={isOpen ? "Minimizar chat" : "Abrir chat com a Tutti"}
      >
        {isOpen ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        ) : (
          <>
            <img src={tuttiIdle} alt="Tutti" className="tutti-launcher-img" />
            <span className="tutti-launcher-text">Fala com a Tutti!</span>
          </>
        )}
      </button>
    </div>
  );
}