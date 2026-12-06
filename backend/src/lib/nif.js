// Validação do NIF português (9 dígitos + dígito de controlo módulo 11).
// Mesma regra que o nó "Validar NIF" do WF1 no n8n.
export function validarNIF(valor) {
  const nif = String(valor ?? "").trim();
  if (!/^\d{9}$/.test(nif)) return false;
  if (![1, 2, 3, 5, 6, 8, 9].includes(Number(nif[0]))) return false;

  let soma = 0;
  for (let i = 0; i < 8; i++) soma += Number(nif[i]) * (9 - i);
  const resto = soma % 11;
  const controlo = resto < 2 ? 0 : 11 - resto;
  return controlo === Number(nif[8]);
}
