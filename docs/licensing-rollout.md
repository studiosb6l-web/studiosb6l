# Venda de licença: rascunho privado e critérios para ativação

O percurso de demonstração em `/administracao/fatura-licenca/` é exclusivo
do proprietário com sessão verificada e MFA. É GET, não persiste dados, tem
CSP sem rede nem submissão e usa ligações fictícias. Não é um checkout.

| Estado | Ação ou evento necessário | Resultado |
| --- | --- | --- |
| Rascunho | Proprietário define cliente, faixa, condições e montante | Pode rever sem criar cobrança |
| Proposta criada | Proprietário partilha o primeiro link | Cliente revê a proposta privada |
| Aceite | Cliente identificado assinala a modalidade e aceita a versão exata | Registo de versão, identidade, modalidade escolhida e data no painel |
| Pagamento autorizado | Proprietário escolhe partilhar o segundo link | Link abre o checkout só para aquela versão aceita |
| Pago | Aviso verificado do prestador coincide com referência, valor e moeda | Fatura emitida pelo prestador conforme o modelo confirmado; nunca é enviado automaticamente um contrato |
| Licença enviada | Proprietário revê PDF e destinatário e confirma o envio | Sistema envia uma vez e guarda o resultado; apenas para licenças |

O catálogo público dirá «Venda de licença · Preço sob proposta» sem publicar
o valor negociado. O PDF deverá ser disponibilizado em castelhano e inglês,
com termos equivalentes e ligados à mesma versão aceite, créditos e códigos
confirmados, selo e assinatura a fornecer pelo proprietário. A venda de
música não desencadeia envio de contrato de licença.

## Condições para sair do rascunho

1. Confirmar quais as faixas e direitos efetivamente disponíveis. Rever o modelo
   bilingue e recolher a assinatura aprovada sem a colocar em ficheiros públicos.
2. Confirmar por escrito o prestador, a elegibilidade da licença comercial de
   preço negociado e o emissor fiscal. Sem esta confirmação, não ativar a cobrança.
3. Implementar a persistência privada, referências que não revelem cliente ou
   preço, revogação/expiração dos links e aceitação documentada. Não alterar uma
   versão aceite: criar outra e revogar a anterior antes de pagamento; depois
   de pago, não reescrever os termos.
4. Em testes, validar assinatura do aviso de pagamento, valor, moeda, referência,
   duplicados e a ausência de envios sem a aprovação explícita do proprietário.
   Registar o envio confirmado pelo serviço; não marcar falhas como enviadas.
5. Validar o painel numa prévia isolada e identificar a versão ativa e reversão
   antes de alterar o Worker de produção. Preservar login, cobranças atuais,
   subscrições e outras funcionalidades.

## Pagamento antecipado, único ou em prestações segundo o prazo

O pagamento único antecipado é a opção principal. A alternativa em N cobranças
mensais para uma licença de N meses tem preço total e calendário aceites na
proposta, sem renovação automática. O cliente escolhe expressamente entre as modalidades oferecidas antes de aceitar. Guardar a opção escolhida, o total e todos os vencimentos no registo aceite e no PDF; o checkout não muda a modalidade nem o preço. Alterar a modalidade invalida a aceitação
anterior. Cada mês é pago antes de ser usado. No simulador, após a primeira
prestação confirmada pode rever-se o PDF; só um OK do proprietário autoriza o
envio em ensaio, uma única vez. As restantes prestações não reenviam o PDF.
O início deve permanecer condicionado à confirmação do pagamento antecipado.

Para uma data de início acordada, calcular os vencimentos antes do início de
cada mês coberto, usando a âncora do calendário, limitada a dias existentes
em cada mês. A última data é estritamente anterior ao fim. Para início
relativo ao primeiro pagamento, fixar a data na confirmação do pagamento e
calcular os próximos vencimentos a partir dela. Testar os prazos de 3, 6, 8
e 12 meses e a ausência de renovação. Antes do lançamento, confirmar as
cláusulas de falta de pagamento, a elegibilidade e quem emite as faturas.
