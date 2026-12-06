# Ensaio privado PRO Business

O Worker de sandbox serve a entrada em `/ensaio/entrar/` e o painel em `/ensaio/`. A publicação preserva o código ativo do sandbox para os restantes caminhos e usa apenas a base D1 isolada. Antes de servir o painel ou aceitar uma utilização, o Worker verifica a sessão e a autorização PRO Business. Uma gravação guardada na Label e uma exportação no Raio-X gastam uma utilização cada, com um máximo de dez por mês civil UTC. Repetir um pedido da mesma operação mantém a contagem.

As páginas `/ensaio/label/` e `/ensaio/raio-x/` reutilizam a estrutura aprovada de cada ferramenta. A Label capta microfone e, opcionalmente, câmara; os medidores com sinal estão identificados e as medições não implementadas não apresentam valores. A câmara só é autorizada na página privada da Label. O Raio-X aceita MP3 e WAV apenas neste ensaio PRO Business, calcula os onze gráficos no dispositivo e exporta o vídeo da faixa completa com som. O pico verdadeiro é uma estimativa, não uma medição certificada. O navegador processa o áudio e grava o vídeo localmente. Os pedidos de contagem transportam apenas a ação e o identificador da operação. A duração máxima no Raio-X é de seis minutos e o ficheiro de origem tem um limite de 20 MB. A entrada em `/ensaio/` apresenta apenas os atalhos para as duas páginas completas.

## Código de entrada

O código aleatório tem 32 bytes e é codificado em base64url. Guardar apenas o seu SHA-256 hexadecimal em `media_pilot_invites` na D1 isolada, com a conta sintética autorizada e uma data de expiração em milissegundos. Fornecer o código ao utilizador de ensaio por canal privado. A entrada aceita cada código uma única vez e emite uma sessão de 30 minutos.

No Android, abrir a entrada de ensaio, selecionar áudio com vídeo na Label antes de gravar, guardar WAV e vídeo; no Raio-X, analisar um MP3 e preparar e guardar o vídeo completo. Confirmar dois usos, a reprodução dos dois resultados e o bloqueio das ferramentas depois de revogar a autorização de ensaio.
