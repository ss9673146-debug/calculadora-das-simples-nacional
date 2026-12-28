// Cálculo do DAS do Simples Nacional (Anexos I a V da LC 123/2006,
// redação da LC 155/2016, vigente desde 01/01/2018).
//
// Todo o cálculo é feito em centavos com BigInt, para não ter erro de
// arredondamento de ponto flutuante. As alíquotas nominais ficam em
// centésimos de ponto percentual (730 = 7,30%).

const FAIXAS_RBT12 = [
  18_000_000n, // até R$ 180.000,00
  36_000_000n, // até R$ 360.000,00
  72_000_000n, // até R$ 720.000,00
  180_000_000n, // até R$ 1.800.000,00
  360_000_000n, // até R$ 3.600.000,00
  480_000_000n, // até R$ 4.800.000,00
];

// [alíquota nominal em centésimos de %, parcela a deduzir em centavos]
export const ANEXOS = {
  I: {
    nome: 'Anexo I - Comércio',
    faixas: [
      [400n, 0n],
      [730n, 594_000n],
      [950n, 1_386_000n],
      [1070n, 2_250_000n],
      [1430n, 8_730_000n],
      [1900n, 37_800_000n],
    ],
  },
  II: {
    nome: 'Anexo II - Indústria',
    faixas: [
      [450n, 0n],
      [780n, 594_000n],
      [1000n, 1_386_000n],
      [1120n, 2_250_000n],
      [1470n, 8_550_000n],
      [3000n, 72_000_000n],
    ],
  },
  III: {
    nome: 'Anexo III - Serviços e locação de bens móveis',
    faixas: [
      [600n, 0n],
      [1120n, 936_000n],
      [1350n, 1_764_000n],
      [1600n, 3_564_000n],
      [2100n, 12_564_000n],
      [3300n, 64_800_000n],
    ],
  },
  IV: {
    nome: 'Anexo IV - Serviços do § 5º-C do art. 18',
    faixas: [
      [450n, 0n],
      [900n, 810_000n],
      [1020n, 1_242_000n],
      [1400n, 3_978_000n],
      [2200n, 18_378_000n],
      [3300n, 82_800_000n],
    ],
  },
  V: {
    nome: 'Anexo V - Serviços do § 5º-I do art. 18',
    faixas: [
      [1550n, 0n],
      [1800n, 450_000n],
      [1950n, 990_000n],
      [2050n, 1_710_000n],
      [2300n, 6_210_000n],
      [3050n, 54_000_000n],
    ],
  },
};

export const LIMITE_SIMPLES_CENTAVOS = FAIXAS_RBT12[5];
export const SUBLIMITE_ICMS_ISS_CENTAVOS = FAIXAS_RBT12[4];

/**
 * Converte um valor em reais para centavos (BigInt).
 * Aceita número (1234.5), texto em formato brasileiro ("1.234,50")
 * ou texto com ponto decimal ("1234.50").
 */
export function paraCentavos(valor) {
  if (typeof valor === 'bigint') return valor * 100n;
  let texto = String(valor).trim().replace(/^R\$\s*/i, '');
  if (texto.includes(',')) {
    texto = texto.replace(/\./g, '').replace(',', '.');
  }
  if (!/^-?\d+(\.\d+)?$/.test(texto)) {
    throw new Error(`Valor inválido: "${valor}"`);
  }
  const negativo = texto.startsWith('-');
  const [inteiro, decimais = ''] = texto.replace('-', '').split('.');
  const dec = (decimais + '00').slice(0, 2);
  // arredonda a partir da terceira casa decimal (meio para cima)
  let centavos = BigInt(inteiro) * 100n + BigInt(dec);
  if (decimais.length > 2 && Number(decimais[2]) >= 5) centavos += 1n;
  return negativo ? -centavos : centavos;
}

/** Formata centavos como "R$ 1.234,56". */
export function formatarReais(centavos) {
  const negativo = centavos < 0n;
  const abs = negativo ? -centavos : centavos;
  const inteiro = (abs / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const dec = (abs % 100n).toString().padStart(2, '0');
  return `${negativo ? '-' : ''}R$ ${inteiro},${dec}`;
}

/** Devolve o número da faixa (1 a 6) para a RBT12 em centavos. */
export function encontrarFaixa(rbt12Centavos) {
  if (rbt12Centavos <= 0n) {
    throw new Error(
      'A receita dos últimos 12 meses (RBT12) precisa ser maior que zero. ' +
        'Em início de atividade, informe a RBT12 já proporcionalizada (art. 18, § 2º).',
    );
  }
  const indice = FAIXAS_RBT12.findIndex((limite) => rbt12Centavos <= limite);
  if (indice === -1) {
    throw new Error(
      'RBT12 acima de R$ 4.800.000,00: a empresa ultrapassou o limite do Simples Nacional.',
    );
  }
  return indice + 1;
}

/**
 * Escolhe o anexo pelo fator r (art. 18, §§ 5º-J e 5º-M): para as atividades
 * do § 5º-I, folha dos 12 meses / RBT12 >= 28% vai para o Anexo III,
 * abaixo disso fica no Anexo V.
 */
export function anexoPorFatorR(folha12, rbt12) {
  const folhaC = paraCentavos(folha12);
  const rbtC = paraCentavos(rbt12);
  if (rbtC <= 0n) throw new Error('A RBT12 precisa ser maior que zero.');
  // folha / rbt12 >= 0,28  <=>  folha * 100 >= rbt12 * 28
  return folhaC * 100n >= rbtC * 28n ? 'III' : 'V';
}

// divisão de BigInt com arredondamento meio para cima (valores positivos)
function dividirArredondando(numerador, denominador) {
  return (numerador * 2n + denominador) / (denominador * 2n);
}

/**
 * Calcula o DAS do mês.
 * @param {object} p
 * @param {string} p.anexo   'I', 'II', 'III', 'IV' ou 'V'
 * @param {number|string} p.rbt12      receita bruta dos 12 meses anteriores, em reais
 * @param {number|string} p.receitaMes receita bruta do mês (período de apuração), em reais
 */
export function calcularDas({ anexo, rbt12, receitaMes }) {
  const chave = String(anexo).trim().toUpperCase();
  const tabela = ANEXOS[chave];
  if (!tabela) throw new Error(`Anexo inválido: "${anexo}". Use I, II, III, IV ou V.`);

  const rbtC = paraCentavos(rbt12);
  const mesC = paraCentavos(receitaMes);
  if (mesC < 0n) throw new Error('A receita do mês não pode ser negativa.');

  const faixa = encontrarFaixa(rbtC);
  const [aliqNominal, deducaoC] = tabela.faixas[faixa - 1];

  // Alíquota efetiva = (RBT12 x Aliq - PD) / RBT12   (art. 18, § 1º-A)
  // Com Aliq em centésimos de %: Aliq real = aliqNominal / 10000.
  // numerador em "centavos x 10000"
  const numerador = rbtC * aliqNominal - deducaoC * 10_000n;
  const denominador = rbtC * 10_000n;

  // DAS = receita do mês x alíquota efetiva, arredondado ao centavo
  const dasC = dividirArredondando(mesC * numerador, denominador);

  // alíquota efetiva em %, com 4 casas decimais, só para exibir
  const efetivaPctX1e4 = dividirArredondando(numerador * 1_000_000n, denominador);

  const avisos = [];
  if (rbtC > SUBLIMITE_ICMS_ISS_CENTAVOS) {
    avisos.push(
      'RBT12 acima do sublimite de R$ 3.600.000,00: o ICMS e o ISS passam a ser recolhidos fora do DAS, ' +
        'e o valor abaixo não faz essa separação.',
    );
  }

  return {
    anexo: chave,
    nomeAnexo: tabela.nome,
    faixa,
    aliquotaNominal: Number(aliqNominal) / 100, // em %
    parcelaDeduzir: Number(deducaoC) / 100, // em reais
    aliquotaEfetiva: Number(efetivaPctX1e4) / 10_000, // em %, 4 casas
    valorDas: Number(dasC) / 100, // em reais
    valorDasCentavos: dasC,
    valorDasFormatado: formatarReais(dasC),
    avisos,
  };
}
