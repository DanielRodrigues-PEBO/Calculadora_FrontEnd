// ===== Navegação entre abas =====
document.querySelectorAll("nav button").forEach(botao => {
  botao.addEventListener("click", () => {
    document.querySelectorAll("nav button").forEach(b => b.classList.remove("ativo"));
    document.querySelectorAll(".card").forEach(c => c.classList.remove("ativo"));
    botao.classList.add("ativo");
    document.getElementById(botao.dataset.alvo).classList.add("ativo");
  });
});

// ===== Utilitários =====
const num = id => parseFloat(document.getElementById(id).value);
const brl = v => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function mostrar(id, html, erro = false) {
  const el = document.getElementById(id);
  el.innerHTML = html;
  el.className = "resultado mostrar" + (erro ? " erro" : "");
}

// ===== IMC =====
function calcularIMC() {
  const peso = num("imcPeso");
  const altura = num("imcAltura") / 100;

  if (!peso || !altura || peso <= 0 || altura <= 0) {
    return mostrar("resIMC", "Preencha peso e altura com valores válidos.", true);
  }

  const imc = peso / (altura * altura);
  let classe;
  if (imc < 18.5) classe = "Abaixo do peso";
  else if (imc < 25) classe = "Peso normal";
  else if (imc < 30) classe = "Sobrepeso";
  else if (imc < 35) classe = "Obesidade grau I";
  else if (imc < 40) classe = "Obesidade grau II";
  else classe = "Obesidade grau III";

  const pesoMin = 18.5 * altura * altura;
  const pesoMax = 24.9 * altura * altura;

  mostrar("resIMC", `
    <div>Seu IMC é</div>
    <div class="destaque">${imc.toFixed(1)}</div>
    <div><strong>${classe}</strong></div>
    <p class="nota">Faixa de peso ideal para sua altura:
      ${pesoMin.toFixed(1)} kg a ${pesoMax.toFixed(1)} kg</p>
  `);
}

// ===== TMB (Mifflin-St Jeor) =====
function calcularTMB() {
  const sexo = document.getElementById("tmbSexo").value;
  const idade = num("tmbIdade");
  const peso = num("tmbPeso");
  const altura = num("tmbAltura");
  const fator = num("tmbAtividade");

  if (!idade || !peso || !altura || idade <= 0 || peso <= 0 || altura <= 0) {
    return mostrar("resTMB", "Preencha idade, peso e altura corretamente.", true);
  }

  const base = 10 * peso + 6.25 * altura - 5 * idade;
  const tmb = sexo === "m" ? base + 5 : base - 161;
  const gasto = tmb * fator;

  mostrar("resTMB", `
    <div>Sua Taxa Metabólica Basal</div>
    <div class="destaque">${Math.round(tmb)} kcal/dia</div>
    <table>
      <tr><td>Gasto diário total estimado</td><td>${Math.round(gasto)} kcal</td></tr>
      <tr><td>Para perder peso (−500 kcal)</td><td>${Math.round(gasto - 500)} kcal</td></tr>
      <tr><td>Para ganhar peso (+500 kcal)</td><td>${Math.round(gasto + 500)} kcal</td></tr>
    </table>
    <p class="nota">Fórmula de Mifflin-St Jeor.</p>
  `);
}

// ===== Salário Líquido =====
const TABELAS = {
  // INSS progressivo: [teto da faixa, alíquota]
  inss: [
    [1621.00, 0.075],
    [2902.84, 0.09],
    [4354.27, 0.12],
    [8475.55, 0.14]
  ],
  // IRRF mensal: [limite, alíquota, parcela a deduzir]
  irrf: [
    [2428.80, 0, 0],
    [2826.65, 0.075, 182.16],
    [3751.05, 0.15, 394.16],
    [4664.68, 0.225, 675.49],
    [Infinity, 0.275, 908.73]
  ],
  deducaoDependente: 189.59,
  descontoSimplificado: 607.20,
  // Redução da Lei 15.270/2025 (isenção até R$ 5.000)
  reducaoLimiteIsencao: 5000,
  reducaoLimiteFinal: 7350,
  reducaoConstante: 978.62,
  reducaoFator: 0.133145
};

function calcularINSS(salario) {
  let inss = 0, anterior = 0;
  for (const [teto, aliquota] of TABELAS.inss) {
    if (salario > anterior) {
      inss += (Math.min(salario, teto) - anterior) * aliquota;
      anterior = teto;
    }
  }
  return inss;
}

function impostoTabela(base) {
  for (const [limite, aliquota, deducao] of TABELAS.irrf) {
    if (base <= limite) return Math.max(base * aliquota - deducao, 0);
  }
  return 0;
}

function calcularIRRF(bruto, inss, dependentes) {
  // Deduções legais x desconto simplificado: usa o mais vantajoso
  const deducoesLegais = inss + dependentes * TABELAS.deducaoDependente;
  const deducao = Math.max(deducoesLegais, TABELAS.descontoSimplificado);
  const base = Math.max(bruto - deducao, 0);
  let ir = impostoTabela(base);

  // Redutor aplicado sobre o rendimento bruto
  if (bruto <= TABELAS.reducaoLimiteIsencao) {
    ir = 0;
  } else if (bruto <= TABELAS.reducaoLimiteFinal) {
    const reducao = TABELAS.reducaoConstante - TABELAS.reducaoFator * bruto;
    ir = Math.max(ir - Math.max(reducao, 0), 0);
  }
  return { ir, base };
}

function calcularSalario() {
  const bruto = num("salBruto");
  const dependentes = Math.max(parseInt(document.getElementById("salDependentes").value) || 0, 0);
  const outros = Math.max(num("salDescontos") || 0, 0);

  if (!bruto || bruto <= 0) {
    return mostrar("resSalario", "Informe um salário bruto válido.", true);
  }

  const inss = calcularINSS(bruto);
  const { ir, base } = calcularIRRF(bruto, inss, dependentes);
  const liquido = bruto - inss - ir - outros;
  const aliquotaEfetiva = ((inss + ir) / bruto) * 100;

  mostrar("resSalario", `
    <div>Salário líquido</div>
    <div class="destaque">${brl(liquido)}</div>
    <table>
      <tr><td>Salário bruto</td><td>${brl(bruto)}</td></tr>
      <tr><td>INSS</td><td>− ${brl(inss)}</td></tr>
      <tr><td>Base de cálculo IRRF</td><td>${brl(base)}</td></tr>
      <tr><td>IRRF</td><td>− ${brl(ir)}</td></tr>
      <tr><td>Outros descontos</td><td>− ${brl(outros)}</td></tr>
      <tr><td>Alíquota efetiva (INSS + IR)</td><td>${aliquotaEfetiva.toFixed(2)}%</td></tr>
    </table>
  `);
}

// ===== Eventos dos botões e tecla Enter =====
document.getElementById("btnIMC").addEventListener("click", calcularIMC);
document.getElementById("btnTMB").addEventListener("click", calcularTMB);
document.getElementById("btnSalario").addEventListener("click", calcularSalario);

document.querySelectorAll("input").forEach(input => {
  input.addEventListener("keydown", e => {
    if (e.key === "Enter") {
      input.closest(".card").querySelector(".btn-calcular").click();
    }
  });
});