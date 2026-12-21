(() => {
  'use strict';
  const copy = {
  "pt": [
    "Licenciamento & Clearance",
    "A STUDIOS B6L disponibiliza licenciamento direto de obras da BANDA 6 LATINOS para cinema, televisão, publicidade, conteúdos digitais e eventos.",
    "Nas faixas assinaladas como 100% One Stop, reunimos a autorização da composição e da gravação master num único contacto, garantindo um processo de clearance rápido e transparente.",
    "Tipos de uso: Sincronização audiovisual, campanhas publicitárias, trailers, documentários, podcasts e espaços comerciais.",
    "Orçamentos e contratos: Cada projeto é avaliado à medida (território, duração e meio de exibição). O contrato de licenciamento é enviado após validação do pedido.",
    "Acesso a Stems & WAV: Podes pedir versões instrumentais, cortes (15s, 30s, 60s), stems e masters WAV com metadados completos. Confirmamos a disponibilidade, a profundidade de bits e a frequência de amostragem de cada gravação antes da entrega privada.",
    "Pedir Orçamento / Solicitar Stems",
    "Nome",
    "Empresa/Projeto",
    "Email profissional",
    "Descrição da cena e uso pretendido",
    "O botão abre um rascunho na sua aplicação de email. Revise-o antes de enviar: nada é enviado nem guardado por este site.",
    "Email profissional:"
  ],
  "en": [
    "Licensing & Clearance",
    "STUDIOS B6L provides direct licensing of BANDA 6 LATINOS works for film, television, advertising, digital media, and live events.",
    "For tracks marked as 100% One Stop, we clear both composition and master recording rights in a single point of contact for fast, straightforward clearance.",
    "Usage types: Film & TV sync, commercial campaigns, trailers, documentaries, podcasts, and branded spaces.",
    "Quotes & agreements: Licensing fees are tailored to each project (territory, term, and media). Standard licensing agreements are issued upon request and project review.",
    "Stems & WAV delivery: You can request instrumentals, broadcast edits (15s, 30s, 60s), stems and WAV masters with embedded metadata. We confirm availability, bit depth and sample rate for each recording before private delivery.",
    "Request a Quote / Request Stems",
    "Name",
    "Company/Project",
    "Professional email",
    "Scene and intended use description",
    "The button opens a draft in your email app. Review it before sending: nothing is sent or saved by this site.",
    "Professional email:"
  ],
  "es": [
    "Licencias y Clearance",
    "STUDIOS B6L ofrece licencias directas del catálogo de BANDA 6 LATINOS para cine, televisión, publicidad, contenidos digitales y eventos.",
    "En las obras identificadas como 100% One Stop, gestionamos los derechos de composición y de grabación máster en un solo contacto, agilizando al máximo el proceso de clearance.",
    "Tipos de uso: Sincronización audiovisual, campañas publicitarias, tráilers, documentales, pódcasts y espacios comerciales.",
    "Presupuestos y contratos: Cada licencia se valora según las necesidades del proyecto (territorio, duración y medios). El contrato se envía tras la validación de la solicitud.",
    "Entrega de Stems y WAV: Puedes solicitar versiones instrumentales, cortes (15s, 30s, 60s), stems y másteres WAV con metadatos completos. Confirmamos la disponibilidad, la profundidad de bits y la frecuencia de muestreo de cada grabación antes de la entrega privada.",
    "Solicitar Presupuesto / Solicitar Stems",
    "Nombre",
    "Empresa/Proyecto",
    "Correo profesional",
    "Descripción de la escena y uso previsto",
    "El botón abre un borrador en tu aplicación de correo. Revísalo antes de enviarlo: este sitio no envía ni guarda los datos.",
    "Correo profesional:"
  ]
};
  const scopeCopy = {"en":["Media / platform","Territory","Licence term","Paid advertising","Music duration in the project","Indicative budget and currency (optional)","Select if known","Yes","No","Not sure","Optional project details (if known)","e.g. 1,500 EUR","Track / title or link (if known)","Preferred language for the licence document (optional)","e.g. English, 日本語, हिन्दी","Additional notes (optional)","End client / licensee (for agencies)","Project type (e.g. film, series, trailer, ad)","Type of music use (e.g. background, opening, credits, promo)"],"pt":["Meio / plataforma","Território","Prazo da licença","Publicidade paga","Duração da música no projeto","Orçamento indicativo e moeda (opcional)","Selecionar se souber","Sim","Não","Não sei","Detalhes opcionais do projeto (se conhecidos)","ex.: 1 500 EUR","Faixa / título ou ligação (se souber)","Idioma preferido para o documento de licença (opcional)","ex.: português, English, 日本語","Notas adicionais (opcional)","Cliente final / licenciado (para agências)","Tipo de projeto (ex.: filme, série, trailer, anúncio)","Tipo de utilização musical (ex.: fundo, abertura, créditos, promoção)"],"es":["Medio / plataforma","Territorio","Plazo de la licencia","Publicidad de pago","Duración de la música en el proyecto","Presupuesto orientativo y moneda (opcional)","Seleccionar si se conoce","Sí","No","No lo sé","Detalles opcionales del proyecto (si se conocen)","p. ej., 1.500 EUR","Pista / título o enlace (si se conoce)","Idioma preferido para el documento de licencia (opcional)","p. ej., español, English, हिन्दी","Notas adicionales (opcional)","Cliente final / licenciatario (para agencias)","Tipo de proyecto (p. ej., película, serie, tráiler, anuncio)","Tipo de uso de la música (p. ej., fondo, apertura, créditos, promoción)"]};
  const section = document.getElementById('clearance');
  const pageWords = {"pt":["Pedido de licença musical","Conte-nos onde, como e durante quanto tempo quer usar a música.","Contacto e projeto","Faixa, cena e utilização","Orçamento e notas","Voltar à página inicial","Idiomas","Abre um rascunho na sua aplicação de email; o site não envia nem guarda os dados.","Pode também escrever para","Música para imagem • STUDIOS B6L"],"en":["Music licensing request","Tell us where, how and for how long you’d like to use the music.","Contact and project","Track, scene and usage","Budget and notes","Back to home","Languages","Opens a draft in your email app; the site does not send or store your details.","You can also write to","Made for picture • STUDIOS B6L"],"es":["Solicitud de licencia musical","Cuéntenos dónde, cómo y durante cuánto tiempo quiere utilizar la música.","Contacto y proyecto","Pista, escena y uso","Presupuesto y notas","Volver al inicio","Idiomas","Abre un borrador en su aplicación de correo; el sitio no envía ni guarda sus datos.","También puede escribir a","Música para imagen • STUDIOS B6L"]};
  const dedicated = section.hasAttribute('data-dedicated-clearance');
  const locale = dedicated ? (new URLSearchParams(location.search).get('lang') || document.documentElement.lang).toLowerCase().split('-')[0] : document.documentElement.lang.split('-')[0];
  const lang = Object.hasOwn(copy,locale) ? locale : 'en';
  const text = copy[lang];
  if (dedicated) {
    const page = pageWords[lang];
    document.documentElement.lang = lang==='pt' ? 'pt-PT' : lang;
    document.title = page[0] + ' | STUDIOSB6L';
    for (const elem of document.querySelectorAll('[data-request-page]')) elem.textContent = page[Number(elem.dataset.requestPage)];
    for (const elem of document.querySelectorAll('[data-request-page-label]')) elem.setAttribute('aria-label', page[Number(elem.dataset.requestPageLabel)]);
    document.querySelector('.request-languages a[href="?lang=' + lang + '#clearance"]').setAttribute('aria-current','page');
    for (const id of ['request-home','request-home-back']) document.getElementById(id).href = '/?lang=' + lang;
  }
  section.lang = lang==='pt' ? 'pt-PT' : lang;
  for (const node of section.querySelectorAll('[data-clearance]')) {
    node.textContent = text[Number(node.dataset.clearance)];
  }
  const scope = scopeCopy[lang];
  for (const node of section.querySelectorAll('[data-clearance-scope]')) {
    node.textContent = scope[Number(node.dataset.clearanceScope)];
  }
  section.querySelector('#clearance-budget').placeholder = scope[11];
  section.querySelector('#clearance-document-language').placeholder = scope[14];
  const requiredIds = ['name','project','email','use'];
  const scopeIds = ['media','territory','term','advertising','duration','budget','track','document-language','notes','end-client','project-type','music-use'];
  const scopeLabels = [0,1,2,3,4,5,12,13,15,16,17,18];
  const inputs = ids => ids.map(id => section.querySelector('#clearance-'+id));
  const fields = inputs(requiredIds);
  const scopeFields = inputs(scopeIds);
  const ads = {yes:7,no:8,unsure:9};
  section.querySelector('button').addEventListener('click', () => {
    for (const field of fields) {
      field.value = field.value.trim();
      if (!field.reportValidity()) return;
    }
    const clean = value => value.replace(/\r\n|\r|\n/g,'\r\n');
    const lines = fields.map((field,i) => text[7+i]+': '+clean(field.value));
    for (const [i, field] of scopeFields.entries()) {
      if (!field.reportValidity()) return;
      const raw = field.value.trim();
      const value = i === 3 ? (Object.hasOwn(ads,raw) ? scope[ads[raw]] : '') : raw;
      if (value) lines.push(scope[scopeLabels[i]]+': '+clean(value));
    }
    const body = lines.join('\r\n');
    const subject = text[0]+' | STUDIOS B6L';
    const encode = value => encodeURIComponent(new TextDecoder().decode(new TextEncoder().encode(value)));
    location.href = 'mailto:studiosb6l@gmail.com?subject='+encode(subject)+'&body='+encode(body);
  });
  document.getElementById('clearance-fields').hidden = false;
})();
