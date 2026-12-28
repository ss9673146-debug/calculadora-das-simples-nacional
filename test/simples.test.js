import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  calcularDas,
  encontrarFaixa,
  anexoPorFatorR,
  paraCentavos,
  formatarReais,
} from '../src/simples.js';

// Exemplos conferidos à mão com a fórmula do art. 18, § 1º-A, da LC 123/2006:
// alíquota efetiva = (RBT12 x Aliq - PD) / RBT12

test('Anexo I, 1ª faixa: alíquota efetiva igual à nominal (4%)', () => {
  // RBT12 150.000 -> 1ª faixa, 4%, sem dedução. DAS = 12.000 x 4% = 480,00
  const r = calcularDas({ anexo: 'I', rbt12: 150000, receitaMes: 12000 });
  assert.equal(r.faixa, 1);
  assert.equal(r.aliquotaEfetiva, 4);
  assert.equal(r.valorDas, 480);
});

test('Anexo I, 3ª faixa', () => {
  // (500.000 x 9,5% - 13.860) / 500.000 = 33.640 / 500.000 = 6,728%
  // DAS = 45.000 x 6,728% = 3.027,60
  const r = calcularDas({ anexo: 'I', rbt12: '500.000,00', receitaMes: '45.000,00' });
  assert.equal(r.faixa, 3);
  assert.equal(r.aliquotaEfetiva, 6.728);
  assert.equal(r.valorDasFormatado, 'R$ 3.027,60');
});

test('Anexo III, 2ª faixa', () => {
  // (300.000 x 11,2% - 9.360) / 300.000 = 24.240 / 300.000 = 8,08%
  // DAS = 30.000 x 8,08% = 2.424,00
  const r = calcularDas({ anexo: 'III', rbt12: 300000, receitaMes: 30000 });
  assert.equal(r.faixa, 2);
  assert.equal(r.aliquotaEfetiva, 8.08);
  assert.equal(r.valorDas, 2424);
});

test('Anexo III, 4ª faixa', () => {
  // (1.000.000 x 16% - 35.640) / 1.000.000 = 12,436%
  // DAS = 90.000 x 12,436% = 11.192,40
  const r = calcularDas({ anexo: 'III', rbt12: 1000000, receitaMes: 90000 });
  assert.equal(r.faixa, 4);
  assert.equal(r.aliquotaEfetiva, 12.436);
  assert.equal(r.valorDas, 11192.4);
});

test('Anexo II, 6ª faixa, com aviso do sublimite de ICMS/ISS', () => {
  // (4.000.000 x 30% - 720.000) / 4.000.000 = 12%. DAS = 350.000 x 12% = 42.000,00
  const r = calcularDas({ anexo: 'II', rbt12: 4000000, receitaMes: 350000 });
  assert.equal(r.faixa, 6);
  assert.equal(r.aliquotaEfetiva, 12);
  assert.equal(r.valorDas, 42000);
  assert.equal(r.avisos.length, 1);
});

test('valores quebrados são arredondados ao centavo', () => {
  // (1.234.567,89 x 16% - 35.640) / 1.234.567,89 = 13,1131...%
  // DAS = 98.765,43 x 13,1131...% = 12.951,27 (conferido com Decimal em Python)
  const r = calcularDas({ anexo: 'III', rbt12: '1.234.567,89', receitaMes: '98.765,43' });
  assert.equal(r.valorDasFormatado, 'R$ 12.951,27');
});

test('limites das faixas: R$ 180.000,00 é 1ª faixa, R$ 180.000,01 é 2ª', () => {
  assert.equal(encontrarFaixa(paraCentavos('180.000,00')), 1);
  assert.equal(encontrarFaixa(paraCentavos('180.000,01')), 2);
  assert.equal(encontrarFaixa(paraCentavos('3.600.000,00')), 5);
  assert.equal(encontrarFaixa(paraCentavos('3.600.000,01')), 6);
  assert.equal(encontrarFaixa(paraCentavos('4.800.000,00')), 6);
});

test('RBT12 acima de R$ 4.800.000,00 dá erro', () => {
  assert.throws(
    () => calcularDas({ anexo: 'I', rbt12: '4.800.000,01', receitaMes: 1000 }),
    /limite do Simples Nacional/,
  );
});

test('RBT12 zero dá erro (início de atividade precisa de RBT12 proporcional)', () => {
  assert.throws(() => calcularDas({ anexo: 'I', rbt12: 0, receitaMes: 1000 }), /proporcionalizada/);
});

test('anexo inválido dá erro', () => {
  assert.throws(() => calcularDas({ anexo: 'VI', rbt12: 1000, receitaMes: 100 }), /Anexo inválido/);
});

test('fator r: 28% ou mais vai para o Anexo III, abaixo fica no Anexo V', () => {
  assert.equal(anexoPorFatorR(84000, 300000), 'III'); // exatamente 28%
  assert.equal(anexoPorFatorR('83.999,99', 300000), 'V');
});

test('Anexo V, 2ª faixa', () => {
  // (300.000 x 18% - 4.500) / 300.000 = 16,5%. DAS = 30.000 x 16,5% = 4.950,00
  const r = calcularDas({ anexo: 'V', rbt12: 300000, receitaMes: 30000 });
  assert.equal(r.aliquotaEfetiva, 16.5);
  assert.equal(r.valorDas, 4950);
});

test('conversão e formatação de valores', () => {
  assert.equal(paraCentavos('1.234,56'), 123456n);
  assert.equal(paraCentavos('1234.56'), 123456n);
  assert.equal(paraCentavos(1234.5), 123450n);
  assert.equal(paraCentavos('R$ 10,005'), 1001n);
  assert.throws(() => paraCentavos('abc'), /Valor inválido/);
  assert.equal(formatarReais(123456789n), 'R$ 1.234.567,89');
});
