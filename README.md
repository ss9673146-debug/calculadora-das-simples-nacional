# Calculadora do DAS do Simples Nacional

Calcula a faixa, a alíquota efetiva e o valor do DAS (Documento de Arrecadação do Simples Nacional) de um mês, a partir do faturamento dos últimos 12 meses e do faturamento do mês. Funciona no terminal e numa página web simples.

## O problema

No Simples Nacional, a empresa não paga a alíquota da tabela direto. Ela usa o faturamento dos 12 meses anteriores (RBT12) para achar a faixa, e a partir da alíquota nominal e da parcela a deduzir dessa faixa calcula a **alíquota efetiva**. Fazer isso à mão todo mês é fácil de errar, principalmente perto do limite de uma faixa. Estagiei no departamento fiscal de um escritório de contabilidade, e este projeto transforma essa regra em código testado.

## Como funciona o cálculo

Alíquota efetiva (LC 123/2006, art. 18, § 1º-A):

```
alíquota efetiva = (RBT12 × Aliq − PD) / RBT12
```

- **RBT12**: receita bruta acumulada nos 12 meses anteriores ao mês de apuração (art. 18, § 1º)
- **Aliq**: alíquota nominal da faixa no anexo da atividade
- **PD**: parcela a deduzir da faixa

Depois, `DAS = receita bruta do mês × alíquota efetiva`, arredondado ao centavo.

Para as atividades do § 5º-I (que vão para o Anexo V), a calculadora também aplica o **fator r**: se a folha de salários dos 12 meses dividida pela RBT12 for igual ou maior que 28%, a atividade é tributada pelo Anexo III; abaixo disso, pelo Anexo V (art. 18, §§ 5º-J e 5º-M).

Todo o cálculo usa centavos inteiros (`BigInt`), para não ter erro de arredondamento de ponto flutuante.

## Tabelas usadas

As cinco tabelas (Anexos I a V) estão em [`src/simples.js`](src/simples.js), copiadas da redação dada pela Lei Complementar nº 155/2016, com vigência a partir de 01/01/2018.

| Faixa | RBT12 | Anexo I | Anexo II | Anexo III | Anexo IV | Anexo V |
|---|---|---|---|---|---|---|
| 1ª | até 180.000,00 | 4,00% / 0 | 4,50% / 0 | 6,00% / 0 | 4,50% / 0 | 15,50% / 0 |
| 2ª | até 360.000,00 | 7,30% / 5.940 | 7,80% / 5.940 | 11,20% / 9.360 | 9,00% / 8.100 | 18,00% / 4.500 |
| 3ª | até 720.000,00 | 9,50% / 13.860 | 10,00% / 13.860 | 13,50% / 17.640 | 10,20% / 12.420 | 19,50% / 9.900 |
| 4ª | até 1.800.000,00 | 10,70% / 22.500 | 11,20% / 22.500 | 16,00% / 35.640 | 14,00% / 39.780 | 20,50% / 17.100 |
| 5ª | até 3.600.000,00 | 14,30% / 87.300 | 14,70% / 85.500 | 21,00% / 125.640 | 22,00% / 183.780 | 23,00% / 62.100 |
| 6ª | até 4.800.000,00 | 19,00% / 378.000 | 30,00% / 720.000 | 33,00% / 648.000 | 33,00% / 828.000 | 30,50% / 540.000 |

Cada célula é "alíquota nominal / parcela a deduzir em R$".

**Fontes oficiais:**
- [Lei Complementar nº 155/2016](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp155.htm) (texto das tabelas)
- [Lei Complementar nº 123/2006, texto compilado](https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm) (art. 18, fórmula, início de atividade e fator r)

Tabelas conferidas no Planalto em 28/12/2026. O próprio site avisa que o texto não substitui o publicado no Diário Oficial.

## Como usar

Precisa do [Node.js](https://nodejs.org/) 18 ou mais novo. Não tem dependências para instalar.

### No terminal

```bash
node bin/das.js --anexo III --rbt12 "300.000,00" --mes "30.000,00"
```

Saída:

```
Anexo III - Serviços e locação de bens móveis, 2ª faixa
RBT12: R$ 300.000,00
Alíquota nominal: 11,20%
Parcela a deduzir: R$ 9.360,00
Alíquota efetiva: 8,0800%
Valor do DAS: R$ 2.424,00
```

Com fator r (atividade do Anexo V com folha de salários):

```bash
node bin/das.js --anexo V --rbt12 300000 --mes 30000 --folha 84000
```

### Na página web

A página usa módulos JavaScript, então precisa ser aberta por um servidor local (abrir o arquivo direto pode não funcionar):

```bash
python3 -m http.server 8000
```

Depois abra `http://localhost:8000` no navegador.

### Como biblioteca

```js
import { calcularDas } from './src/simples.js';

const r = calcularDas({ anexo: 'I', rbt12: '500.000,00', receitaMes: '45.000,00' });
console.log(r.faixa, r.aliquotaEfetiva, r.valorDasFormatado); // 3 6.728 'R$ 3.027,60'
```

### Testes

```bash
npm test
```

Os testes usam o executor nativo do Node (`node:test`) e incluem exemplos calculados à mão, os limites exatos entre faixas (R$ 180.000,00 e R$ 180.000,01), o fator r em exatamente 28% e os casos de erro.

## Tecnologias

- JavaScript (módulos ES), sem dependências
- Node.js para o terminal e para os testes (`node:test`)
- HTML e CSS simples para a página

## Limites

Esta é uma ferramenta de estudo e não substitui o PGDAS-D nem a orientação de um contador.

- **Início de atividade:** a lei manda proporcionalizar a RBT12 quando a empresa tem menos de 12 meses (art. 18, § 2º). A calculadora não faz essa conta; informe a RBT12 já proporcionalizada.
- **Sublimite de R$ 3.600.000,00:** acima dele, o ICMS e o ISS são recolhidos fora do DAS. A calculadora avisa, mas não faz essa separação.
- **Repartição por tributo:** não calcula quanto do DAS vai para IRPJ, CSLL, PIS, Cofins, CPP, ICMS e ISS.
- **Casos especiais:** não trata receitas com substituição tributária, monofásicas, exportação, retenção de ISS nem empresas com mais de uma atividade no mês.
- **Arredondamento:** o valor é arredondado ao centavo (meio para cima). Não conferi se o PGDAS-D arredonda exatamente da mesma forma.
- **Reforma tributária:** a Lei Complementar nº 214/2025 muda a tributação sobre o consumo a partir de 2027. Não conferi se ela altera estas tabelas; as que estão aqui são as da LC 155/2016.

## Uso de IA no desenvolvimento

Este projeto foi feito com a ajuda do Claude, assistente de IA da Anthropic, que escreveu a maior parte do código e dos testes a partir das regras da LC 123/2006. As tabelas foram conferidas no texto oficial do Planalto, e cada exemplo dos testes foi recalculado à parte, fora do código da calculadora.

## Licença

MIT
