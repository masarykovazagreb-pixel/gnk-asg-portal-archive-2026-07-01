export const topics={
 sport:/sport|football|soccer|tennis|league|basket|athlet|liga|nogomet|fussball|fußball|calcio|fútbol|deport|košark|tenis|fudbal|футбол|спорт|كرة القدم|体育|サッカー|スポーツ|क्रिकेट|खेल|futebol|sepak bola/i,
 politika:/polit|election|vote|government|minister|parliament|govern|president|izbor|vlad[aeu]|ministar|sabor|predsjed|wahl|regierung|président|elecci|выбор|правител|انتخاب|حكومة|政府|政治|選挙|चुनाव|सरकार|presiden/i,
 glazba:/music|musique|musik|música|concert|song|singer|album|jazz|festival|rock band|glazb|pjesm|koncert|muzik|pevač|pjevač|canción|музык|песн|音楽|音乐|موسيقى|أغنية|संगीत|गायक|lagu/i,
 ljubimci:/\b(pets?|puppy|puppies|dogs?|cats?|kitten|kittens|pasa|psi|pas|perros?|gatos?|chats?|chiens?|katzen?|hunde?|cani|gatti|gatos|cães|kucing|anjing)\b|mačk|ljubim|veterin|mascot|собак|кошк|котен|كلاب|قطط|宠物|ペット|猫|犬|पालतू/i,
 biznis:/business|financ|economic|economy|économ|ekonom|market|inflation|trade|stock|bank|gospodar|burz|cijen|tvrtk|poslov|wirtschaft|économie|эконом|اقتصاد|经济|経済|बाजार/i,
 tehnologija:/tech|digital|cyber|smartphone|software|artificial intelligence|\bAI\b|robot|tehnolog|umjetn.{1,4}intelig|крипто|технолог|تكنولوجيا|科技|技術|तकनीक/i,
 zdravlje:/health|medical|hospital|doctor|cancer|vaccine|zdrav|bolnic|liječ|medicin|santé|salud|gesund|здоров|صحة|健康|स्वास्थ्य/i,
 kultura:/culture|cinema|film|museum|artist|theatr|books?|knji[gž]|kazali|izložb|kultur|muzej|культур|кино|ثقافة|文化|सिनेमा/i,
 znanost:/scien|space|nasa|research|znanos|istraživ|svemir|wissenschaft|исслед|наук|علوم|科学|विज्ञान/i,
 okolis:/climat|weather|environment|wildlife|flood|earthquake|klim|okoliš|poplav|potres|prirod|vrijeme|погод|климат|مناخ|気候|气候|मौसम/i,
 putovanja:/travel|touris|flight|airport|urlaub|viagg|viaje|voyage|putovan|turiz|turist|zračn|туриз|سياحة|旅游|旅行|यात्रा/i,
 obrazovanje:/education|school|universit|student|schul|obrazov|škol|sveučili|escuela|école|школ|تعليم|教育|शिक्षा/i
}
export function tags(item){return Object.keys(topics).filter(k=>item.category===k||topics[k].test(item.title+' '+item.category))}
