(() => {
  'use strict';
  // Shared labels only: never replace cards, links, event handlers or release titles.
  const copy = {
    en: 'Explore the professional network|Choose your sector. These are navigation categories, not verified member profiles.|Professional sectors|Artists & bands|Discover artists and musical projects|Dance & Ballet|Explore the dance sector|Schools & conservatories|Education and professional training|Promoters & venues|Concerts and performing arts|Professional opportunities|Explore available opportunities|Ambassador programme|Invited professionals and institutions; access subject to founder approval|Browse this section|Verified member profiles and live platform statistics will be displayed when validated data is available.|One account. Endless opportunities.|Music · Dance & Ballet · Cinema · Education · Entertainment|Create a free VISITOR account|Explore free VISITOR access →|Free|Annual rate: two months included free.|View plan details|Brazil · Official playlists|Christmas · Official playlists|New playlists · Sync licensing|Download our app|Direct music licensing enquiries',
    pt: 'Explora a rede profissional|Escolhe o teu setor. Estas categorias servem para navegar; não são perfis de membros verificados.|Setores profissionais|Artistas e bandas|Descobre artistas e projetos musicais|Dança e balé|Explora o setor da dança|Escolas e conservatórios|Educação e formação profissional|Promotores e salas de espetáculos|Concertos e artes performativas|Oportunidades profissionais|Explora as oportunidades disponíveis|Programa de Embaixadores|Para profissionais e instituições convidados; acesso sujeito à aprovação do fundador|Explorar esta secção|Os perfis de membros verificados e as estatísticas da plataforma em direto serão apresentados quando houver dados validados.|Uma conta. Inúmeras oportunidades.|Música · Dança e balé · Cinema · Educação · Entretenimento|Cria uma conta VISITOR gratuita|Explora o acesso gratuito VISITOR →|Grátis|Tarifa anual: dois meses incluídos gratuitamente.|Ver detalhes do plano|Brasil · Playlists oficiais|Natal · Playlists oficiais|Novas playlists · Licenciamento para sincronização|Descarrega a nossa app|Contacto direto para licenciamento musical',
    es: 'Explora la red profesional|Elige tu sector. Son categorías de navegación, no perfiles de miembros verificados.|Sectores profesionales|Artistas y grupos|Descubre artistas y proyectos musicales|Danza y ballet|Explora el sector de la danza|Escuelas y conservatorios|Educación y formación profesional|Promotores y salas|Conciertos y artes escénicas|Oportunidades profesionales|Explora las oportunidades disponibles|Programa de embajadores|Profesionales e instituciones invitados; acceso sujeto a la aprobación del fundador|Explorar esta sección|Los perfiles verificados y las estadísticas de la plataforma en directo se mostrarán cuando haya datos validados.|Una cuenta. Infinitas oportunidades.|Música · Danza y ballet · Cine · Educación · Entretenimiento|Crea una cuenta VISITOR gratuita|Explora el acceso gratuito VISITOR →|Gratis|Tarifa anual: dos meses gratis incluidos.|Ver detalles del plan|Brasil · Listas oficiales|Navidad · Listas oficiales|Nuevas listas · Licencias de sincronización|Descarga nuestra aplicación|Contacto directo para licencias musicales',
    fr: 'Explorez le réseau professionnel|Choisissez votre secteur. Il s’agit de catégories de navigation, pas de profils de membres vérifiés.|Secteurs professionnels|Artistes et groupes|Découvrez des artistes et des projets musicaux|Danse et ballet|Explorez le secteur de la danse|Écoles et conservatoires|Enseignement et formation professionnelle|Organisateurs et salles|Concerts et arts de la scène|Opportunités professionnelles|Découvrez les opportunités disponibles|Programme des ambassadeurs|Professionnels et institutions invités ; accès soumis à l’approbation du fondateur|Explorer cette rubrique|Les profils vérifiés et les statistiques en direct seront affichés lorsque les données auront été validées.|Un compte. De multiples opportunités.|Musique · Danse et ballet · Cinéma · Éducation · Divertissement|Créez un compte VISITOR gratuit|Découvrez l’accès gratuit VISITOR →|Gratuit|Tarif annuel : deux mois gratuits inclus.|Voir le détail de l’offre|Brésil · Playlists officielles|Noël · Playlists officielles|Nouvelles playlists · Licences de synchronisation|Téléchargez notre application|Contact direct pour les licences musicales',
    de: 'Entdecken Sie das berufliche Netzwerk|Wählen Sie Ihren Bereich. Dies sind Navigationskategorien, keine verifizierten Mitgliederprofile.|Berufsfelder|Künstler und Bands|Entdecken Sie Künstler und Musikprojekte|Tanz und Ballett|Entdecken Sie die Tanzbranche|Schulen und Konservatorien|Bildung und berufliche Ausbildung|Veranstalter und Spielstätten|Konzerte und darstellende Künste|Berufliche Möglichkeiten|Entdecken Sie verfügbare Angebote|Botschafterprogramm|Eingeladene Fachleute und Institutionen; Zugang nach Zustimmung des Gründers|Diesen Bereich entdecken|Verifizierte Mitgliederprofile und Live-Statistiken werden angezeigt, sobald geprüfte Daten vorliegen.|Ein Konto. Unzählige Möglichkeiten.|Musik · Tanz und Ballett · Kino · Bildung · Unterhaltung|Kostenloses VISITOR-Konto erstellen|Kostenlosen VISITOR-Zugang ansehen →|Kostenlos|Jahrestarif: zwei kostenlose Monate inbegriffen.|Tarifdetails ansehen|Brasilien · Offizielle Playlists|Weihnachten · Offizielle Playlists|Neue Playlists · Synchronisationslizenzen|Unsere App herunterladen|Direkter Kontakt für Musiklizenzen',
    ja: 'プロフェッショナルネットワークを見る|業界を選んでください。これらは閲覧用のカテゴリーで、確認済み会員のプロフィールではありません。|業界一覧|アーティストとバンド|アーティストと音楽プロジェクトを探す|ダンスとバレエ|ダンス業界を見る|学校と音楽院|教育と職業訓練|主催者と会場|コンサートと舞台芸術|仕事・募集情報|募集中の機会を見る|アンバサダープログラム|招待された専門家と機関が対象です。参加には創設者の承認が必要です。|この分野を見る|確認済みの会員プロフィールとプラットフォームのリアルタイム統計は、検証済みデータが揃い次第表示します。|一つのアカウントで広がる可能性。|音楽 · ダンスとバレエ · 映画 · 教育 · エンターテインメント|無料のVISITORアカウントを作成|無料のVISITORアクセスを見る →|無料|年間料金には2か月分の無料期間が含まれます。|プランの詳細を見る|ブラジル · 公式プレイリスト|クリスマス · 公式プレイリスト|新着プレイリスト · 同期使用ライセンス|アプリをダウンロード|音楽ライセンスの直接窓口',
    zh: '探索专业网络|请选择您的行业。这些是导航分类，并非经过核验的会员档案。|专业领域|艺人与乐队|发现艺人和音乐项目|舞蹈与芭蕾|探索舞蹈行业|学校与音乐学院|教育与职业培训|主办方与场馆|音乐会与表演艺术|职业机会|查看可申请的机会|大使计划|面向受邀的专业人士和机构；参与须经创始人批准|浏览此版块|获得经核验的数据后，将显示已验证的会员档案和实时平台统计。|一个账户，无限机遇。|音乐 · 舞蹈与芭蕾 · 电影 · 教育 · 娱乐|创建免费的 VISITOR 账户|了解 VISITOR 免费权限 →|免费|年度方案含两个月免费使用。|查看方案详情|巴西 · 官方播放列表|圣诞节 · 官方播放列表|新播放列表 · 同步授权|下载我们的应用|音乐授权直接咨询',
    ar: 'تصفّح الشبكة المهنية|اختر قطاعك. هذه أقسام للتصفّح وليست ملفات أعضاء موثّقة.|القطاعات المهنية|الفنانون والفرق|اكتشف الفنانين والمشاريع الموسيقية|الرقص والباليه|استكشف قطاع الرقص|المدارس والمعاهد الموسيقية|التعليم والتدريب المهني|المنظمون وأماكن العروض|الحفلات والفنون الأدائية|فرص مهنية|استكشف الفرص المتاحة|برنامج السفراء|للمهنيين والمؤسسات المدعوة؛ يتطلب الوصول موافقة المؤسس|تصفّح هذا القسم|ستظهر ملفات الأعضاء الموثّقة وإحصاءات المنصة الفورية عند توافر بيانات معتمدة.|حساب واحد وفرص لا حصر لها.|الموسيقى · الرقص والباليه · السينما · التعليم · الترفيه|أنشئ حساب VISITOR مجانياً|تعرّف على الوصول المجاني عبر VISITOR ←|مجاني|يشمل السعر السنوي شهرين مجانيين.|عرض تفاصيل الخطة|البرازيل · قوائم التشغيل الرسمية|عيد الميلاد · قوائم التشغيل الرسمية|قوائم تشغيل جديدة · ترخيص المزامنة|نزّل تطبيقنا|التواصل المباشر بشأن ترخيص الموسيقى',
    ru: 'ПРОФЕССИОНАЛЬНАЯ СЕТЬ|Выберите свою сферу. Это разделы для навигации, а не проверенные профили участников.|Профессиональные сферы|Артисты и группы|Откройте для себя артистов и музыкальные проекты|Танец и балет|Познакомьтесь со сферой танца|Школы и консерватории|Образование и профессиональная подготовка|Организаторы и площадки|Концерты и сценические искусства|Профессиональные возможности|Посмотрите доступные предложения|Программа амбассадоров|Для приглашённых специалистов и учреждений; доступ с одобрения основателя|Перейти в раздел|Проверенные профили участников и текущая статистика платформы появятся после проверки данных.|Один аккаунт. Множество возможностей.|Музыка · Танец и балет · Кино · Образование · Развлечения|Создать бесплатный аккаунт VISITOR|Узнать о бесплатном доступе VISITOR →|Бесплатно|Годовой тариф включает два бесплатных месяца.|Подробнее о тарифе|Бразилия · Официальные плейлисты|Рождество · Официальные плейлисты|Новые плейлисты · Лицензии на синхронизацию|Скачать приложение|Прямой контакт по музыкальным лицензиям',
    uk: 'ДОСЛІДІТЬ ПРОФЕСІЙНУ МЕРЕЖУ|Оберіть свою галузь. Це категорії для навігації, а не перевірені профілі учасників.|Професійні галузі|Артисти та гурти|Відкрийте для себе артистів і музичні проєкти|Танець і балет|Ознайомтеся зі сферою танцю|Школи та консерваторії|Освіта й професійна підготовка|Організатори та майданчики|Концерти й сценічне мистецтво|Професійні можливості|Перегляньте доступні пропозиції|Програма амбасадорів|Для запрошених фахівців та установ; доступ за погодженням засновника|Перейти до розділу|Перевірені профілі учасників і поточна статистика платформи з’являться після перевірки даних.|Один обліковий запис. Безліч можливостей.|Музика · Танець і балет · Кіно · Освіта · Розваги|Створити безплатний обліковий запис VISITOR|Дізнатися про безплатний доступ VISITOR →|Безплатно|Річний тариф включає два безплатні місяці.|Переглянути умови тарифу|Бразилія · Офіційні плейлисти|Різдво · Офіційні плейлисти|Нові плейлисти · Ліцензії на синхронізацію|Завантажити наш застосунок|Прямий контакт щодо музичних ліцензій',
  };
  const editorial = {
    en: ["Official STUDIOSB6L music newsletter", "Discover What Comes Next", "Original compositions, new releases, cinematic projects and selected studio announcements. Join the official STUDIOSB6L music news community.", "Free subscription · We use your email only for STUDIOSB6L updates · Unsubscribe anytime", "Music News · More information", "Film · Television · Trailers · Streaming", "Original Music for Film & TV — Sync Licensing", "Discover original cinematic soundtracks, orchestral scores, dramatic indie rock and theatrical compositions by BANDA 6 LATINOS. We welcome professional enquiries from film, TV, streaming, trailer and advertising producers and music supervisors worldwide.", "Explore Music Licensing for Film & TV", "STUDIOSB6L · Supporters and partners", "Support the Future of STUDIOSB6L", "Support independent cinematic music, new productions, studio technology and professional sound systems.", "Voluntary Support · From €2 / Corporate Partners"],
    pt: ["Newsletter oficial de música da STUDIOSB6L", "Descobre o que vem a seguir", "Composições originais, novos lançamentos, projetos cinematográficos e novidades selecionadas do estúdio. Junta-te à comunidade oficial da STUDIOSB6L.", "Subscrição gratuita · Usamos o teu e-mail só para novidades da STUDIOSB6L · Cancela quando quiseres", "Notícias de música · Mais informações", "Cinema · Televisão · Trailers · Streaming", "Música original para cinema e TV: licenciamento de sincronização", "Descobre bandas sonoras cinematográficas, orquestrais, indie rock dramático e composições teatrais originais da BANDA 6 LATINOS. Recebemos pedidos de profissionais de cinema, TV, streaming, trailers e publicidade e de supervisores musicais de todo o mundo.", "Explorar o licenciamento musical para cinema e TV", "STUDIOSB6L · Apoiantes e parceiros", "Apoia o futuro da STUDIOSB6L", "Apoia a música cinematográfica independente, novas produções, tecnologia de estúdio e sistemas de som profissionais.", "Apoio voluntário · A partir de 2 € / Parceiros empresariais"],
    es: ["Boletín musical oficial de STUDIOSB6L", "Descubre lo que viene", "Composiciones originales, nuevos lanzamientos, proyectos cinematográficos y noticias seleccionadas del estudio. Únete a la comunidad oficial de STUDIOSB6L.", "Suscripción gratuita · Usamos tu correo solo para novedades de STUDIOSB6L · Date de baja cuando quieras", "Noticias musicales · Más información", "Cine · Televisión · Tráilers · Streaming", "Música original para cine y TV: licencias de sincronización", "Descubre bandas sonoras, música orquestal, indie rock dramático y composiciones teatrales originales de BANDA 6 LATINOS. Atendemos consultas de profesionales de cine, TV, streaming, tráilers y publicidad y de supervisores musicales de todo el mundo.", "Explorar licencias de música para cine y TV", "STUDIOSB6L · Colaboradores y socios", "Apoya el futuro de STUDIOSB6L", "Apoya la música cinematográfica independiente, nuevas producciones, tecnología de estudio y sistemas de sonido profesionales.", "Apoyo voluntario · Desde 2 € / Socios empresariales"],
    fr: ["Newsletter musicale officielle de STUDIOSB6L", "Découvrez la suite", "Compositions originales, nouveautés, projets cinématographiques et actualités du studio. Rejoignez la communauté officielle de STUDIOSB6L.", "Abonnement gratuit · Votre e-mail sert uniquement aux actualités de STUDIOSB6L · Désabonnement à tout moment", "Actualités musicales · En savoir plus", "Cinéma · Télévision · Bandes-annonces · Streaming", "Musique originale pour le cinéma et la TV : licences de synchronisation", "Découvrez les bandes originales, les œuvres orchestrales, le rock indépendant et les compositions théâtrales de BANDA 6 LATINOS. Nous recevons les demandes des professionnels du cinéma, de la TV, du streaming, des bandes-annonces et de la publicité ainsi que des superviseurs musicaux du monde entier.", "Explorer les licences de musique pour le cinéma et la TV", "STUDIOSB6L · Soutiens et partenaires", "Soutenez l’avenir de STUDIOSB6L", "Soutenez la musique de film indépendante, les nouvelles productions, les technologies de studio et les systèmes audio professionnels.", "Soutien volontaire · À partir de 2 € / Partenaires entreprises"],
    de: ["Offizieller Musiknewsletter von STUDIOSB6L", "Entdecken Sie, was als Nächstes kommt", "Originalkompositionen, Neuerscheinungen, Filmprojekte und ausgewählte Studionachrichten. Werden Sie Teil der offiziellen STUDIOSB6L-Community.", "Kostenlos · Ihre E-Mail-Adresse dient nur STUDIOSB6L-Neuigkeiten · Jederzeit abbestellbar", "Musiknachrichten · Weitere Informationen", "Film · Fernsehen · Trailer · Streaming", "Originalmusik für Film und TV: Synchronisationslizenzen", "Entdecken Sie Originalsoundtracks, Orchestermusik, dramatischen Indie-Rock und Theaterkompositionen von BANDA 6 LATINOS. Wir beantworten Anfragen von Filmschaffenden, TV-, Streaming-, Trailer- und Werbeproduzenten sowie Musik-Supervisoren weltweit.", "Musiklizenzen für Film und TV entdecken", "STUDIOSB6L · Förderer und Partner", "Unterstützen Sie die Zukunft von STUDIOSB6L", "Unterstützen Sie unabhängige Filmmusik, neue Produktionen, Studiotechnik und professionelle Soundsysteme.", "Freiwilliger Beitrag · Ab 2 € / Unternehmenspartner"],
    ja: ["STUDIOSB6L公式音楽ニュースレター", "次の作品やニュースをチェック", "オリジナル作品、新リリース、映画音楽のプロジェクト、スタジオからのお知らせをお届けします。STUDIOSB6Lの公式コミュニティにご参加ください。", "無料購読 · メールはSTUDIOSB6Lからのお知らせのみに使用 · いつでも解除できます", "音楽ニュース · 詳細", "映画 · テレビ · 予告編 · 配信", "映画・テレビ向けオリジナル音楽：同期使用ライセンス", "BANDA 6 LATINOSのオリジナルサウンドトラック、オーケストラ作品、ドラマチックなインディーロック、舞台音楽をご覧ください。世界各地の映画・テレビ・配信・予告編・広告の制作者や音楽スーパーバイザーからのご相談を受け付けています。", "映画・テレビ向けライセンスを見る", "STUDIOSB6L · 支援者とパートナー", "STUDIOSB6Lの未来を支援する", "インディペンデントな映画音楽、新作、スタジオ技術、業務用音響システムの開発をご支援ください。", "任意の支援 · 2ユーロから／企業パートナー"],
    zh: ["STUDIOSB6L 官方音乐通讯", "了解最新动向", "原创作品、新发行、电影音乐项目及精选工作室动态。加入 STUDIOSB6L 官方音乐社区。", "免费订阅 · 邮箱仅用于接收 STUDIOSB6L 动态 · 随时退订", "音乐动态 · 更多信息", "电影 · 电视 · 预告片 · 流媒体", "影视原创音乐：同步授权", "探索 BANDA 6 LATINOS 的原创电影配乐、管弦乐、戏剧性独立摇滚及舞台音乐。我们欢迎全球电影、电视、流媒体、预告片和广告制作人及音乐监制咨询。", "查看影视音乐授权", "STUDIOSB6L · 支持者与合作伙伴", "支持 STUDIOSB6L 的未来", "支持独立电影音乐、新制作、录音室技术与专业音响系统。", "自愿支持 · 2 欧元起／企业合作伙伴"],
    ar: ["النشرة الموسيقية الرسمية لـSTUDIOSB6L", "اكتشف ما هو قادم", "مؤلفات أصلية وإصدارات جديدة ومشاريع سينمائية وأخبار مختارة من الاستوديو. انضم إلى المجتمع الرسمي لـSTUDIOSB6L.", "اشتراك مجاني · نستخدم بريدك لأخبار STUDIOSB6L فقط · يمكنك إلغاء الاشتراك في أي وقت", "أخبار الموسيقى · المزيد من المعلومات", "السينما · التلفزيون · المقاطع الدعائية · البث الرقمي", "موسيقى أصلية للسينما والتلفزيون: ترخيص المزامنة", "اكتشف الموسيقى التصويرية والأوركسترالية وروك الإندي الدرامي والموسيقى المسرحية الأصلية من BANDA 6 LATINOS. نرحب باستفسارات مشرفي الموسيقى ومنتجي السينما والتلفزيون والبث الرقمي والمقاطع الدعائية والإعلانات حول العالم.", "تصفّح تراخيص الموسيقى للسينما والتلفزيون", "STUDIOSB6L · الداعمون والشركاء", "ادعم مستقبل STUDIOSB6L", "ادعم الموسيقى السينمائية المستقلة والإنتاج الجديد وتقنيات الاستوديو وأنظمة الصوت الاحترافية.", "دعم طوعي · من يوروين / شركاء الشركات"],
    ru: ["Официальная музыкальная рассылка STUDIOSB6L", "Узнайте, что дальше", "Оригинальные произведения, новые релизы, кинопроекты и избранные новости студии. Присоединяйтесь к официальному сообществу STUDIOSB6L.", "Бесплатно · Адрес нужен только для новостей STUDIOSB6L · Отписаться можно в любое время", "Музыкальные новости · Подробнее", "Кино · Телевидение · Трейлеры · Стриминг", "Оригинальная музыка для кино и ТВ: лицензии на синхронизацию", "Послушайте оригинальные саундтреки, оркестровые произведения, драматический инди-рок и театральные композиции BANDA 6 LATINOS. Мы принимаем запросы музыкальных супервайзеров и специалистов кино, ТВ, стриминга, трейлеров и рекламы со всего мира.", "Лицензии на музыку для кино и ТВ", "STUDIOSB6L · Благотворители и партнёры", "Поддержите будущее STUDIOSB6L", "Поддержите независимую киномузыку, новые проекты, студийные технологии и профессиональные звуковые системы.", "Добровольная поддержка · От 2 € / Корпоративным партнёрам"],
    uk: ["Офіційна музична розсилка STUDIOSB6L", "Дізнайтеся, що буде далі", "Оригінальні твори, нові релізи, кінопроєкти й вибрані новини студії. Приєднайтеся до офіційної спільноти STUDIOSB6L.", "Безплатно · Адресу використовуємо лише для новин STUDIOSB6L · Відпишіться будь-коли", "Музичні новини · Докладніше", "Кіно · Телебачення · Трейлери · Стримінг", "Оригінальна музика для кіно й ТБ: ліцензії на синхронізацію", "Відкрийте для себе оригінальні саундтреки, оркестрові твори, драматичний інді-рок і театральні композиції BANDA 6 LATINOS. Запрошуємо звертатися музичних супервайзерів і фахівців кіно, ТБ, стримінгу, трейлерів та реклами з усього світу.", "Ліцензії на музику для кіно й ТБ", "STUDIOSB6L · Доброчинці й партнери", "Підтримайте майбутнє STUDIOSB6L", "Підтримайте незалежну кіномузику, нові проєкти, студійні технології й професійні звукові системи.", "Добровільна підтримка · Від 2 € / Корпоративним партнерам"],
  };
  const panels = {
    en: ["Collection", "Choose an official collection to listen here.", "Sacred · Gregorian · Choral", "Sacred voices. Timeless atmosphere.", "Explore sacred, choral and Gregorian-inspired music by BANDA 6 LATINOS, from contemplative voices to expansive orchestral works.", "Explore the music catalogue", "Business advertising", "Advertise with STUDIOSB6L", "Reach music, dance, cinema and education professionals. Campaigns from €19.90 per 30 days.", "Explore advertising options", "Request an advertising campaign"],
    pt: ["Coleção", "Escolhe uma coleção oficial para ouvires aqui.", "Sacra · Gregoriana · Coral", "Vozes sacras. Uma atmosfera intemporal.", "Explora a música sacra, coral e de inspiração gregoriana da BANDA 6 LATINOS, das vozes contemplativas às grandes obras orquestrais.", "Explorar o catálogo musical", "Publicidade para empresas", "Anuncia na STUDIOSB6L", "Chega a profissionais da música, dança, cinema e educação. Campanhas desde 19,90 € por 30 dias.", "Explorar opções de publicidade", "Pedir uma campanha publicitária"],
    es: ["Colección", "Elige una colección oficial para escucharla aquí.", "Sacra · Gregoriana · Coral", "Voces sacras. Una atmósfera atemporal.", "Explora la música sacra, coral y de inspiración gregoriana de BANDA 6 LATINOS, desde voces contemplativas hasta grandes obras orquestales.", "Explorar el catálogo musical", "Publicidad para empresas", "Anúnciate en STUDIOSB6L", "Llega a profesionales de la música, la danza, el cine y la educación. Campañas desde 19,90 € por 30 días.", "Explorar opciones de publicidad", "Solicitar una campaña publicitaria"],
    fr: ["Collection", "Choisissez une collection officielle à écouter ici.", "Sacré · Grégorien · Choral", "Voix sacrées. Une atmosphère intemporelle.", "Découvrez la musique sacrée, chorale et d’inspiration grégorienne de BANDA 6 LATINOS, des voix contemplatives aux grandes œuvres orchestrales.", "Explorer le catalogue musical", "Publicité pour les entreprises", "Annoncez sur STUDIOSB6L", "Touchez les professionnels de la musique, de la danse, du cinéma et de l’éducation. Campagnes à partir de 19,90 € pour 30 jours.", "Explorer les options publicitaires", "Demander une campagne publicitaire"],
    de: ["Sammlung", "Wählen Sie eine offizielle Sammlung aus und hören Sie sie hier an.", "Geistlich · Gregorianisch · Choral", "Geistliche Stimmen. Zeitlose Atmosphäre.", "Entdecken Sie geistliche, chorale und gregorianisch inspirierte Musik von BANDA 6 LATINOS, von besinnlichen Stimmen bis zu großen Orchesterwerken.", "Musikkatalog entdecken", "Unternehmenswerbung", "Werben Sie auf STUDIOSB6L", "Erreichen Sie Fachleute aus Musik, Tanz, Film und Bildung. Kampagnen ab 19,90 € pro 30 Tage.", "Werbemöglichkeiten entdecken", "Werbekampagne anfragen"],
    ja: ["コレクション", "公式コレクションを選ぶと、ここで聴くことができます。", "宗教音楽 · グレゴリオ聖歌 · 合唱", "祈りの声。時を超える響き。", "静かな声楽から壮大な管弦楽まで、BANDA 6 LATINOSの宗教音楽、合唱曲、グレゴリオ聖歌に着想を得た作品をご覧ください。", "音楽カタログを見る", "企業向け広告", "STUDIOSB6Lに広告を掲載する", "音楽、ダンス、映画、教育の専門家に情報を届けます。キャンペーンは30日間19.90ユーロから。", "広告オプションを見る", "広告キャンペーンを申し込む"],
    zh: ["作品集", "选择官方作品集，即可在此收听。", "宗教音乐 · 格里高利圣咏 · 合唱", "神圣的歌声，永恒的氛围。", "探索 BANDA 6 LATINOS 的宗教音乐、合唱和受格里高利圣咏启发的作品，从沉静的声乐到宏大的管弦乐。", "浏览音乐目录", "企业广告", "在 STUDIOSB6L 投放广告", "触达音乐、舞蹈、电影与教育领域的专业人士。广告活动每 30 天 19.90 欧元起。", "查看广告方案", "申请广告活动"],
    ar: ["المجموعة", "اختر مجموعة رسمية للاستماع إليها هنا.", "موسيقى دينية · تراتيل غريغورية · كورال", "أصوات روحانية وأجواء لا يحدّها الزمن.", "استكشف موسيقى BANDA 6 LATINOS الدينية والكورالية والمستلهمة من التراتيل الغريغورية، من الأصوات التأملية الهادئة إلى الأعمال الأوركسترالية الرحبة.", "تصفّح فهرس الموسيقى", "إعلانات الشركات", "أعلن عبر STUDIOSB6L", "تواصل مع المتخصصين في الموسيقى والرقص والسينما والتعليم. تبدأ الحملات من 19.90 يورو لكل 30 يوماً.", "تصفّح خيارات الإعلان", "اطلب حملة إعلانية"],
    ru: ["Коллекция", "Выберите официальную коллекцию, чтобы послушать её здесь.", "Духовная · Григорианская · Хоровая", "Духовное пение. Атмосфера вне времени.", "Откройте для себя духовную, хоровую и вдохновлённую григорианскими песнопениями музыку BANDA 6 LATINOS: от созерцательных голосов до масштабных оркестровых произведений.", "Посмотреть музыкальный каталог", "Реклама для бизнеса", "Реклама на STUDIOSB6L", "Заявите о себе специалистам из сфер музыки, танца, кино и образования. Кампании от 19,90 € за 30 дней.", "Посмотреть форматы рекламы", "Запросить рекламную кампанию"],
    uk: ["Колекція", "Оберіть офіційну колекцію, щоб прослухати її тут.", "Духовна · Григоріанська · Хорова", "Духовні голоси. Атмосфера поза часом.", "Відкрийте для себе духовну, хорову та натхненну григоріанськими співами музику BANDA 6 LATINOS: від споглядальних голосів до масштабних оркестрових творів.", "Переглянути музичний каталог", "Реклама для бізнесу", "Рекламуйтеся на STUDIOSB6L", "Розкажіть про себе фахівцям музики, танцю, кіно й освіти. Кампанії від 19,90 € за 30 днів.", "Переглянути рекламні пропозиції", "Запитати про рекламну кампанію"],
  };
  const legalNotice = {
    pt: ["DIREITOS DE EXPLORAÇÃO E LICENCIAMENTO MUSICAL", "As obras musicais apresentadas pela BANDA 6 LATINOS | STUDIOSB6L integram um catálogo de produção musical independente. A STUDIOSB6L declara dispor das autorizações e licenças comerciais aplicáveis à utilização, distribuição e exploração das gravações do seu catálogo, nos termos das respetivas condições contratuais. A gestão dos direitos e dos pedidos de sincronização, reprodução e utilização comercial é realizada diretamente pela STUDIOSB6L, dentro do âmbito dos direitos e autorizações efetivamente detidos.", "STUDIOSB6L — Independent Music Production & Licensing · Todos os direitos aplicáveis reservados."],
    en: ["RIGHTS OF EXPLOITATION AND MUSIC LICENSING", "The musical works presented by BANDA 6 LATINOS | STUDIOSB6L form part of an independent music production catalogue. STUDIOSB6L states that it holds the commercial authorisations and licences applicable to the use, distribution and exploitation of recordings in its catalogue, subject to the relevant contractual terms. STUDIOSB6L directly manages the rights and requests for synchronisation, reproduction and commercial use within the scope of the rights and authorisations it actually holds.", "STUDIOSB6L · Independent music production and licensing · All applicable rights reserved."],
    es: ["DERECHOS DE EXPLOTACIÓN Y LICENCIAS MUSICALES", "Las obras musicales presentadas por BANDA 6 LATINOS | STUDIOSB6L forman parte de un catálogo de producción musical independiente. STUDIOSB6L declara disponer de las autorizaciones y licencias comerciales aplicables al uso, la distribución y la explotación de las grabaciones de su catálogo, de conformidad con las condiciones contractuales correspondientes. STUDIOSB6L gestiona directamente los derechos y las solicitudes de sincronización, reproducción y uso comercial dentro del alcance de los derechos y autorizaciones que efectivamente posee.", "STUDIOSB6L · Producción musical independiente y licencias · Todos los derechos aplicables reservados."],
    fr: ["DROITS D’EXPLOITATION ET LICENCES MUSICALES", "Les œuvres musicales présentées par BANDA 6 LATINOS | STUDIOSB6L font partie d’un catalogue de production musicale indépendante. STUDIOSB6L déclare disposer des autorisations et licences commerciales applicables à l’utilisation, à la distribution et à l’exploitation des enregistrements de son catalogue, conformément aux conditions contractuelles correspondantes. STUDIOSB6L gère directement les droits et les demandes de synchronisation, de reproduction et d’utilisation commerciale dans la limite des droits et autorisations qu’elle détient effectivement.", "STUDIOSB6L · Production musicale indépendante et licences · Tous les droits applicables réservés."],
    de: ["VERWERTUNGSRECHTE UND MUSIKLIZENZEN", "Die von BANDA 6 LATINOS | STUDIOSB6L präsentierten Musikwerke sind Teil eines unabhängigen Musikproduktionskatalogs. STUDIOSB6L erklärt, über die für die Nutzung, den Vertrieb und die Verwertung der Aufnahmen seines Katalogs geltenden kommerziellen Genehmigungen und Lizenzen nach Maßgabe der jeweiligen Vertragsbedingungen zu verfügen. STUDIOSB6L verwaltet die Rechte sowie Anfragen zur Synchronisation, Vervielfältigung und kommerziellen Nutzung unmittelbar im Umfang der tatsächlich gehaltenen Rechte und Genehmigungen.", "STUDIOSB6L · Unabhängige Musikproduktion und Lizenzierung · Alle anwendbaren Rechte vorbehalten."],
    ja: ["利用・活用に関する権利と音楽ライセンス", "BANDA 6 LATINOS | STUDIOSB6Lが紹介する音楽作品は、独立系音楽制作カタログに収録されています。STUDIOSB6Lは、該当する契約条件に従い、カタログの録音物の使用、配信、活用に適用される商業上の許諾およびライセンスを保有していると表明します。STUDIOSB6Lは、実際に保有する権利および許諾の範囲内で、権利と同期使用、複製、商用利用に関する申請を直接管理します。", "STUDIOSB6L · 独立系音楽制作・ライセンス · 適用されるすべての権利を留保します。"],
    zh: ["开发利用权与音乐授权", "BANDA 6 LATINOS | STUDIOSB6L 展示的音乐作品属于独立音乐制作目录。STUDIOSB6L 声明，其依据相关合同条款持有适用于目录中录音作品使用、发行和开发利用的商业许可和授权。STUDIOSB6L 在实际持有的权利和授权范围内，直接管理相关权利以及同步使用、复制和商业使用申请。", "STUDIOSB6L · 独立音乐制作与授权 · 保留所有适用权利。"],
    ar: ["حقوق الاستغلال وترخيص الموسيقى", "الأعمال الموسيقية التي تقدمها BANDA 6 LATINOS | STUDIOSB6L جزء من فهرس إنتاج موسيقي مستقل. وتصرّح STUDIOSB6L بأنها تملك الأذونات والتراخيص التجارية المنطبقة على استخدام تسجيلات فهرسها وتوزيعها واستغلالها، وفقاً للشروط التعاقدية ذات الصلة. وتتولى STUDIOSB6L مباشرةً إدارة الحقوق وطلبات المزامنة والنسخ والاستخدام التجاري، في نطاق الحقوق والأذونات التي تملكها فعلياً.", "STUDIOSB6L · إنتاج موسيقي مستقل وترخيص · جميع الحقوق المنطبقة محفوظة."],
    ru: ["ПРАВА НА ИСПОЛЬЗОВАНИЕ И МУЗЫКАЛЬНЫЕ ЛИЦЕНЗИИ", "Музыкальные произведения, представленные BANDA 6 LATINOS | STUDIOSB6L, входят в независимый каталог музыкальной продукции. STUDIOSB6L заявляет, что располагает коммерческими разрешениями и лицензиями, применимыми к использованию, распространению и эксплуатации записей из своего каталога согласно соответствующим договорным условиям. STUDIOSB6L напрямую управляет правами и запросами на синхронизацию, воспроизведение и коммерческое использование в пределах фактически имеющихся прав и разрешений.", "STUDIOSB6L · Независимое музыкальное производство и лицензирование · Все применимые права защищены."],
    uk: ["ПРАВА НА ВИКОРИСТАННЯ ТА МУЗИЧНІ ЛІЦЕНЗІЇ", "Музичні твори, представлені BANDA 6 LATINOS | STUDIOSB6L, є частиною незалежного каталогу музичного виробництва. STUDIOSB6L заявляє, що має комерційні дозволи й ліцензії, які застосовуються до використання, розповсюдження й експлуатації записів з її каталогу згідно з відповідними договірними умовами. STUDIOSB6L безпосередньо керує правами й запитами на синхронізацію, відтворення та комерційне використання в межах прав і дозволів, якими вона фактично володіє.", "STUDIOSB6L · Незалежне музичне виробництво та ліцензування · Усі застосовні права застережено."],
  };
  const labels = Object.fromEntries(Object.entries(copy).map(([lang, value]) => [lang, value.split('|')]));
  const auditNotice = {
    "en": [
      "We are still verifying payment and account activation in production.",
      "Videos are provided by their respective channels. Showing them does not imply a partnership or endorsement."
    ],
    "pt": [
      "A validação do pagamento e da ativação da conta em produção ainda está em curso.",
      "Os vídeos são fornecidos pelos respetivos canais. A sua apresentação não indica parceria nem apoio."
    ],
    "es": [
      "La verificación del pago y de la activación de la cuenta en producción sigue en curso.",
      "Los vídeos proceden de sus respectivos canales. Mostrarlos no implica colaboración ni respaldo."
    ],
    "fr": [
      "La vérification du paiement et de l’activation du compte en production est toujours en cours.",
      "Les vidéos proviennent de leurs chaînes respectives. Leur présentation n’implique ni partenariat ni soutien."
    ],
    "de": [
      "Die Prüfung von Zahlung und Kontoaktivierung im Livebetrieb läuft noch.",
      "Die Videos stammen von den jeweiligen Kanälen. Ihre Anzeige bedeutet weder Partnerschaft noch Unterstützung."
    ],
    "ja": [
      "本番環境での決済とアカウント有効化の確認は進行中です。",
      "動画は各チャンネルが提供しています。掲載は提携や推奨を意味しません。"
    ],
    "zh": [
      "正在验证正式环境中的支付和账户激活流程。",
      "视频由各自的频道提供，展示不代表合作或认可。"
    ],
    "ar": [
      "لا يزال التحقق من الدفع وتفعيل الحساب في بيئة الإنتاج جارياً.",
      "تقدم القنوات المعنية مقاطع الفيديو. ولا يعني عرضها وجود شراكة أو تأييد."
    ],
    "ru": [
      "Проверка платежей и активации аккаунта в рабочей среде ещё продолжается.",
      "Видео предоставлены соответствующими каналами. Их показ не означает партнёрства или одобрения."
    ],
    "uk": [
      "Перевірка оплати й активації облікового запису в робочому середовищі ще триває.",
      "Відео надані відповідними каналами. Їх показ не означає партнерства чи підтримки."
    ]
  };
  function render() {
    const lang = document.documentElement.lang.split('-')[0];
    const [checkoutNotice, tvDisclaimer] = Object.hasOwn(auditNotice, lang) ? auditNotice[lang] : auditNotice.en;
    const checkoutNote = document.querySelector('[data-audit-checkout-note]');
    if (checkoutNote) checkoutNote.textContent = checkoutNotice;
    const videoNote = document.querySelector('[data-audit-tv-disclaimer]');
    if (videoNote) videoNote.textContent = tvDisclaimer;
    document.querySelector('[data-audit-contact-link]')?.setAttribute('href', '/contacto/?lang=' + (['pt','es'].includes(lang) ? lang : 'en'));
    const t = Object.hasOwn(labels, lang) ? labels[lang] : labels.en;
    const set = (node, i) => { if (node) node.textContent = t[i]; };
    const root = document.querySelector('#b6l-professional-directory');
    if (root) {
      set(root.querySelector('#b6l-directory-title'), 0);
      set(root.querySelector(':scope > p:first-of-type'), 1);
      root.querySelector('[role=region]')?.setAttribute('aria-label', t[2]);
      root.querySelectorAll('article').forEach((card, i) => {
        if (i > 5) return;
        set(card.querySelector('h3'), 3 + 2 * i);
        set(card.querySelector('p'), 4 + 2 * i);
        const link = card.querySelector('a');
        set(link, 15);
        link?.setAttribute('aria-label', t[15]+' · '+t[3 + 2 * i]);
      });
      set(root.querySelector(':scope > p:last-of-type'), 16);
    }
    const membership = document.querySelector('#b6l-membership-preview');
    if (membership) {
      const membershipTitle=membership.querySelector('#b6l-membership-title');
      if(!membershipTitle?.hasAttribute('data-b6l-static-membership-title')) set(membershipTitle, 17);
      set(membership.querySelector(':scope > p:first-of-type'), 18);
      const visitor = membership.querySelector('a[href^="/conta/"]');
      set(visitor, location.pathname === '/catalogue.html' ? 20 : 19);
      set(membership.querySelector('a[href^="/dance/"]'), 5);
      const cards = membership.querySelectorAll('article');
      set(cards[0]?.querySelector('p'), 21);
      set(cards[0]?.querySelector('strong'), 21);
      for (const card of [...cards].slice(1)) set(card.querySelector('p:nth-of-type(3)'), 22);
      membership.querySelectorAll('button[data-casting-plan]').forEach(button => set(button, 23));
    }
    for (const [id,i] of [['b6l-brazil-playlists',24],['b6l-christmas-playlists',25],['b6l-new-playlists',26]]) {
      set(document.querySelector('#'+id+' > h3'), i);
    }
    set(document.querySelector('[data-home-app-heading]'), 27);
    set(document.querySelector('[data-home-onestop-heading]'), 28);
    const e = Object.hasOwn(editorial, lang) ? editorial[lang] : editorial.en;
    const newsletter = document.querySelector('#newsletter-entry');
    newsletter?.setAttribute('aria-label', e[0]);
    const iframe = newsletter?.querySelector('iframe');
    iframe?.setAttribute('title', e[0]);
    for (const [selector, i] of [
      ['#newsletter-entry > div:first-of-type', 0],
      ['#newsletter-entry > h2', 1], ['#newsletter-entry > p:first-of-type', 2],
      ['#newsletter-entry > p:last-of-type', 3], ['#newsletter-entry > a', 4],
      ['[data-home-film-licensing] > div', 5], ['[data-home-film-licensing] > h2', 6],
      ['[data-home-film-licensing] > p', 7], ['[data-home-film-licensing] > a', 8],
      ['#supporters-entry > div', 9], ['#supporters-entry > h2', 10],
      ['#supporters-entry > p', 11], ['#supporters-entry > a', 12],
    ]) {
      const node = document.querySelector(selector);
      if (node) node.textContent = e[i];
    }
    document.querySelector('[data-home-film-licensing]')?.setAttribute('aria-label', e[6]);
    const v = Object.hasOwn(panels, lang) ? panels[lang] : panels.en;
    for (const [selector, i] of [
      ['label[for=b6l-opera-choice]', 0], ['[data-home-collection-intro]', 1],
      ['#sacred-music .eyebrow', 2], ['#sacred-music h2', 3],
      ['#sacred-music p', 4], ['#sacred-music .cta', 5],
      ['#b6l-advertising .eyebrow', 6], ['#b6l-advertising-title', 7],
      ['#b6l-advertising-title + p', 8], ['#b6l-advertising summary', 9],
      ['#b6l-advertising .cta', 10],
    ]) {
      const node = document.querySelector(selector);
      if (node) node.textContent = v[i];
    }
    const notice = document.getElementById('b6l-commercial-rights-notice');
    if (notice) {
      const current = Object.hasOwn(legalNotice, lang) ? lang : 'pt';
      notice.lang = current;
      const terms = legalNotice[current];
      for (const [i, selector] of ['strong', 'p', 'span'].entries()) {
        const node = notice.querySelector(selector);
        if (node) node.textContent = terms[i];
      }
    }
  }
  render();
  new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
})();
