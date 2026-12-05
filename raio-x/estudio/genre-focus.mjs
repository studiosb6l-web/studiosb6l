const groups = Object.freeze({
  orchestral: Object.freeze({priority:Object.freeze([5,9,10]), explanations:Object.freeze({en:"Follow the dynamics, loudness and stereo space across quiet and loud passages.",pt:"Segue a dinâmica, a intensidade e o espaço estéreo entre as passagens suaves e fortes."})}),
  voice: Object.freeze({priority:Object.freeze([2,5,10]), explanations:Object.freeze({en:"Follow level consistency, differences between phrases and the stereo placement of the voices.",pt:"Segue a consistência de nível, as diferenças entre frases e a distribuição estéreo das vozes."})}),
  beat: Object.freeze({priority:Object.freeze([3,7,8]), explanations:Object.freeze({en:"Notice the weight of the bass, the rhythmic onsets and the signal peaks.",pt:"Observa o peso dos graves, os ataques do ritmo e os picos do sinal."})}),
  acoustic: Object.freeze({priority:Object.freeze([0,5,10]), explanations:Object.freeze({en:"Compare phrases in the waveform, the dynamics and the stereo space of the recording.",pt:"Compara as frases na forma de onda, a dinâmica e o espaço estéreo da gravação."})}),
  studio: Object.freeze({priority:Object.freeze([2,3,8]), explanations:Object.freeze({en:"Follow the channel levels, frequency distribution and peaks in louder sections.",pt:"Segue o nível dos canais, a distribuição de frequências e os picos nos trechos mais fortes."})}),
  spacious: Object.freeze({priority:Object.freeze([4,9,10]), explanations:Object.freeze({en:"Notice how the textures evolve, along with perceived loudness and stereo width.",pt:"Observa a evolução das texturas, a intensidade percebida e a largura estéreo."})}),
  neutral: Object.freeze({priority:Object.freeze([]), explanations:Object.freeze({en:"All graphs receive equal emphasis. The measurements are the same in every mode.",pt:"Todos os gráficos têm o mesmo destaque. As medições são as mesmas em qualquer modo."})})
});
// Display focus only. A genre never changes the audio, measurement algorithms or thresholds.
const genreGroups=new Map([
 ['classical','orchestral'],['opera','voice'],['cinematic','orchestral'],['orchestral','orchestral'],['sacred','voice'],
 ['pop','studio'],['rock','studio'],['indie','studio'],['metal','studio'],['acoustic','acoustic'],
 ['hip-hop','beat'],['rnb','voice'],['electronic','beat'],['ambient','spacious'],['reggae','beat'],
 ['jazz','acoustic'],['blues','acoustic'],['folk','acoustic'],['latina','beat'],['brazilian','beat'],
 ['fado','voice'],['flamenco','acoustic'],['world','acoustic'],['other','neutral']
]);
export function genreFocus(genre, locale = 'en') {
  const group = groups[genreGroups.get(genre) ?? 'neutral'];
  const lang = String(locale ?? '').toLowerCase().split(/[-_]/)[0];
  return Object.freeze({priority:group.priority, explanation:group.explanations[lang === 'pt' ? 'pt' : 'en']});
}
