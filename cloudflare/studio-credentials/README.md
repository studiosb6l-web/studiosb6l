# Regra n.º 1 — X5344241F · C2PA (ensaio isolado)

**Só para ensaio. Não integrar na produção sem aprovação expressa posterior.** Este ramo não muda Flags, limites, permissões, pontos de exportação ativos, retenção ou encaminhamento de áudio. O núcleo Python é executado localmente; não é importado pelo Worker e não publica nem envia faixas.

## Política interna

- Um novo master exportado pela Mesa de Stems & Master ou pela Mesa de Gravação terá Content Credentials da STUDIOS B6L / BANDA 6 LATINOS quando a assinatura de produção estiver validada. As versões derivadas preservam o manifesto da entrada como ingrediente, incluindo referências à IA, e registam apenas as ações realmente feitas. Nunca retirar ou mascarar proveniência, declarar uma origem que não se verificou, enviar ficheiros com IA sem aviso e declaração aplicável, nem publicar automaticamente.
- Uma captação original sem fontes importadas pode ser marcada como captação digital. A aplicação só pode atestar o percurso de captação, não que todas as ondas foram produzidas por humanos: o microfone pode captar reprodução externa, e a entrada pode ser virtual. A ausência de marca num upload não prova origem humana. Uma declaração adicional de interpretação humana exige evidência verificada; não é produzida pelo núcleo de assinatura. Um take composto ou importado retém os ingredientes. Não expor na UI uma ação de limpar ou remover proveniência.
- Lançamentos publicados ficam intactos. Em preparação/análise preservar originais e trabalhar em cópias. Reportar o segundo de som ou voz metálica indesejada e guardar cópia de escuta. Usar Suno → BandLab → LANDR → Mesa quando aplicável. Acompanhamento real apenas com licença comercial validada e perfil aprovado; não substituir instrumentos.
- Alvo técnico: densidade comercial sem saturação, referência 432 Hz e grave controlado a 45 Hz quando aplicável, dinâmica preservada. Rótulos 432 Hz/45 Hz só com operação ou medição verificada, nunca por omissão. Clientes até 5 min; administração preparada para 7–8 min e cerca de 150 MB em fundo. Estes limites não mudam no ensaio.
- Em `Terminado`, um WAV estéreo 24 bits/48 kHz ou MP3 320 kbps por exportação, `Título - ISRC`, sem stems. Notas automáticas de ensaio ou rótulos antigos não podem servir para limpar proveniência: um comentário redundante pode deixar de ser reproduzido apenas quando a origem continua verificável na cadeia e nas declarações aplicáveis. Se o único registo de origem for um comentário, preservá-lo como informação do ingrediente; não o apagar para obter uma entrada aparentemente sem proveniência.
- Créditos: BANDA 6 LATINOS; STUDIOS B6L; ℗/© 2026 quando aplicável. Confirmar o ISRC completo e a versão; `US-QT9BX` só para novas atribuições autorizadas. Não inventar ou reutilizar identificadores. No relatório privado 127 guardar SHA-256 do final assinado, X5344241F, verificação do manifesto e cadeia, ISRC, IPI, PPL, VPL e DDEX somente quando confirmados. O manifesto público não contém identificadores internos desnecessários. A nota «Instrumental base: Suno (AI-assisted). Lyrics, vocal direction, arrangement, mixing, and mastering by STUDIOS B6L / BANDA 6 LATINOS.» só quando descreve a origem e os créditos de facto.
- Só fechar com master em Terminado, ISRC oficial da versão e associação no AllTrack confirmados. Na falta de acesso manter pendente. Fecho exato:

  ```
  Está terminado
  Registado em ISRC e em AllTrack
  CONCLUÍDO
  ```

## Inventário dos pontos de integração

| Caminho | Entrada/saída atual | Ponto de integração antes da descarga |
| --- | --- | --- |
| Mesa de Stems & Master, interativa | `cloudflare/stems/routes.mjs`, através de `cloudflare/artists-api-entry.mjs`. Cliente `cloudflare/stems/client/index.html`. | `cloudflare/stems/client/delivery.js` (seleção/embalagem); `local-encoding.js` (codificação); `som2030-panel.mjs`, `download()` (Master/Som 2030, a rota alternativa não pode escapar à política). |
| Mesa de Gravação / Label | `cloudflare/studio-media/routes.mjs`, através de `cloudflare/artists-api-entry.mjs`. Cliente `cloudflare/studio-media/client/label.html`. | `cloudflare/studio-media/client/label-pilot.mjs`, `exportFile()` e `download()`, incluindo WAV em exportações combinadas. A exportação de vídeo não é declarada suportada pelo módulo de áudio e requer verificação própria. |

O cliente codifica áudio no dispositivo. O caminho da assinatura terá de reutilizar os bytes de entrada antes de qualquer descodificação/normalização, adicionar cada fonte correta ao manifesto por meio do SDK, preservar os identificadores e metadados aprovados, verificar que o áudio e os créditos continuam intactos depois da assinatura e só então devolver um master. Nenhum endpoint de upload/assinatura público foi criado. A transferência do áudio para um servidor, mesmo temporária, não está autorizada por este ensaio.

## Núcleo isolado e prova

- SDK oficial: `c2pa-python==0.39.2` (dependência do ensaio apenas). [Formatos WAV e MP3](https://opensource.contentauthenticity.org/docs/sdk-repos/c2pa-python/docs/supported-formats/) e [guia C2PA de música](https://spec.c2pa.org/specifications/specifications/2.4/music/guidance_applying_content_credential_music_assets.html).
- `sign_audio.py` chama a API C2PA para adicionar ingredientes, assinar e reverificar. Não cria certificados nem escreve chaves. Usa uma cadeia adequada e uma política de confiança explícita. Não devolver um ficheiro apresentado como assinado quando a verificação do master falhar ou quando um manifesto esperado não estiver ligado como ingrediente.
- `save_private_report()` grava a prova local em 127 em ficheiro novo, modo 0600. Não fecha registos de catálogo; o chamador tem de verificar AllTrack/ISRC separadamente. A cadeia e notas do relatório não são publicadas.
- `python -B cloudflare/studio-credentials/test_sign_audio.py` exercita manifesto, ausência de inferência humana e rejeição de resultados não confiáveis com uma simulação de interfaces; não é um ensaio criptográfico.
- Ensaio real: `python -B cloudflare/studio-credentials/fixture_smoke.py --isolated-test` (filas de áudio simuladas, silêncio PCM/MP3, sem ISRC; instalar o SDK acima e `cryptography`, com FFmpeg disponível). Adiciona `--out /caminho/para/nova-pasta` para gravar um único WAV de prova e o relatório privado 127. O certificado efémero e a âncora local de teste distinguem-se da identidade da organização; não usar fora do ensaio. O ensaio verifica cadeia ligada, créditos assinados, original intacto, ausência de confiança pública da âncora de teste e rejeição de alteração de PCM. Não comprova integração das duas UIs nem confiança pública do certificado.

## Abrir as duas interfaces no ensaio isolado

No checkout deste ramo, com o SDK e dependências do ensaio instalados, dentro da máquina local:

```sh
python -B cloudflare/studio-credentials/isolated_preview.py --isolated-test --port 8772 --workspace /caminho/privado/nova-pasta
python -B cloudflare/studio-credentials/test_isolated_preview.py
node --test cloudflare/studio-credentials/test_wav_source_policy.mjs
```

A pré-visualização abre só em `http://127.0.0.1:8772/`. Mostra os modelos reais do ramo e conserva os controlos `downloadSelected` (Stems & Master) e `label-open-export` / `label-download-continue` (Gravação). Só os botões da simulação ficam ativos. O adaptador carrega esses modelos mas **não** executa o JavaScript de produção: microfone, medições, DSP, sessões e pagamentos permanecem desligados. Os pedidos de ensaio não aceitam binários ou metadados do browser; o serviço só gera silêncio sintético. Não expor a porta fora do loopback. Com `--workspace`, a prova 127 é escrita automaticamente num diretório local novo (0700), e inclui `official_certificate_status: pending-not-configured` e `signing_certificate_scope: local-test-anchor-only`. Sem essa opção, a prova fica só em memória até ser lida na página de ensaio.

Os testes por HTTP exercitam os pedidos dos dois botões (captação de ensaio sem ingredientes e master derivado com uma origem assinada ligada), confirmam que o SHA-256 corresponde ao WAV devolvido e que *não* existem upload, origem externa ou chave de produção. Isto não testa end-to-end os scripts de captação/masterização nem as rotas do Worker em produção. O navegador remoto não conseguiu abrir o endereço loopback desta máquina; foram verificados, por HTTP local, os modelos efetivos, os pedidos dos controlos e os artefactos, não um clique no Chrome.

### Verificação da interface e das rotas atuais

- Antes da alteração, `delivery.js` tinha a caixa «Incluir comentário e software da fonte no WAV» (`metadata-include-wav-source`), desmarcada por defeito, e «Limpar campos editáveis» também a desmarcava. Embora não fosse uma opção explícita de remover IA, podia omitir a única pista de origem no WAV master. Só neste ramo, a caixa foi removida e a renderização passou a preservar o ICMT e o ISFT da fonte quando presentes, independentemente dos campos editáveis. Não é uma assinatura C2PA nem substitui o manifesto do ingrediente. A omissão de comentários automáticos redundantes só pode ocorrer quando a origem continuar comprovada após reverificação da cadeia.
- Em `index.html`, a opção cujo identificador é `clean` chama-se «Equilibrado» e seleciona um perfil de áudio, não uma operação sobre metadados.
- Em `label-pilot.mjs`, «Remover crédito» remove uma linha que o operador adicionou manualmente; `clean(s)` encerra recursos de gravação. Nenhum é um controlo para remover proveniência.
- Risco real de perda na exportação: `softwareWav()` em `delivery.js`, `wav()` em `som2030-panel.mjs` e `labelPcmWav()` / `wavFromAudio()` em `label-pilot.mjs` constroem um novo contentor WAV. Sem registrar o ficheiro original como ingrediente antes dessa exportação, criar o WAV novo não transporta por si a cadeia C2PA. Por isso, a futura finalização tem de receber a fonte original e validar a cadeia, incluindo na via alternativa de Master/Som 2030.
- A pré-visualização não mostra nem permite ações de ocultar proveniência. Nada foi retirado do site ativo nesta fase.

## Ensaio do adaptador comum de assinatura

`isolated_signing_gate.py` é o mesmo ponto de decisão para `recording` e `stems-master`. O ensaio não altera a pré-visualização de C2PA anterior e não chama nenhum prestador externo. `test_isolated_signing_gate.py` usa respostas simuladas para testar os dois caminhos e o bloqueio de escrita.

1. Carregar a tarefa pelo ID e pela identidade já autenticada pelo servidor. Só os bytes pré-exportação e os ingredientes do trabalho autorizado alimentam os hashes; não aceitar um hash ou uma declaração escolhidos pelo navegador. Fazer corresponder tarefa, rota, ficheiro, ingredientes ordenados e token de pedido.
2. Receber a resposta do prestador e bloquear respostas ausentes, recusadas, malformadas ou fora dessa tarefa. Exigir recibo RFC3161; o verificador de confiança deve validar o CMS e a cadeia/uso do certificado da TSA, nonce, message imprint associado ao valor de assinatura C2PA e o certificado de assinatura. Exigir também que o verificador confirme a defesa da ligação ao asset, a proveniência e os bytes exatos. Neste ensaio **todos os resultados RFC3161 são simulados**: não existe parser, TSA de produção, assinatura remota ou credencial da SSL.com nesta alteração.
3. Só depois de verificar assinatura, cadeia de origem, vínculo ao original e timestamp é que o adaptador entrega o resultado ao callback de escrita, com os SHA-256 do ficheiro final, da assinatura e do token. O único destino descrito pelo núcleo é `MASTER OFICIAL — TESTE ISOLADO (sem produção)`; os testes usam apenas uma lista em memória. Em produção o armazenamento deverá fazer uma gravação atómica e idempotente por tarefa. Não repetir automaticamente uma escrita de resultado incerto.

```sh
python -B cloudflare/studio-credentials/test_isolated_signing_gate.py
```

As provas do adaptador ficam no relatório privado 127. Um teste do gatilho de escrita não demonstra uma assinatura comercial, um certificado oficial (pendente), um timestamp real nem uma chamada de assinatura concluída a um prestador. Não criar chaves no navegador/repositório e não ligar a um prestador real até aprovação expressa.

## Antes de qualquer produção

1. Rever um WAV assinado de ensaio, SHA-256 do WAV exato e manifesto legível/verificado com ingrediente.
2. Escolher um assinador genuíno da organização com chave protegida e certificado adequado, sem expor chaves ao Chromium ou ao GitHub. Se o assinador ficar fora do navegador, autorizar expressamente a arquitetura que preserve a privacidade; a interface só assina por canal previsto e com acesso restrito.
3. Integrar todas as rotas numa pré-visualização isolada. Testar WAV e MP3, captação direta sem importação, mídia com ingredientes, estado sem chave e sem autoridade, cadeia inválida/histórico incompleto, limite de memória, mensagens de erro, formatos alternativos, integridade PCM e metadados de exportação. Verificar pelas páginas de entrada em telemóvel e computador.
4. Apenas após aprovação expressa do titular, preparar ativação e rollback com verificação de produção. Nenhuma distribuição automática.
