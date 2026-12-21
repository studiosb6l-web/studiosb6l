# Licenciamento: rascunho privado e transferência manual

O percurso de demonstração em `/administracao/fatura-licenca/` é exclusivo
do proprietário com sessão verificada e MFA. A rota é GET; a política de
conteúdo bloqueia rede e submissão. Todos os estados são simulados e locais.
Não há integração de faturação, pagamentos, assinatura ou envio.

| Estado | Ação ou evento necessário no processo real | Papel do painel |
| --- | --- | --- |
| Rascunho | Proprietário confirma faixa, direitos e proposta | Permite rever com dados fictícios |
| Proposta criada | Proprietário partilha a proposta separadamente | Mostra um endereço fictício de ensaio, sem valor nem dados pessoais no endereço |
| Aceite | Cliente identificado aceita a versão exata | Simula o aceite, sem recolher consentimento real |
| Fatura fiscal emitida fora da plataforma | Contabilista ou sistema fiscal espanhol aplicável emite a fatura, externamente | Apenas simula o registo dessa etapa; não emite documentos fiscais |
| A aguardar transferência | Proprietário envia separadamente as instruções reais após emitir a fatura; uma única transferência integral | Prepara texto fictício; não cria ligação de pagamento e não guarda dados bancários |
| Pago | Proprietário confere o crédito, montante integral, moeda e referência da fatura no banco, externamente | Simula o registo manual; não contacta o banco; não aceita pagamento parcial |
| Licença expedida | Proprietário revê a versão aceite, assina e envia o documento fora da plataforma | Simula o registo da expedição; não assina nem envia |

O preço negociado não aparece no catálogo. As futuras licenças de produção
devem ligar os termos e a assinatura à versão aceite. Este rascunho não
altera o modelo público nem as vendas de música, preços ou subscrições.

## Condições para sair do rascunho

1. Confirmar faixas e direitos efetivamente disponíveis, quem emite a fatura
   externa e quais dados ficam com o contabilista. Não introduzir dados
   fiscais ou bancários neste rascunho.
2. Rever o modelo bilingue com identificação, direitos e termos verificados.
3. Definir registo privado de versões e prova de aceitação com revogação das
   versões anteriores. Se a fatura já saiu e houver revisão, tratar primeiro
   a fatura fora do painel. Depois de pago, não reescrever os termos.
4. Validar o painel numa prévia isolada, com uma sessão de proprietário
   autorizada, sem produção. Identificar versão ativa e reversão antes de
   qualquer mudança do Worker.
