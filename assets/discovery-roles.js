/* Shared public navigation taxonomy: never used as proof of eligibility or a private profile field. */
(() => {
 'use strict';
 const roles={
  musician:['Músico','Musician','Músico','Musicien','Musiker','musico musician instrumentista instrumentalist musicien musiker organista kantor kyrkomusiker orquestra orchestra','/concertos/artistas/'],
  actor:['Ator / atriz','Actor','Actor / actriz','Acteur / actrice','Schauspiel','ator atriz actores actors actor actress interprete casting comedien comedienne schauspieler','/theatre-cinema/'],
  dancer:['Bailarino / coreógrafo','Dancer / choreographer','Bailarín / coreógrafo','Danse / chorégraphie','Tanz / Choreografie','bailarino bailarina bailarinos bailarinas danca dance dancer danse ballet choreographer coreografo','/dance/'],
  vocalist:['Vocalista / cantor','Singer / vocalist','Cantante / vocalista','Chant / voix','Gesang','vocalista vocalist vocalistas cantor cantora singer singing soprano tenor baritono baritone coro choir chœurs choeur opera','/concertos/artistas/'],
  band:['Banda / grupo','Band / ensemble','Banda / grupo','Groupe / ensemble','Band / Ensemble','banda bandas band bands ensemble grupo','/concertos/artistas/#b6l-band-directory'],
  conductor:['Maestro / maestro de banda','Conductor / band director','Director de orquesta o banda','Direction musicale','Dirigat','maestro conductor dirigent chef-d-orchestre direction-musicale diretor-musical musical-director','/concertos/artistas/'],
  audio:['Técnico / engenheiro de som','Audio technician / engineer','Técnico / ingeniero de sonido','Technique / ingénierie du son','Tontechnik','som audio sound engineer tecnico-de-som tontechnik sound-design design-audiovisual','/audio-profissionais.html'],
  composer:['Compositor / arranjador','Composer / arranger','Compositor / arreglista','Composition / arrangement','Komposition / Arrangement','compositor composer composition arranjador arranjo arranger komponist compositeur','/music-connect/'],
  producer:['Produtor / audiovisual','Producer / audiovisual','Productor / audiovisual','Production / audiovisuel','Produktion / Audiovisuelles','produtor producer production producao produtor-cultural production-audiovisuelle audiovisual filmmaker','/music-connect/'],
  teacher:['Professor / formador','Teacher / trainer','Profesor / formador','Enseignement / formation','Unterricht / Ausbildung','professor professora teacher formador formacao teaching tutor enseignant lehrer','/educacao/'],
  student:['Estudante / conservatório','Student / conservatoire','Estudiante / conservatorio','Études / conservatoire','Studium / Konservatorium','estudante student conservatorio conservatoire bolsa scholarship internship estagio stagiere stipendium','/educacao/']
 };
 const instruments={
  violin:['Violino','Violin','Violín','Violon','Violine','violino violinos violin violinista violinist violon geige'],viola:['Viola de arco','Viola','Viola','Alto','Bratsche','viola violetista violista violist bratsche'],
  cello:['Violoncelo','Cello','Violonchelo','Violoncelle','Cello','violoncelo violonchelo violoncelle violoncelista cellist cello'],bass:['Contrabaixo','Double bass','Contrabajo','Contrebasse','Kontrabass','contrabaixo contrabaixista contrabajo kontrabas kontrabass contrebasse double-bass bassiste'],
  piano:['Piano','Piano','Piano','Piano','Klavier','piano pianista pianist klavier'],keyboard:['Teclados / sintetizador','Keyboards / synth','Teclados / sintetizador','Claviers / synthétiseur','Tasten / Synthesizer','teclado tecladista keyboard keyboards sintetizador synth'],
  organ:['Órgão','Organ','Órgano','Orgue','Orgel','orgao organist organista organ orgel orgue'],accordion:['Acordeão','Accordion','Acordeón','Accordéon','Akkordeon','acordeao acordeon acordeonista accordion accordionist'],
  guitar:['Guitarra','Guitar','Guitarra','Guitare','Gitarre','guitarra guitarra-classica guitarrista guitarist guitar guitare gitarre'],electricbass:['Baixo elétrico','Bass guitar','Bajo eléctrico','Basse électrique','E-Bass','baixo-eletrico bass-guitar bajista electric-bass bassista'],
  harp:['Harpa','Harp','Arpa','Harpe','Harfe','harpa arpista harp harpist harpe harfe'],flute:['Flauta / flautim','Flute / piccolo','Flauta / flautín','Flûte / piccolo','Flöte / Piccolo','flauta flautista flute flautist piccolo flautim quereflote'],
  oboe:['Oboé / corne inglês','Oboe / cor anglais','Oboe / corno inglés','Hautbois / cor anglais','Oboe / Englischhorn','oboe oboista oboist hautbois cor-anglais'],clarinet:['Clarinete','Clarinet','Clarinete','Clarinette','Klarinette','clarinete clarinetista clarinet klarinett clarinette klarinette'],
  bassoon:['Fagote','Bassoon','Fagot','Basson','Fagott','fagote fagot bassoon fagotista basson'],sax:['Saxofone','Saxophone','Saxofón','Saxophone','Saxophon','sax saxofone saxofon saxofonista saxophone'],
  horn:['Trompa','French horn','Trompa','Cor','Horn','trompa trompista french-horn horn cor-d-harmonie valthorn'],trumpet:['Trompete','Trumpet','Trompeta','Trompette','Trompete','trompete trompetista trumpeter trumpet trompeta trompette'],
  trombone:['Trombone','Trombone','Trombón','Trombone','Posaune','trombone trombon trombonista trombonist posaune'],tuba:['Tuba / eufónio','Tuba / euphonium','Tuba / bombardino','Tuba / euphonium','Tuba / Euphonium','tuba tubista eufonio euphonium bombardino'],
  timpani:['Tímpanos','Timpani','Timbales','Timbales','Pauken','timpanos timpanista timpani timpanist timpano pauken'],percussion:['Percussão','Percussion','Percusión','Percussion','Schlagwerk','percussao percusion percussion percussionista percussionist'],
  drums:['Bateria','Drums','Batería','Batterie','Schlagzeug','bateria baterista drummer drums schlagzeug'],mandolin:['Bandolim / mandolim','Mandolin','Mandolina','Mandoline','Mandoline','bandolim mandolim mandolin mandolina'],
  ukulele:['Ukulele / cavaquinho','Ukulele / cavaquinho','Ukelele / cavaquinho','Ukulélé / cavaquinho','Ukulele / Cavaquinho','ukulele ukelele cavaquinho'],recorder:['Flauta de bisel','Recorder','Flauta dulce','Flûte à bec','Blockflöte','flauta-de-bisel flauta-dulce recorder flûte-a-bec blockflote'],
  harmonica:['Harmónica','Harmonica','Armónica','Harmonica','Mundharmonika','harmonica armonica harmonica-player mundharmonika'],traditional:['Outros instrumentos tradicionais','Other traditional instruments','Otros instrumentos tradicionales','Autres instruments traditionnels','Andere traditionelle Instrumente','instrumentos-tradicionais traditional-instrument gaita bagpipe sitar koto oud erhu'],
 };
 const words={
  pt:['Encontrar oportunidades','Audições, castings e vagas','Encontrar talento','Perfis e áreas profissionais','Ouvir obras','Óperas, salmos e música original','Profissão','Todas as profissões','Instrumento','Todos os instrumentos','Ver oportunidades','Explorar esta área','Escolhe uma profissão para encontrar o que procuras.','Pesquisa por nome no diretório; nem todos os perfis indicam o instrumento.'],
  en:['Find opportunities','Auditions, castings and jobs','Find talent','Profiles and professional areas','Listen to works','Operas, psalms and original music','Profession','All professions','Instrument','All instruments','See opportunities','Explore this area','Choose a profession to narrow your search.','Search by name in the directory; not every profile lists an instrument.'],
  es:['Encontrar oportunidades','Audiciones, castings y vacantes','Encontrar talento','Perfiles y áreas profesionales','Escuchar obras','Óperas, salmos y música original','Profesión','Todas las profesiones','Instrumento','Todos los instrumentos','Ver oportunidades','Explorar esta área','Elige una profesión para acotar la búsqueda.','Busca por nombre; no todos los perfiles indican el instrumento.'],
  fr:['Trouver des offres','Auditions, castings et emplois','Trouver des talents','Profils et domaines professionnels','Écouter les œuvres','Opéras, psaumes et musique originale','Profession','Toutes les professions','Instrument','Tous les instruments','Voir les offres','Explorer ce domaine','Choisis une profession pour affiner la recherche.','Recherche par nom ; tous les profils ne précisent pas leur instrument.'],
  de:['Chancen finden','Vorsingen, Castings und Stellen','Talente finden','Profile und Berufsbereiche','Werke anhören','Opern, Psalmen und Originalmusik','Beruf','Alle Berufe','Instrument','Alle Instrumente','Chancen ansehen','Bereich ansehen','Wähle einen Beruf, um die Suche einzugrenzen.','Suche nach Namen; nicht alle Profile nennen ein Instrument.']
 };
 const languages=['pt','en','es','fr','de'];
 const lang=()=>{const l=(document.documentElement.lang||'en').split('-')[0];return words[l]?l:'en'};
 const copy=()=>words[lang()];
 const label=(row)=>row[languages.indexOf(lang())];
 const normalize=(text)=>String(text||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const tokens=(row)=>[...new Set([...row.slice(0,5),...row[5].split(' ')].map(normalize))].filter(Boolean);
 const terms=(data)=>Object.fromEntries(Object.entries(data).map(([k,row])=>[k,tokens(row)]));
 const rt=terms(roles),it=terms(instruments),mt=[...new Set([...rt.musician,...Object.values(it).flat()])];
 const contains=(s,list)=>list.some(t=>s.includes(' '+t+' '));
 function match(row,role,instrument){
  if(!Object.hasOwn(roles,role))return true;
  const primary=' '+normalize([row.title,row.role,row.categoryLabel,row.category].filter(Boolean).join(' '))+' ';
  if(role==='musician'&&Object.hasOwn(instruments,instrument))return contains(primary,it[instrument]);
  return contains(primary,role==='musician'?mt:rt[role]);
 }
 function textMatch(row,query){
  const words=normalize(query).split(' ').filter(Boolean).slice(0,8);
  const target=normalize([row.title,row.role,row.country,row.city,row.categoryLabel,row.category].filter(Boolean).join(' '));
  return words.every(w=>target.includes(w));
 }
 function locationMatch(row,query){
  const words=normalize(query).split(' ').filter(Boolean).slice(0,8);
  const target=normalize([row.city,row.region].filter(Boolean).join(' '));
  return words.every(w=>target.includes(w));
 }
 function fill(select,table,empty,value=''){
  select.replaceChildren(new Option(empty,''));
  for(const [key,row] of Object.entries(table))select.add(new Option(label(row),key));
  select.value=Object.hasOwn(table,value)?value:'';
 }
 window.b6lDiscovery=Object.freeze({roles,instruments,copy,label,match,textMatch,locationMatch,fill,lang});
})();
