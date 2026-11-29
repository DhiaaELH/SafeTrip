// Offline first-aid guide: short illustrated steps for emergencies that happen on trips.
// Based on standard first-aid guidance (Red Cross / European Resuscitation Council 2021).
// It does not replace a first-aid course: when in doubt, call 190 (SAMU).
// Each step: { ill: illustration name (components/illustrations/scenes.js), fr, ar, en }.

const s = (ill, fr, ar, en) => ({ ill, fr, ar, en });
const q = (question, answers, correct) => ({ question, answers, correct });

export const TOPICS = [
  {
    id: 'accident',
    icon: 'alert-triangle',
    color: 'orange',
    title: { fr: 'Accident de la route', ar: 'حادث مرور', en: 'Road accident' },
    call: '190',
    steps: [
      s('hazard', 'Feux de détresse, gilet, triangle à 30 m.', 'أضواء التحذير، السترة، المثلث على بعد 30 م.', 'Hazard lights, vest, triangle 30 m behind.'),
      s('call', 'Appelez le 190 (SAMU) ou le 198.', 'اتصل بـ 190 (الإسعاف) أو 198.', 'Call 190 (ambulance) or 198.'),
      s('no_move', 'Ne déplacez pas le blessé, sauf s’il y a un danger (feu).', 'لا تحرّك المصاب إلا في حالة خطر (حريق).', 'Don’t move the injured person unless there is danger (fire).'),
      s('helmet', 'Ne retirez jamais le casque d’un motard.', 'لا تنزع أبداً خوذة سائق الدراجة النارية.', 'Never remove a motorcyclist’s helmet.'),
      s('talk', 'Parlez-lui, couvrez-le, surveillez sa respiration.', 'تحدث إليه، غطّه، وراقب تنفسه.', 'Talk to them, cover them, watch their breathing.'),
    ],
    quiz: [
      q({ fr: 'À quelle distance placer le triangle ?', ar: 'على أي مسافة تضع المثلث؟', en: 'How far away do you place the triangle?' }, [{ fr: '5 m', ar: '5 م', en: '5 m' }, { fr: '30 m', ar: '30 م', en: '30 m' }, { fr: '200 m', ar: '200 م', en: '200 m' }], 1),
      q({ fr: 'Un motard est blessé. Son casque…', ar: 'سائق دراجة نارية مصاب. خوذته…', en: 'An injured motorcyclist’s helmet…' }, [{ fr: 'Je le retire', ar: 'أنزعها', en: 'I remove it' }, { fr: 'Je le laisse', ar: 'أتركها', en: 'I leave it on' }], 1),
      q({ fr: 'On déplace un blessé…', ar: 'نحرّك المصاب…', en: 'You move an injured person…' }, [{ fr: 'Toujours', ar: 'دائماً', en: 'Always' }, { fr: 'Seulement en cas de danger', ar: 'فقط عند وجود خطر', en: 'Only if there is danger' }], 1),
    ],
  },
  {
    id: 'rcp',
    icon: 'heart',
    color: 'red',
    title: { fr: 'Arrêt cardiaque (massage)', ar: 'توقف القلب (التدليك)', en: 'Cardiac arrest (CPR)' },
    call: '190',
    coach: true,
    steps: [
      s('check_response', 'Il ne répond pas ? Parlez fort, touchez ses épaules.', 'لا يستجيب؟ تحدث بصوت عالٍ والمس كتفيه.', 'No response? Speak loudly, tap their shoulders.'),
      s('check_breathing', 'Basculez la tête : respire-t-il ? (10 s)', 'أمِل الرأس للخلف: هل يتنفس؟ (10 ث)', 'Tilt the head back: is he breathing? (10 s)'),
      s('call', 'Ne respire pas : 190, haut-parleur activé.', 'لا يتنفس: 190 مع تشغيل مكبر الصوت.', 'Not breathing: call 190, speaker on.'),
      s('cpr_hands', 'Mains au centre de la poitrine, bras tendus.', 'اليدان في وسط الصدر، الذراعان مستقيمتان.', 'Hands in the center of the chest, arms straight.'),
      s('cpr_push', 'Appuyez fort (5 cm), 100 à 120 fois par minute.', 'اضغط بقوة (5 سم)، 100 إلى 120 مرة في الدقيقة.', 'Push hard (5 cm), 100–120 times a minute.'),
      s('aed', 'Un défibrillateur ? Allumez-le, suivez sa voix.', 'هل يوجد جهاز صدمات؟ شغّله واتبع تعليماته.', 'A defibrillator? Turn it on, follow its voice.'),
    ],
    quiz: [
      q({ fr: 'Combien de compressions par minute ?', ar: 'كم ضغطة في الدقيقة؟', en: 'How many compressions per minute?' }, [{ fr: '30 à 50', ar: '30 إلى 50', en: '30–50' }, { fr: '100 à 120', ar: '100 إلى 120', en: '100–120' }, { fr: '200', ar: '200', en: '200' }], 1),
      q({ fr: 'Profondeur des compressions (adulte) ?', ar: 'عمق الضغط (للبالغ)؟', en: 'Compression depth (adult)?' }, [{ fr: '1 cm', ar: '1 سم', en: '1 cm' }, { fr: '5 cm', ar: '5 سم', en: '5 cm' }, { fr: '10 cm', ar: '10 سم', en: '10 cm' }], 1),
      q({ fr: 'Où placer les mains ?', ar: 'أين تضع يديك؟', en: 'Where do you place your hands?' }, [{ fr: 'Centre de la poitrine', ar: 'وسط الصدر', en: 'Center of the chest' }, { fr: 'Sur le ventre', ar: 'على البطن', en: 'On the belly' }], 0),
    ],
  },
  {
    id: 'pls',
    icon: 'rotate-ccw',
    color: 'blue',
    title: { fr: 'Inconscient qui respire', ar: 'فاقد للوعي ويتنفس', en: 'Unconscious but breathing' },
    call: '190',
    steps: [
      s('check_breathing', 'Il ne répond pas mais respire.', 'لا يستجيب لكنه يتنفس.', 'No response, but breathing.'),
      s('recovery_turn', 'Tournez-le sur le côté, bras sous la tête.', 'اقلبه على جانبه، الذراع تحت الرأس.', 'Roll them onto their side, arm under the head.'),
      s('recovery', 'Jambe du dessus pliée, bouche vers le sol.', 'الساق العلوية مثنية، الفم نحو الأرض.', 'Top leg bent, mouth towards the ground.'),
      s('call', 'Appelez le 190, surveillez la respiration.', 'اتصل بـ 190 وراقب التنفس.', 'Call 190, keep checking the breathing.'),
    ],
    quiz: [
      q({ fr: 'Il respire mais ne répond pas. On le met…', ar: 'يتنفس لكنه لا يستجيب. نضعه…', en: 'Breathing but unresponsive. You put them…' }, [{ fr: 'Sur le dos', ar: 'على ظهره', en: 'On their back' }, { fr: 'Sur le côté (PLS)', ar: 'على جانبه (وضعية الأمان)', en: 'On their side (recovery position)' }], 1),
      q({ fr: 'Sa bouche doit être tournée…', ar: 'يجب أن يكون فمه متجهاً…', en: 'Their mouth should face…' }, [{ fr: 'Vers le ciel', ar: 'نحو الأعلى', en: 'Upwards' }, { fr: 'Vers le sol', ar: 'نحو الأرض', en: 'The ground' }], 1),
      q({ fr: 'Ensuite, on…', ar: 'بعد ذلك…', en: 'Then you…' }, [{ fr: 'Le laisse seul', ar: 'نتركه وحده', en: 'Leave them alone' }, { fr: 'Surveille sa respiration', ar: 'نراقب تنفسه', en: 'Keep checking breathing' }], 1),
    ],
  },
  {
    id: 'etouffement',
    icon: 'wind',
    color: 'violet',
    title: { fr: 'Étouffement', ar: 'الاختناق', en: 'Choking' },
    call: '190',
    steps: [
      s('choking', 'Il ne peut ni parler ni tousser.', 'لا يستطيع الكلام ولا السعال.', 'They can’t speak or cough.'),
      s('back_blows', 'Penché en avant : 5 claques dans le dos.', 'منحنٍ للأمام: 5 ضربات على الظهر.', 'Leaning forward: 5 firm back blows.'),
      s('abdominal', 'Encore bloqué : 5 compressions du ventre.', 'ما زال مختنقاً: 5 ضغطات على البطن.', 'Still blocked: 5 abdominal thrusts.'),
      s('repeat', 'Alternez 5 et 5. Inconscient : 190 et massage.', 'بدّل 5 و5. إذا فقد وعيه: 190 والتدليك.', 'Alternate 5 and 5. Unconscious: 190 and CPR.'),
    ],
    quiz: [
      q({ fr: 'Il tousse fort. On…', ar: 'يسعل بقوة. نحن…', en: 'They cough strongly. You…' }, [{ fr: 'L’encourage à tousser', ar: 'نشجعه على السعال', en: 'Encourage coughing' }, { fr: 'Tape dans le dos', ar: 'نضرب على ظهره', en: 'Hit their back' }], 0),
      q({ fr: 'Combien de claques dans le dos ?', ar: 'كم ضربة على الظهر؟', en: 'How many back blows?' }, [{ fr: '2', ar: '2', en: '2' }, { fr: '5', ar: '5', en: '5' }, { fr: '20', ar: '20', en: '20' }], 1),
      q({ fr: 'Il perd connaissance. On…', ar: 'فقد وعيه. نحن…', en: 'They pass out. You…' }, [{ fr: 'Appelle le 190 et masse', ar: 'نتصل بـ 190 ونبدأ التدليك', en: 'Call 190 and start CPR' }, { fr: 'Attend', ar: 'ننتظر', en: 'Wait' }], 0),
    ],
  },
  {
    id: 'hemorragie',
    icon: 'droplet',
    color: 'red',
    title: { fr: 'Saignement abondant', ar: 'نزيف حاد', en: 'Heavy bleeding' },
    call: '190',
    steps: [
      s('pressure', 'Appuyez fort sur la plaie avec un tissu.', 'اضغط بقوة على الجرح بقطعة قماش.', 'Press hard on the wound with a cloth.'),
      s('lie_down', 'Allongez la victime.', 'مدّد المصاب.', 'Lay the person down.'),
      s('call', 'Appelez le 190.', 'اتصل بـ 190.', 'Call 190.'),
      s('bandage', 'Gardez la pression : ne relâchez pas.', 'حافظ على الضغط ولا ترفعه.', 'Keep pressing: don’t let go.'),
    ],
    quiz: [
      q({ fr: 'Premier geste ?', ar: 'أول إجراء؟', en: 'First action?' }, [{ fr: 'Appuyer sur la plaie', ar: 'الضغط على الجرح', en: 'Press on the wound' }, { fr: 'Laver la plaie', ar: 'غسل الجرح', en: 'Wash the wound' }], 0),
      q({ fr: 'Le tissu est imbibé. On…', ar: 'القماش مبلل بالدم. نحن…', en: 'The cloth is soaked. You…' }, [{ fr: 'Le retire', ar: 'ننزعه', en: 'Remove it' }, { fr: 'En rajoute par-dessus', ar: 'نضيف فوقه', en: 'Add more on top' }], 1),
      q({ fr: 'La victime doit être…', ar: 'يجب أن يكون المصاب…', en: 'The person should be…' }, [{ fr: 'Debout', ar: 'واقفاً', en: 'Standing' }, { fr: 'Allongée', ar: 'ممدداً', en: 'Lying down' }], 1),
    ],
  },
  {
    id: 'brulure',
    icon: 'thermometer',
    color: 'orange',
    title: { fr: 'Brûlure', ar: 'الحروق', en: 'Burn' },
    call: '190',
    steps: [
      s('cool_water', 'Eau tempérée sur la brûlure, 20 minutes.', 'ماء فاتر على الحرق لمدة 20 دقيقة.', 'Cool running water on the burn, 20 minutes.'),
      s('no_ice', 'Pas de glace, pas de dentifrice, pas de beurre.', 'لا ثلج، لا معجون أسنان، لا زبدة.', 'No ice, no toothpaste, no butter.'),
      s('remove_rings', 'Retirez bagues et montre (sauf si collées).', 'انزع الخواتم والساعة (إلا إذا التصقت).', 'Remove rings and watch (unless stuck).'),
      s('cover_burn', 'Couvrez d’un film propre. Grave ou étendue : 190.', 'غطِّ بغشاء نظيف. حرق خطير أو واسع: 190.', 'Cover with clean film. Severe or large: 190.'),
    ],
    quiz: [
      q({ fr: 'Combien de temps sous l’eau ?', ar: 'كم من الوقت تحت الماء؟', en: 'How long under water?' }, [{ fr: '1 minute', ar: 'دقيقة واحدة', en: '1 minute' }, { fr: '20 minutes', ar: '20 دقيقة', en: '20 minutes' }], 1),
      q({ fr: 'Peut-on mettre de la glace ?', ar: 'هل نضع الثلج؟', en: 'Can you put ice on it?' }, [{ fr: 'Oui', ar: 'نعم', en: 'Yes' }, { fr: 'Non', ar: 'لا', en: 'No' }], 1),
      q({ fr: 'Du dentifrice sur une brûlure ?', ar: 'معجون الأسنان على الحرق؟', en: 'Toothpaste on a burn?' }, [{ fr: 'Jamais', ar: 'أبداً', en: 'Never' }, { fr: 'Oui, ça soulage', ar: 'نعم، يخفف', en: 'Yes, it soothes' }], 0),
    ],
  },
  {
    id: 'malaise',
    icon: 'activity',
    color: 'blue',
    title: { fr: 'Malaise, évanouissement', ar: 'الإغماء والتوعك', en: 'Fainting' },
    call: '190',
    steps: [
      s('legs_up', 'Allongez-le, jambes surélevées.', 'مدّده وارفع ساقيه.', 'Lay them down, legs raised.'),
      s('fresh_air', 'Desserrez col et ceinture, de l’air.', 'فكّ الياقة والحزام ووفّر الهواء.', 'Loosen collar and belt, fresh air.'),
      s('sugar', 'Diabétique et conscient : du sucre.', 'مريض سكري وواعٍ: أعطه سكراً.', 'Diabetic and conscious: give sugar.'),
      s('wait', 'Restez avec lui. Pas mieux en 5 min : 190.', 'ابقَ معه. لا تحسن خلال 5 دقائق: 190.', 'Stay with them. No better in 5 min: 190.'),
    ],
    quiz: [
      q({ fr: 'Il se sent mal. On le met…', ar: 'يشعر بتوعك. نضعه…', en: 'They feel faint. You put them…' }, [{ fr: 'Allongé, jambes levées', ar: 'ممدداً مع رفع الساقين', en: 'Lying, legs raised' }, { fr: 'Debout', ar: 'واقفاً', en: 'Standing up' }], 0),
      q({ fr: 'Diabétique conscient, on donne…', ar: 'مريض سكري واعٍ، نعطيه…', en: 'Conscious diabetic, you give…' }, [{ fr: 'Du sucre', ar: 'سكراً', en: 'Sugar' }, { fr: 'De l’eau salée', ar: 'ماء مالحاً', en: 'Salt water' }], 0),
      q({ fr: 'Toujours mal après 5 min ?', ar: 'ما زال متوعكاً بعد 5 دقائق؟', en: 'Still unwell after 5 min?' }, [{ fr: 'J’appelle le 190', ar: 'أتصل بـ 190', en: 'I call 190' }, { fr: 'Je pars', ar: 'أغادر', en: 'I leave' }], 0),
    ],
  },
  {
    id: 'fracture',
    icon: 'link-2',
    color: 'violet',
    title: { fr: 'Fracture, entorse', ar: 'الكسور والالتواء', en: 'Fracture, sprain' },
    call: '190',
    steps: [
      s('immobilize', 'Ne bougez pas le membre, calez-le tel quel.', 'لا تحرّك الطرف وثبّته كما هو.', 'Don’t move the limb; support it as it is.'),
      s('sling', 'Bras : soutenez-le avec une écharpe.', 'الذراع: اسندها بوشاح.', 'Arm: support it with a sling.'),
      s('cold_pack', 'Du froid dans un tissu, 20 minutes.', 'بارد ملفوف في قماش، 20 دقيقة.', 'Cold pack wrapped in cloth, 20 minutes.'),
      s('call', 'Déformé ou os visible : 190.', 'تشوه أو عظم ظاهر: 190.', 'Deformed or bone visible: 190.'),
    ],
    quiz: [
      q({ fr: 'On remet l’os en place ?', ar: 'هل نعيد العظم إلى مكانه؟', en: 'Do you put the bone back?' }, [{ fr: 'Oui', ar: 'نعم', en: 'Yes' }, { fr: 'Non, on immobilise', ar: 'لا، نثبّته', en: 'No, keep it still' }], 1),
      q({ fr: 'Le froid se met…', ar: 'نضع البارد…', en: 'The cold pack goes…' }, [{ fr: 'Directement sur la peau', ar: 'مباشرة على الجلد', en: 'Directly on skin' }, { fr: 'Dans un tissu', ar: 'في قطعة قماش', en: 'Wrapped in cloth' }], 1),
      q({ fr: 'L’os est visible. On…', ar: 'العظم ظاهر. نحن…', en: 'The bone is visible. You…' }, [{ fr: 'Appelle le 190', ar: 'نتصل بـ 190', en: 'Call 190' }, { fr: 'Attend demain', ar: 'ننتظر الغد', en: 'Wait until tomorrow' }], 0),
    ],
  },
  {
    id: 'chaleur',
    icon: 'sun',
    color: 'orange',
    title: { fr: 'Coup de chaleur', ar: 'ضربة الشمس', en: 'Heatstroke' },
    call: '190',
    steps: [
      s('shade', 'À l’ombre, au frais.', 'في الظل وفي مكان بارد.', 'Into the shade, somewhere cool.'),
      s('cool_body', 'Mouillez son corps et éventez-le.', 'بلّل جسمه وهوِّ عليه.', 'Wet their body and fan them.'),
      s('drink', 'Conscient : de l’eau, petites gorgées.', 'إذا كان واعياً: ماء بجرعات صغيرة.', 'Conscious: water in small sips.'),
      s('call', 'Confus ou inconscient : 190.', 'مرتبك أو فاقد للوعي: 190.', 'Confused or unconscious: 190.'),
    ],
    quiz: [
      q({ fr: 'Premier geste ?', ar: 'أول إجراء؟', en: 'First action?' }, [{ fr: 'Mettre à l’ombre', ar: 'وضعه في الظل', en: 'Move into shade' }, { fr: 'Faire courir', ar: 'جعله يجري', en: 'Make them run' }], 0),
      q({ fr: 'Il est inconscient. On lui donne à boire ?', ar: 'فاقد للوعي. هل نسقيه؟', en: 'Unconscious. Give a drink?' }, [{ fr: 'Oui', ar: 'نعم', en: 'Yes' }, { fr: 'Non', ar: 'لا', en: 'No' }], 1),
      q({ fr: 'Pour le refroidir…', ar: 'لتبريده…', en: 'To cool them…' }, [{ fr: 'Mouiller et éventer', ar: 'نبلله ونهوّي عليه', en: 'Wet and fan' }, { fr: 'Couvrir d’une couverture', ar: 'نغطيه ببطانية', en: 'Cover with a blanket' }], 0),
    ],
  },
  {
    id: 'scorpion',
    icon: 'alert-octagon',
    color: 'orange',
    title: { fr: 'Piqûre de scorpion', ar: 'لدغة العقرب', en: 'Scorpion sting' },
    call: '190',
    steps: [
      s('keep_still', 'Calme et immobile.', 'هادئ وبلا حركة.', 'Calm and still.'),
      s('wash', 'Lavez à l’eau et au savon.', 'اغسل بالماء والصابون.', 'Wash with soap and water.'),
      s('cold_pack', 'Du froid dans un tissu sur la piqûre.', 'بارد ملفوف في قماش على اللدغة.', 'Wrapped cold pack on the sting.'),
      s('no_cut', 'Ne pas inciser, ne pas sucer, pas de garrot.', 'لا جرح، لا مص، لا رباط ضاغط.', 'Don’t cut, don’t suck, no tourniquet.'),
      s('call', 'Appelez le 190, surtout pour un enfant.', 'اتصل بـ 190، خاصة إذا كان طفلاً.', 'Call 190, especially for a child.'),
    ],
    quiz: [
      q({ fr: 'On aspire le venin ?', ar: 'هل نمتص السم؟', en: 'Do you suck out the venom?' }, [{ fr: 'Oui', ar: 'نعم', en: 'Yes' }, { fr: 'Non', ar: 'لا', en: 'No' }], 1),
      q({ fr: 'Un garrot ?', ar: 'رباط ضاغط؟', en: 'A tourniquet?' }, [{ fr: 'Non', ar: 'لا', en: 'No' }, { fr: 'Oui, très serré', ar: 'نعم، مشدود جداً', en: 'Yes, very tight' }], 0),
      q({ fr: 'Un enfant piqué : on appelle le…', ar: 'طفل ملدوغ: نتصل بـ…', en: 'A stung child: you call…' }, [{ fr: '190', ar: '190', en: '190' }, { fr: 'Personne', ar: 'لا أحد', en: 'No one' }], 0),
    ],
  },
  {
    id: 'serpent',
    icon: 'git-commit',
    color: 'green',
    title: { fr: 'Morsure de serpent', ar: 'لدغة الثعبان', en: 'Snake bite' },
    call: '190',
    steps: [
      s('keep_still', 'Allongée, calme, membre immobile.', 'ممدد وهادئ والطرف بلا حركة.', 'Lying down, calm, limb still.'),
      s('remove_rings', 'Retirez bagues, bracelets, chaussures serrées.', 'انزع الخواتم والأساور والأحذية الضيقة.', 'Remove rings, bracelets, tight shoes.'),
      s('no_cut', 'Ne pas inciser, ne pas sucer, pas de garrot.', 'لا جرح، لا مص، لا رباط ضاغط.', 'Don’t cut, don’t suck, no tourniquet.'),
      s('call', 'Appelez le 190. Notez l’heure.', 'اتصل بـ 190. سجّل الوقت.', 'Call 190. Note the time.'),
    ],
    quiz: [
      q({ fr: 'Le membre mordu doit…', ar: 'يجب على الطرف الملدوغ…', en: 'The bitten limb should…' }, [{ fr: 'Rester immobile', ar: 'أن يبقى ثابتاً', en: 'Stay still' }, { fr: 'Bouger beaucoup', ar: 'أن يتحرك كثيراً', en: 'Move a lot' }], 0),
      q({ fr: 'On incise la morsure ?', ar: 'هل نجرح مكان اللدغة؟', en: 'Do you cut the bite?' }, [{ fr: 'Non', ar: 'لا', en: 'No' }, { fr: 'Oui', ar: 'نعم', en: 'Yes' }], 0),
      q({ fr: 'Bagues et bracelets…', ar: 'الخواتم والأساور…', en: 'Rings and bracelets…' }, [{ fr: 'On les retire', ar: 'ننزعها', en: 'Remove them' }, { fr: 'On les laisse', ar: 'نتركها', en: 'Leave them' }], 0),
    ],
  },
  {
    id: 'convulsions',
    icon: 'zap',
    color: 'violet',
    title: { fr: 'Crise d’épilepsie', ar: 'نوبة الصرع', en: 'Seizure' },
    call: '190',
    steps: [
      s('seizure_space', 'Écartez les objets, protégez sa tête.', 'أبعد الأشياء واحمِ رأسه.', 'Move objects away, protect their head.'),
      s('no_mouth', 'Rien dans la bouche, ne le retenez pas.', 'لا شيء في الفم، ولا تمسكه.', 'Nothing in the mouth, don’t hold them down.'),
      s('timer', 'Chronométrez. Plus de 5 min : 190.', 'احسب الوقت. أكثر من 5 دقائق: 190.', 'Time it. Over 5 minutes: 190.'),
      s('recovery', 'Après la crise : sur le côté, surveillez.', 'بعد النوبة: على جانبه، وراقبه.', 'Afterwards: on their side, keep watching.'),
    ],
    quiz: [
      q({ fr: 'On met quelque chose dans sa bouche ?', ar: 'هل نضع شيئاً في فمه؟', en: 'Put something in their mouth?' }, [{ fr: 'Jamais', ar: 'أبداً', en: 'Never' }, { fr: 'Oui', ar: 'نعم', en: 'Yes' }], 0),
      q({ fr: 'On appelle le 190 si la crise dure plus de…', ar: 'نتصل بـ 190 إذا دامت النوبة أكثر من…', en: 'Call 190 if it lasts more than…' }, [{ fr: '30 secondes', ar: '30 ثانية', en: '30 seconds' }, { fr: '5 minutes', ar: '5 دقائق', en: '5 minutes' }], 1),
      q({ fr: 'Après la crise, on le met…', ar: 'بعد النوبة نضعه…', en: 'After the seizure, put them…' }, [{ fr: 'Sur le côté', ar: 'على جانبه', en: 'On their side' }, { fr: 'Debout', ar: 'واقفاً', en: 'Standing' }], 0),
    ],
  },
  {
    id: 'allergie',
    icon: 'alert-circle',
    color: 'pink',
    title: { fr: 'Allergie grave', ar: 'حساسية شديدة', en: 'Severe allergy' },
    call: '190',
    steps: [
      s('allergy_signs', 'Visage gonflé, respire mal, plaques.', 'تورم الوجه، صعوبة التنفس، طفح.', 'Swollen face, trouble breathing, rash.'),
      s('epipen', 'Stylo d’adrénaline ? Dans la cuisse.', 'قلم الأدرينالين؟ في الفخذ.', 'Adrenaline pen? Into the thigh.'),
      s('call', 'Appelez le 190 immédiatement.', 'اتصل بـ 190 فوراً.', 'Call 190 immediately.'),
      s('sit_up', 'Gêne pour respirer : assis.', 'صعوبة في التنفس: جالساً.', 'Trouble breathing: sitting up.'),
    ],
    quiz: [
      q({ fr: 'Le stylo d’adrénaline se pique…', ar: 'يُحقن قلم الأدرينالين في…', en: 'The adrenaline pen goes into…' }, [{ fr: 'La cuisse', ar: 'الفخذ', en: 'The thigh' }, { fr: 'Le bras', ar: 'الذراع', en: 'The arm' }], 0),
      q({ fr: 'Il respire mal. Position ?', ar: 'يتنفس بصعوبة. الوضعية؟', en: 'Trouble breathing. Position?' }, [{ fr: 'Assis', ar: 'جالساً', en: 'Sitting' }, { fr: 'Allongé à plat', ar: 'ممدداً', en: 'Flat on the back' }], 0),
      q({ fr: 'Visage qui gonfle : on…', ar: 'وجه يتورم: نحن…', en: 'Face swelling: you…' }, [{ fr: 'Appelle le 190', ar: 'نتصل بـ 190', en: 'Call 190' }, { fr: 'Attend que ça passe', ar: 'ننتظر حتى يزول', en: 'Wait for it to pass' }], 0),
    ],
  },
];

export const topicById = (id) => TOPICS.find((t) => t.id === id);

// Words that open a topic by voice (dev build) or search.
export const KEYWORDS = {
  accident: ['accident', 'voiture', 'moto', 'collision', 'حادث', 'crash', 'car'],
  rcp: ['massage', 'cardiaque', 'coeur', 'cœur', 'respire pas', 'قلب', 'cpr', 'heart'],
  pls: ['inconscient', 'pls', 'فاقد', 'unconscious'],
  etouffement: ['étouffe', 'etouffe', 'étouffement', 'avale', 'اختناق', 'choking', 'choke'],
  hemorragie: ['sang', 'saigne', 'saignement', 'hémorragie', 'نزيف', 'bleeding', 'blood'],
  brulure: ['brûlure', 'brulure', 'brûlé', 'feu', 'حرق', 'burn'],
  malaise: ['malaise', 'évanoui', 'evanoui', 'إغماء', 'faint'],
  fracture: ['fracture', 'cassé', 'entorse', 'كسر', 'broken', 'sprain'],
  chaleur: ['chaleur', 'soleil', 'insolation', 'شمس', 'heat'],
  scorpion: ['scorpion', 'عقرب'],
  serpent: ['serpent', 'vipère', 'ثعبان', 'snake'],
  convulsions: ['épilepsie', 'epilepsie', 'convulsion', 'crise', 'صرع', 'seizure'],
  allergie: ['allergie', 'gonfle', 'حساسية', 'allergy'],
};
