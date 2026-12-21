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
    "Uso pretendido",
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
    "Intended use",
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
    "Uso previsto",
    "El botón abre un borrador en tu aplicación de correo. Revísalo antes de enviarlo: este sitio no envía ni guarda los datos.",
    "Correo profesional:"
  ]
};
  const section = document.getElementById('clearance');
  const locale = document.documentElement.lang.split('-')[0];
  const lang = Object.hasOwn(copy,locale) ? locale : 'en';
  const text = copy[lang];
  section.lang = lang==='pt' ? 'pt-PT' : lang;
  for (const node of section.querySelectorAll('[data-clearance]')) {
    node.textContent = text[Number(node.dataset.clearance)];
  }
  const fields = [...section.querySelectorAll('input,textarea')];
  section.querySelector('button').addEventListener('click', () => {
    for (const field of fields) {
      field.value = field.value.trim();
      if (!field.reportValidity()) return;
    }
    const clean = value => value.replace(/\r\n|\r|\n/g,'\r\n');
    const body = fields.map((field,i) => text[7+i]+': '+clean(field.value)).join('\r\n');
    const subject = text[0]+' | STUDIOS B6L';
    const encode = value => encodeURIComponent(new TextDecoder().decode(new TextEncoder().encode(value)));
    location.href = 'mailto:studiosb6l@gmail.com?subject='+encode(subject)+'&body='+encode(body);
  });
  document.getElementById('clearance-fields').hidden = false;
})();
