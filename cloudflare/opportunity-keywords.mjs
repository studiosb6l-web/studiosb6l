// Consent-aware, public-opportunity keyword classification. No personal-data harvesting.
export const normalizeText = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export const KEYWORDS = Object.freeze({
  employment: ['musician wanted','hiring musicians','music jobs','audition','vacancy','contratacion','audicion','empleo musical','emprego musica','procura-se musico','vaga musico','recrutement musicien','casting', 'ballet accompanist', 'dance accompanist', 'ballet pianist', 'dance percussionist', 'pianista acompañante', 'pianista acompanhador', 'percussionista acompanhador', 'pianiste accompagnateur', 'ballet audition', 'dance teacher vacancy', 'voiceover casting', 'voice actor wanted', 'opera audition', 'session musician wanted'],
  collaboration: ['collaboration','collaborator','looking for producer','collaboracion','colaboracao','parceria musical','collaboration musicale', 'orchestral arrangement commission', 'encomenda de arranjo', 'encargo de arreglo musical', 'commande d arrangement musical', 'conservatory partnership'],
  performance: ['festival submission','call for artists','open call','concert booking','festival de musica','convocatoria artistas','candidaturas artistas','appel a candidatures','concours musical', 'ballet competition', 'dance gala', 'concurso de ballet', 'gala de dança', 'concours de danse'],
  licensing: ['sync licensing','music for film','film composer','music supervisor','licenciamento musical','musica para cinema','musica para filme','licencia musical','musique de film', 'music for choreography', 'ballet music commission', 'original music for dance', 'musica para coreografia', 'musica para ballet', 'musique pour choregraphie', 'video game music licensing'],
  education: ['conservatory','music school','music teacher','conservatorio','conservatorio de musica','escola de musica','professor de musica','conservatoire','professeur de musique', 'dance school scholarship', 'ballet scholarship', 'bolsa de dança', 'beca de danza', 'bourse de danse', 'conservatory masterclass', 'orchestral backing tracks'],
  promotion: ['promote your music','artist showcase','music promotion','divulgar musica','divulgacao musical','promocion musical','promotion musicale']
});
export function classifyPublicOpportunity(input) {
  const text=normalizeText(input);
  const categories=Object.entries(KEYWORDS).map(([category,words])=>({
    category, matched:words.filter(word=>text.includes(normalizeText(word)))
  })).filter(item=>item.matched.length);
  return {categories, relevant:categories.length>0, requiresReview:true};
}
export function eligibleForPublicDiscovery(item) {
  return Boolean(item && item.sourceAuthorized === true && item.public === true && item.status === 'verified' && item.url && /^https:\/\//.test(item.url));
}
