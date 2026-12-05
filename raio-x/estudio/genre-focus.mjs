const groups = Object.freeze({
  orchestral: Object.freeze({priority:Object.freeze([5,9,10]), explanation:'Segue a dinâmica, a intensidade e o espaço estéreo entre as passagens suaves e fortes.'}),
  voice: Object.freeze({priority:Object.freeze([2,5,10]), explanation:'Segue a consistência de nível, as diferenças entre frases e a distribuição estéreo das vozes.'}),
  beat: Object.freeze({priority:Object.freeze([3,7,8]), explanation:'Observa o peso dos graves, os ataques do ritmo e os picos do sinal.'}),
  acoustic: Object.freeze({priority:Object.freeze([0,5,10]), explanation:'Compara as frases na forma de onda, a dinâmica e o espaço estéreo da gravação.'}),
  studio: Object.freeze({priority:Object.freeze([2,3,8]), explanation:'Segue o nível dos canais, a distribuição de frequências e os picos nos trechos mais fortes.'}),
  spacious: Object.freeze({priority:Object.freeze([4,9,10]), explanation:'Observa a evolução das texturas, a intensidade percebida e a largura estéreo.'}),
  neutral: Object.freeze({priority:Object.freeze([]), explanation:'Todos os gráficos têm o mesmo destaque. As medições são as mesmas em qualquer modo.'})
});
// Display focus only. A genre never changes the audio, measurement algorithms or thresholds.
const genreGroups=new Map([
 ['classical','orchestral'],['opera','voice'],['cinematic','orchestral'],['orchestral','orchestral'],['sacred','voice'],
 ['pop','studio'],['rock','studio'],['indie','studio'],['metal','studio'],['acoustic','acoustic'],
 ['hip-hop','beat'],['rnb','voice'],['electronic','beat'],['ambient','spacious'],['reggae','beat'],
 ['jazz','acoustic'],['blues','acoustic'],['folk','acoustic'],['latina','beat'],['brazilian','beat'],
 ['fado','voice'],['flamenco','acoustic'],['world','acoustic'],['other','neutral']
]);
export function genreFocus(genre) { return groups[genreGroups.get(genre) ?? 'neutral']; }
