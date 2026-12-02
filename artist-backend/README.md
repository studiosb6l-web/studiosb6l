# STUDIOSB6L — candidaturas musicais: armazenamento suspenso

Decisão vinculativa do fundador, 02/12/2026 — Issue #129.

O R2 Paid foi cancelado, com expiração em 02/01/2027. A autorização automática PayPal para Cloudflare foi cancelada. Não reativar R2, criar buckets, adicionar meios de pagamento, contratar substitutos pagos ou disponibilizar grandes ficheiros, mesmo mediante pagamento.

## Estado e manutenção

Este backend é legado; não o publicar como serviço adicional. As instruções anteriores de criação de R2/KV e ativação de uploads foram retiradas. O servidor principal é `cloudflare/artists-api-entry.mjs`, configurado pelo `wrangler.toml` da raiz. A PR #134 suspende as rotas de armazenamento antes de analisar o corpo ou aceder a bindings, remove o binding R2 legado e disponibiliza `/api/storage-status`. Confirmar sempre a versão efetivamente publicada; este documento não é prova de publicação.

`assets/artist-track-submit.js` oculta e desativa o botão legado e desativa a seleção de ficheiros, sem aceitar configuração de reativação. A proteção principal permanece no servidor. Não substituir o envio por email de ficheiros ou por um serviço externo sem limites comprovados.

## Preservação e limites

Não eliminar ficheiros, buckets ou registos sem cópia validada. Métricas que indiquem zero objetos não equivalem a inventário de objetos nem a backup validado. Qualquer inventário ou salvaguarda deve usar acesso existente e orçamento gratuito previamente comprovado; na ausência dessa prova, suspender a operação.

Preservar Workers Free, D1 Free, GitHub Pages, domínio e DNS existentes. Exigir limite de 70% das quotas gratuitas e reserva de 30%; medições ausentes, expiradas ou insuficientes devem impedir operações que dependam dessas quotas. Não criar recursos nem ativar escalamento ou faturação automática.

Não comercializar armazenamento, transferências ou entregas dependentes de R2. A PR #55 fica preservada como rascunho suspenso, sem autorização de integração ou implantação. Prosseguir apenas funcionalidades independentes cuja entrega esteja demonstrada.
