# Selo STUDIOSB6L — ensaio isolado
Base: 8e2277f0. Nenhuma publicação, migração remota ou compra faz parte desta entrega.
O selo regista a impressão digital dos bytes finais, não autoria, origem ou data de criação.
É independente de C2PA e não altera as credenciais ou os bloqueios existentes.

- Mesa: botão opt-in apenas após entrega local elegível do master único (WAV 24-bit/48 kHz ou MP3 codificado pela Mesa). O botão observa o Blob descarregado e não interfere com a exportação.
- Raio-X: selecionar ou arrastar áudio, calcular o SHA-256 no navegador, consultar só a impressão digital, verificar assinatura P-256 com a chave pública.
- Worker: só em modo de ensaio explícito, com D1 separado e emissão no mesmo domínio por sessão de proprietário verificada. Emissão e consulta limitam o JSON a 2 KiB. O servidor não recebe áudio.
- D1: aplicar cloudflare/provenance/schema.sql apenas a uma D1 descartável no ambiente de ensaio. A chave privada de teste é gerada em memória pelos testes, nunca está neste pacote.
- Nenhum ISNI real foi usado; TESTE-NAO-ATRIBUIDO é intencional. O ISRC de demonstração não representa atribuição.
- A data exibida é apenas a hora de registo UTC. O recibo externo fica vazio; não há chamadas de carimbo. Uma futura integração exige validar recibo, impressão digital e raiz de confiança, e descrever a data como limite de existência, não criação. Para carimbar também o conteúdo do registo, decidir se a prova externa vincula o envelope assinado além da impressão digital do áudio.
- A integração nos ficheiros das páginas está pronta para revisão. A prova de ponta a ponta usa um controlador local de ensaio com autorização simulada e áudio sintético; não exercitou a exportação numa conta da Mesa nem o login real. Antes do piloto autenticado, provisionar configuração isolada e revisar a autenticação nesse contexto, sem relaxar os controlos do site. Nunca definir PROVENANCE_TEST_ENABLED em produção.
- O selo é um registo separado. Não embute dados novos no WAV/MP3, não remove dados de origem e não autoriza publicar áudio.

## Reproduzir no computador de desenvolvimento
1. Aplicar o patch na base indicada: `git apply studiosb6l-selo-ensaio.patch`.
2. Em Node com Miniflare instalado no ambiente local: `node --test tests/provenance-worker.test.mjs tests/provenance-client.test.mjs`.
3. Com Chromium instalado: `node scripts/provenance-browser-test.mjs`. Pode-se indicar `CHROMIUM` e `MINIFLARE_MODULE` se instalados fora do projeto. Executar só localmente: a autorização do controlador é uma fixture, não é uma conta.

## Candidato a ativação (desligado por defeito)
O código aceita o modo de produção apenas no domínio de conta existente, com
`PROVENANCE_ENABLED=true` e `PROVENANCE_DEPLOYMENT_VERIFIED=true`, proteção
`PROVENANCE_RATE_LIMIT` e uma D1 separada com marca de ambiente `live`. O
código não adiciona bindings, rotas ou flags à configuração instalada.

1. Identificar a versão ativa e guardar a referência de reversão. Aplicar só
   este conjunto de alterações a essa versão; não usar todo o main por
   conveniência. Rever plano gratuito, capacidade e limites de escrita/leitura
   antes de criar a D1. Não ativar faturação nem serviços novos pagos.
2. Criar uma D1 dedicada, sem reutilizar a base de contas nem a de ensaio.
   Aplicar a migração própria e definir a marca `id=1, mode=live` só na D1
   final. Manter a emissão em ensaio com outra chave e outra D1.
3. Guardar a chave privada P-256 dedicada apenas no secret
   `PROVENANCE_SIGNING_KEY_JWK`; publicar somente o conjunto JWK público em
   `PROVENANCE_PUBLIC_KEYS_JSON`. Manter chaves públicas antigas para os
   registos já assinados. Não enviar credenciais por mensagens nem guardá-las
   no Git. Ligar o rate limiter e a D1 dedicada à versão alvo.
4. Validar numa versão isolada com sessão real de proprietário e MFA e WAV
   sintético. Validar: emitir a partir da descarga, encontrar a assinatura e
   data interna no Raio-X, rejeitar o mesmo ficheiro alterado, confirmar nos
   pedidos HTTP que áudio nunca saiu do browser, confirmar exportação normal
   e acesso de contas atuais. Confirmar também a regressão em Android.
5. Só depois de validar o percurso e preservar os bindings do Worker ativo,
   ativar exclusivamente o selo. Verificar no domínio vivo. Para reverter,
   desligar `PROVENANCE_ENABLED` ou repor a versão anterior; não apagar
   registos nem a chave pública. O modo corrente mantém o recibo vazio e a
   identificação ISNI em branco; não marca tempo externo como certificado.

A emissão fica reservada à conta proprietária autenticada e com MFA; a
consulta de integridade está aberta. O verificador não deve ser interpretado
como um certificado público de direitos ou uma certificação C2PA.

### Salvaguarda de proveniência da fonte
Para o percurso de selo, a Mesa verifica a fonte local antes da descarga
e da assinatura. Quando deteta uma referência/credencial de origem que
a integração não consegue conservar de forma verificável, não cria a
cópia pelo percurso de selo nem assina. Se o formato ou os metadados
da fonte são inconclusivos, não emite selo. O piloto suporta fontes
RIFF/WAV com estrutura inspecionável e pode selar o WAV ou MP3 resultante.
A inspeção por contentor não valida C2PA; para aceitar uma fonte com
credenciais é necessária validação e ligação de ingredientes no exportador.
O SHA-256 é sempre dos bytes finais, sem reescrever o ficheiro.
