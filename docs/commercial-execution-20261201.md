# STUDIOSB6L — execução comercial, 1 dezembro 2026

## Resultado desta execução

Foi reutilizada a PR #55, sem abrir outra PR. O ramo foi reconciliado com main fc5d7d4ae7b9edf266af4860f1110dd2ed4567f3. Os conflitos em artistas/index.html e cloudflare/artists-api-entry.mjs foram resolvidos preservando as áreas profissionais atuais, VISITOR, mensagens privadas e oportunidades.

A biblioteca MP3 privada dispõe agora de interface autenticada em /musicas/, listagem, reprodução e eliminação com isolamento por conta. O carregamento exige confirmação de direitos, tamanho declarado e efetivo até 20.000.000 bytes e dois frames MPEG Layer III completos e consistentes. A confirmação de direitos é uma declaração do utilizador, não uma verificação independente da titularidade.

As reservas SQL aplicam 5 faixas FREE / 49 PRO, um teto global explícito de bytes e no máximo dois carregamentos pendentes em simultâneo. A reserva ocorre antes da leitura do corpo. Uma falha anterior ao armazenamento liberta a reserva; uma escrita R2 incerta mantém a reserva. A eliminação só liberta espaço na base de dados depois de R2 confirmar a eliminação; falhas podem ser repetidas. Reservas pendentes não são elimináveis pelo utilizador enquanto uma escrita possa estar em curso. O limite de pedidos reutiliza AUTH_RATE_LIMIT. O bucket não recebe URLs públicos.

Validação: 415 testes aprovados, zero falhas. Inclui SQL executado numa base SQLite real com o esquema proposto: FREE/PRO, concorrência, teto global, isolamento entre contas, reprodução, eliminação, falhas R2, payloads falsos, STOP/Preview e limitação de pedidos. Compilação Wrangler dry-run aprovada: 304,44 KiB, gzip 78,54 KiB. git diff --check aprovado. Estes resultados não são testes autenticados de produção nem validação física Android/iOS/PWA.

## Estado e provas

| Área | Comprovado nesta execução | Falta para aceitação |
| --- | --- | --- |
| PR #62 | Integração no main confirmada. Execução anterior 45721926127 com sucesso. Navegador em produção: /mensagens/ redireciona visitantes para /conta/. | Inspeção atual do esquema e testes com contas reais, conversa, consentimento e MASTER. |
| MP3, PR #55 | Código reconciliado e biblioteca privada implementada e testada localmente. | R2 privado real e binding TRACKS, orçamento e métricas atuais da conta, revisão/aplicação da migração 015, testes R2 autenticados e publicação. |
| VISITOR | /api/auth/status em produção indica enabled, registrationEnabled, visitorRegistrationEnabled e profilesEnabled = true. Formulário público abre com VISITOR gratuito selecionado, todas as categorias e botão de confirmação disponíveis. | Email Brevo recebido, login e confirmação reais; inspeção direta do esquema 013. Não há rota de recuperação de palavra-passe no router atual. |
| Pagamentos | Conta Stripe STUDIOSB6L encontrada. Consultas exclusivamente em modo de teste: GetPrices e GetWebhookEndpoints devolveram listas vazias. | Configuração sandbox existente não permite testar Checkout → webhook → subscrição. Payhip/PayPal reais e reconciliação não foram validados nesta sessão. Não criar preços sem reconciliar os produtos existentes nos fornecedores. |
| AdSense | ads.txt em produção devolveu HTTP 200: pub-2903725969225481. Navegador abriu a página pública AdSense sem sessão autenticada. | Painel autenticado, diagnóstico atual da Google, conteúdo original revisto, CMP certificado, revisão e aprovação. Nenhum anúncio ativado. |
| HIVE | Suites offline incluídas nos 415 testes. Código de fontes, quotas e memória existente preservado. | Não há prova nesta sessão de 16 agentes a operar em produção, cron autorizado ou entrega automática real. Não confundir testes locais com robôs ativos. |
| Embaixadores | Código e testes existentes preservados. transmissionStatusApi exige loadAvailability; o router não fornece esse adaptador. | Convite e referência reais, associação de aluno, adaptador de disponibilidade e fornecedor de vídeo. Não declarar transmissões operacionais. |
| Afiliações | Email AWIN de 17/11 confirma aprovação da conta STUDIOSB6L. Resposta SeatGeek de 18/11 encaminha candidatura para Impact, sem aprovar a parceria. | Painéis AWIN/Impact autenticados, estado de cada anunciante, links oficiais e comissões verificáveis. A aprovação da rede não aprova automaticamente os anunciantes. |
| Publicação | Nenhuma nova migração ou publicação Worker executada nesta sessão. | Acesso operacional Cloudflare e aceitação autenticada. |

Execução anterior #62: https://github.com/studiosb6l-web/studiosb6l/actions/runs/45721926127

O acesso HTTP do executor a /health e /api/auth/status do Worker devolveu 403; a causa não foi determinada. O navegador conseguiu depois consultar /api/auth/status e as páginas de conta: o 403 do executor não prova indisponibilidade do serviço. Formulário verificado: https://www.studiosb6l.com/conta/?tipo=visitor#registration-panel . Nenhum registo, aceitação de termos, envio de email ou login real foi submetido. O executor não dispõe de CLOUDFLARE_API_TOKEN nem BREVO_API_KEY. O CLI gh não está autenticado. O envio Git por HTTPS falhou por falta de credencial; o conector GitHub é utilizado para preservar o trabalho no mesmo ramo. Não foram lidos valores de segredos, cobrados pagamentos, contratados serviços nem alterados preços.

## Condições de publicação MP3

1. Inspecionar o esquema atual e quaisquer reservas já existentes. A migração 015 cria uma tabela; CREATE TABLE IF NOT EXISTS não atualiza uma tabela anterior incompatível. Comparar colunas, estados, índices e chaves estrangeiras antes de aplicar.
2. Guardar metadados de recuperação D1 e versão anterior Worker. Verificar quotas atuais D1, Workers e R2 de toda a conta e margem disponível. O teto local de bytes e de concorrência não certifica as quotas globais do fornecedor.
3. Reutilizar apenas um bucket R2 privado existente e autorizado. Confirmar que não tem domínio público/r2.dev e associar TRACKS. Não criar recursos pagos automaticamente.
4. Aplicar 015 apenas após compatibilidade e recuperação verificadas. ARTIST_TRACK_MAX_BYTES é o teto global reservado, não o limite individual de 20 MB.
5. Publicar mantendo ARTIST_UPLOADS_ENABLED e ARTIST_AUTHENTICATED_UPLOADS_READY desativados até testar o bucket e o fluxo autenticado. Validar quota real de pedidos/operações R2 antes de os ativar.
6. Testar FREE 5/6, PRO 49/50, downgrade, upload simultâneo, direitos não confirmados, ficheiro inválido, reprodução, acesso de outra conta e eliminação. Manter a PR em rascunho enquanto faltar aceitação real.

A plataforma ainda não está comprovadamente pronta para faturar. O código entregue reduz pendências técnicas; os bloqueios de produção e fornecedores acima permanecem reais.

## Verificações GitHub do código entregue

Commit 13f809ab1f6886fdb936a38e270926ede01891e6. API/security (46579692117), HIVE (46579692152), dependências (46579692101) e painel financeiro (46579692196) concluíram com sucesso. CodeQL (46579692143) continuava em execução no momento deste registo; não foi declarado aprovado. Os resultados podem ser consultados nos Actions da PR #55. Nenhum destes jobs publica o serviço de MP3 em produção.

## Continuação — verificação real Cloudflare às 11:18 UTC

Foi reutilizada a credencial já guardada nos GitHub Actions, sem expor o seu valor nem pedir outra credencial. A inspeção 46635057557 terminou com sucesso e guardou prova sanitizada: https://github.com/studiosb6l-web/studiosb6l/actions/runs/46635057557 . O sucesso refere-se à inspeção; o resultado de prontidão é false.

Resultados reais: ligação D1 corresponde ao destino aprovado; consulta sqlite_master funciona; VISITOR_ENABLED, PRIVATE_INBOX_ENABLED e PROFESSIONAL_OPPORTUNITIES_ENABLED estão true; ARTIST_UPLOADS_ENABLED e ARTIST_AUTHENTICATED_UPLOADS_READY estão false. TRACKS não está associado ao Worker. A tabela artist_track_reservations não existe. A listagem R2 devolveu HTTP 403, impedindo verificar os buckets existentes e a sua privacidade. Não foi possível concluir se existe um bucket reutilizável. Não foram lidos objetos, registos pessoais ou valores de variáveis/segredos.

O script de inspeção e o workflow estão na mesma PR #55. Quatro testes garantem que só é permitido consultar metadados com GET e um SELECT fixo a sqlite_master, sem alterações de configuração, dados ou recursos. Nenhuma permissão foi ampliada nesta execução.

Foram também acrescentadas duas proteções MP3: mudança de função na conta revoga imediatamente o acesso às músicas, mesmo com sessão artist ainda válida; um contador SQL global limita a 100 por dia UTC as tentativas combinadas de carregamento/eliminação. Falhas e resultados incertos consomem orçamento. Este limite local não certifica o consumo de toda a conta Cloudflare.

Validação atual: 421 testes locais aprovados, zero falhas; Wrangler dry-run 305,22 KiB / gzip 78,71 KiB; git diff --check aprovado. A versão anterior do código 18fe38dad teve as cinco verificações GitHub aprovadas, incluindo CodeQL (46580062492). Alterações posteriores têm verificações próprias; não transferir automaticamente a aprovação CodeQL para outro commit.

Bloqueio seguinte: conceder à credencial existente apenas acesso de leitura dos metadados R2 na conta aprovada, ou fornecer uma sessão Cloudflare autenticada para verificar os recursos. Não enviar tokens pelo chat. Só depois de confirmar um bucket privado existente, quotas reais e recuperação se pode rever/aplicar 015 e publicar/ativar os MP3. Não criar buckets ou ativar faturação automaticamente. Os serviços VISITOR, mensagens e oportunidades existentes não foram alterados.

## Indicadores comerciais publicados às 11:20 UTC

Inspeção adicional: https://github.com/studiosb6l-web/studiosb6l/actions/runs/46635528705 . Confirmados por metadados reais, sem alterar dados: REGISTRATION_ENABLED, PAYHIP_ACTIVATION_VERIFIED, AMBASSADOR_ENABLED, BREVO_SENDER_VERIFIED e EMAIL_BUDGET_VERIFIED estão true. PAID_SUBSCRIPTIONS_VERIFIED e TRANSMISSIONS_ENABLED estão false; STOP_SERVICE está false.

As tabelas inbox_messages e inbox_preferences existem, assim como ambassador_invites, ambassador_grants, ambassador_referrals e payhip_admission_payments. As tabelas paid_subscription_entitlements e paid_subscription_revocations não foram encontradas na consulta explícita ao esquema. A existência de tabelas e flags não comprova receção de email, pagamento, convite ou entrega autenticada. Não foi feita qualquer consulta a linhas dessas tabelas.

Assim, a entrada Payhip está configurada como ativada, mas não há aceitação de subscrições recorrentes nem transmissões. O R2 mantém HTTP 403, TRACKS ausente e reservas MP3 por migrar. Para a primeira verificação basta acesso Workers R2 Storage Metadata Read na conta aprovada; não ampliar para leitura de músicas ou escrita sem necessidade.
