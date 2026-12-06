// Editorial translations are bound to the exact original wording so a feed refresh cannot show a stale translation.
(function(root){
 const copy={
  "jobtech-31630562": [
    "Norrköpings Symfoniorkester söker Alternerande stämledare valthorn",
    "Alternating principal horn — Norrköping Symphony Orchestra"
  ],
  "jobtech-31677948": [
    "Stämledare violin 2",
    "Section leader, second violin"
  ],
  "jobtech-31691953": [
    "Malmö Symfoniorkester söker viola tutti",
    "Tutti viola — Malmö Symphony Orchestra"
  ],
  "jobtech-31704619": [
    "Stämledare Violin 2 till Norrköpings symfoniorkester",
    "Second violin — Norrköping Symphony Orchestra"
  ],
  "jobtech-31752462": [
    "Kantor",
    "Church musician"
  ],
  "jobtech-31752505": [
    "Kantor/Musiker",
    "Church musician / musician"
  ],
  "jobtech-31768705": [
    "Kungliga Filharmonikerna söker alternerande stämledare kontrabas.",
    "Alternating principal double bass — Royal Stockholm Philharmonic Orchestra"
  ],
  "jobtech-31777238": [
    "Alternerande stämledare Klarinett till Norrköpings Symfoniorkester",
    "Alternating principal clarinet — Norrköping Symphony Orchestra"
  ],
  "jobtech-31782568": [
    "Kyrkomusiker i Falu Pastorat!",
    "Church musician — Falu Pastorat"
  ],
  "official-au-waso-associate-principal-trumpet-2026": [
    "Trompete principal associado — West Australian Symphony Orchestra",
    "Associate Principal Trumpet — West Australian Symphony Orchestra"
  ],
  "official-au-waso-tutti-viola-2026": [
    "Tutti Viola — West Australian Symphony Orchestra (max-term contract)",
    "Tutti Viola — West Australian Symphony Orchestra (max-term contract)"
  ],
  "official-br-spcd-dancers-2027": [
    "São Paulo Companhia de Dança — Audições 2026/2027",
    "São Paulo Companhia de Dança — Auditions 2026/27"
  ],
  "official-fr-opera-paris-chorus-2027": [
    "Artistes des chœurs en résidence — Académie 2027/2028",
    "Chorus residency — Paris Opera Academy 2027/28"
  ],
  "official-fr-opera-paris-solo-singers-2027": [
    "Residência de cantores solistas — Academia da Ópera de Paris",
    "Solo singers’ residency — Paris Opera Academy"
  ],
  "official-gb-bbc-studios-57024": [
    "BBC Studios: assistente de desenvolvimento em comédia e ficção",
    "BBC Studios: Development Assistant, Comedy and Scripted"
  ],
  "official-gb-liverpool-associate-leader-2027": [
    "Associate Leader — First Violin, sitting No. 2 (50% job share)",
    "Associate Leader — First Violin, sitting No. 2 (50% job share)"
  ],
  "official-hk-phil-share-stage-2027": [
    "Share the Stage — Hong Kong Philharmonic 2026/27",
    "Share the Stage — Hong Kong Philharmonic 2026/27"
  ],
  "official-jp-tokyo-ballet-new-members-2027": [
    "Tokyo Ballet: audições para novos membros",
    "Tokyo Ballet: auditions for new members"
  ],
  "official-nl-nedpho-high-horn-2027": [
    "High horn tutti — Netherlands Philharmonic & Chamber Orchestra (80%)",
    "High horn tutti — Netherlands Philharmonic & Chamber Orchestra (80%)"
  ],
  "official-us-civic-chicago-2027": [
    "Civic Orchestra of Chicago — Auditions 2027/28",
    "Civic Orchestra of Chicago — Auditions 2027/28"
  ],
  "official-us-disney-live-17148": [
    "Disney Live Entertainment: casting para vocalistas e atores",
    "Disney Live Entertainment: casting for vocalists and actors"
  ],
  "official-us-fox-entertainment-r50033967": [
    "FOX Entertainment: estágios de verão em produção e entretenimento",
    "FOX Entertainment: summer internships in production and entertainment"
  ],
  "official-us-los-angeles-cultural-grant-panel-2026": [
    "Los Angeles: seleção de avaliadores para painéis culturais",
    "Los Angeles: call for cultural grant panel reviewers"
  ],
  "official-us-universal-hollywood-163605409": [
    "Universal Studios Hollywood: estágio em design de áudio e vídeo",
    "Universal Studios Hollywood: audio and video design internship"
  ],
  "official-pt-festival-opera-obidos-auditions-2027": [
    "Festival de Ópera de Óbidos — audições para cantores",
    "Óbidos Opera Festival — auditions for singers"
  ],
  "official-es-ballet-barcelona-auditions-2027": [
    "Ballet de Barcelona — audições 2027",
    "Ballet de Barcelona — 2027 auditions"
  ],
  "official-fr-opera-lyon-ballet-auditions-2027": [
    "Ballet da Ópera de Lyon — audição para bailarinos",
    "Lyon Opera Ballet — auditions for dancers"
  ],
  "official-it-teatro-scala-principal-trumpet-2027": [
    "Teatro alla Scala — trompete principal",
    "Teatro alla Scala — Principal Trumpet"
  ],
  "official-de-tanz-giessen-dancers-2027": [
    "TANZ GIEßEN — bailarinos de dança contemporânea",
    "TANZ GIEßEN — contemporary dancers"
  ],
  "official-gb-northern-ballet-dancers-2027": [
    "Northern Ballet — audições para bailarinos",
    "Northern Ballet — auditions for dancers"
  ]
};
 root.b6lOpportunityTitle=(row,locale)=>{
  const title=typeof row?.title==='string'?row.title:'';
  const translation=Object.hasOwn(copy,row?.id)?copy[row.id]:null;
  return String(locale).toLowerCase().split('-')[0]==='en'&&translation?.[0]===title?translation[1]:title;
 };
})(globalThis);
