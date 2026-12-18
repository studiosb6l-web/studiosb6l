# Venda de licença: rascunho privado e critérios para ativação

O percurso de demonstração em `/administracao/fatura-licenca/` é exclusivo
do proprietário com sessão verificada e MFA. É GET, não persiste dados, tem
CSP sem rede nem submissão e usa ligações fictícias. Não é um checkout.

| Estado | Ação ou evento necessário | Resultado |
| --- | --- | --- |
| Rascunho | Proprietário define cliente, faixa, condições e montante | Pode rever sem criar cobrança |
| Proposta criada | Proprietário partilha o primeiro link | Cliente revê a proposta privada |
| Aceite | Cliente identificado aceita a versão exata | Registo de versão, identidade e data no painel |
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
