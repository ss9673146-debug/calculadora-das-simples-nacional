#!/usr/bin/env node
// Uso: node bin/das.js --anexo III --rbt12 "300.000,00" --mes "30.000,00"
//      node bin/das.js --anexo V --rbt12 300000 --mes 30000 --folha 84000
import { calcularDas, anexoPorFatorR, formatarReais, paraCentavos } from '../src/simples.js';

function lerArgumentos(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const chave = argv[i];
    if (!chave.startsWith('--')) continue;
    args[chave.slice(2)] = argv[i + 1];
    i++;
  }
  return args;
}

const ajuda = `Calculadora do DAS do Simples Nacional

Uso:
  node bin/das.js --anexo <I|II|III|IV|V> --rbt12 <valor> --mes <valor> [--folha <valor>]

  --anexo  anexo da atividade
  --rbt12  receita bruta dos 12 meses anteriores ao mês de apuração
  --mes    receita bruta do mês de apuração
  --folha  (opcional, Anexo V) folha de salários dos 12 meses, para aplicar o fator r

Valores aceitam "300.000,00" ou 300000.`;

const args = lerArgumentos(process.argv.slice(2));
if (args.help !== undefined || !args.anexo || !args.rbt12 || !args.mes) {
  console.log(ajuda);
  process.exit(args.help !== undefined ? 0 : 1);
}

try {
  let anexo = args.anexo.toUpperCase();
  if (args.folha !== undefined) {
    if (anexo !== 'V' && anexo !== 'III') {
      throw new Error('O fator r só vale para atividades dos Anexos III e V (§ 5º-I do art. 18).');
    }
    anexo = anexoPorFatorR(args.folha, args.rbt12);
    console.log(`Fator r aplicado: atividade tributada pelo Anexo ${anexo}.`);
  }
  const r = calcularDas({ anexo, rbt12: args.rbt12, receitaMes: args.mes });
  console.log(`${r.nomeAnexo}, ${r.faixa}ª faixa`);
  console.log(`RBT12: ${formatarReais(paraCentavos(args.rbt12))}`);
  console.log(`Alíquota nominal: ${r.aliquotaNominal.toFixed(2).replace('.', ',')}%`);
  console.log(`Parcela a deduzir: ${formatarReais(BigInt(Math.round(r.parcelaDeduzir * 100)))}`);
  console.log(`Alíquota efetiva: ${r.aliquotaEfetiva.toFixed(4).replace('.', ',')}%`);
  console.log(`Valor do DAS: ${r.valorDasFormatado}`);
  for (const aviso of r.avisos) console.log(`Atenção: ${aviso}`);
} catch (erro) {
  console.error(`Erro: ${erro.message}`);
  process.exit(1);
}
