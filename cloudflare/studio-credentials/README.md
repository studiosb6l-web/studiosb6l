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

## Antes de qualquer produção

1. Rever um WAV assinado de ensaio, SHA-256 do WAV exato e manifesto legível/verificado com ingrediente.
2. Escolher um assinador genuíno da organização com chave protegida e certificado adequado, sem expor chaves ao Chromium ou ao GitHub. Se o assinador ficar fora do navegador, autorizar expressamente a arquitetura que preserve a privacidade; a interface só assina por canal previsto e com acesso restrito.
3. Integrar todas as rotas numa pré-visualização isolada. Testar WAV e MP3, captação direta sem importação, mídia com ingredientes, estado sem chave e sem autoridade, cadeia inválida/histórico incompleto, limite de memória, mensagens de erro, formatos alternativos, integridade PCM e metadados de exportação. Verificar pelas páginas de entrada em telemóvel e computador.
4. Apenas após aprovação expressa do titular, preparar ativação e rollback com verificação de produção. Nenhuma distribuição automática.
