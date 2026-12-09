// 基礎語料：行星、星座、宮位。其他文本的組合都以這裡為素材。
// 全部原創撰寫。

export interface PlanetInfo {
  /** 這顆星在盤中代表的功能（名詞片語，可接在「你的」之後） */
  role: string;
  keywords: string[];
  /** 在關係中的角色（用於合盤） */
  relational: string;
  /** 行運時帶來的氣氛 */
  transit: string;
  light: string;
  shadow: string;
  question: string;
  /** 涉及的生活主題，對應問答與報告分類 */
  topics: string[];
}

export const PLANETS: Record<string, PlanetInfo> = {
  sun: {
    role: "核心自我與生命方向",
    keywords: ["意志", "自我認同", "活力", "創造", "父親形象"],
    relational: "對方會在你身上看見想成為的樣子，你的光照亮了他",
    transit: "聚光燈與活力",
    light: "清楚知道自己要什麼，並願意為此發光",
    shadow: "把自我價值押在被看見、被肯定上",
    question: "如果沒有人看著，你仍然想成為怎樣的人？",
    topics: ["self", "career", "creativity"],
  },
  moon: {
    role: "情緒需求與安全感",
    keywords: ["感受", "習慣", "母親形象", "家", "本能反應"],
    relational: "觸動對方最柔軟的地方，讓彼此有「回到家」的感覺",
    transit: "情緒的潮汐",
    light: "能感受、能照顧，也懂得讓自己被照顧",
    shadow: "被舊有的情緒模式牽著走，用習慣代替真正的需要",
    question: "在什麼情況下，你會覺得真正安全？",
    topics: ["emotion", "family", "self"],
  },
  mercury: {
    role: "思考與溝通方式",
    keywords: ["語言", "學習", "邏輯", "好奇", "交流"],
    relational: "影響你們怎麼說話、怎麼理解彼此",
    transit: "訊息、對話與決策",
    light: "思路清晰，能把複雜的事說清楚",
    shadow: "想太多、說太快，或把分析當成感受",
    question: "你最常對自己說的一句話是什麼？",
    topics: ["communication", "study", "career"],
  },
  venus: {
    role: "愛與審美、價值與享受",
    keywords: ["吸引", "和諧", "金錢", "品味", "親密"],
    relational: "帶來吸引、欣賞與甜蜜，是你們喜歡彼此的地方",
    transit: "溫柔、享受與人際的好運",
    light: "懂得欣賞、懂得愛，也懂得讓生活變美",
    shadow: "為了被喜歡而委屈自己，或用物質填補空虛",
    question: "你真正珍惜的東西是什麼？它和別人以為的一樣嗎？",
    topics: ["love", "money", "creativity"],
  },
  mars: {
    role: "行動力與慾望",
    keywords: ["衝勁", "競爭", "勇氣", "性能量", "憤怒"],
    relational: "點燃熱情與火花，也可能點燃爭執",
    transit: "推力、衝突與行動",
    light: "敢要、敢做、敢為自己站出來",
    shadow: "衝動、急躁，或把怒氣壓到變成內耗",
    question: "你上一次全力以赴去爭取某件事，是什麼時候？",
    topics: ["career", "love", "health"],
  },
  jupiter: {
    role: "成長、信念與幸運",
    keywords: ["擴張", "樂觀", "智慧", "機會", "寬容"],
    relational: "讓對方感到被支持、被看好，關係因此變大變寬",
    transit: "擴張與機會",
    light: "相信生命有意義，願意給自己與別人機會",
    shadow: "過度承諾、過度樂觀，或把信念當成唯一真理",
    question: "你相信的事，正在帶你走向哪裡？",
    topics: ["growth", "money", "study", "spirit"],
  },
  saturn: {
    role: "責任、界線與時間的考驗",
    keywords: ["結構", "紀律", "恐懼", "成熟", "權威"],
    relational: "帶來承諾與穩定，也帶來壓力與現實感",
    transit: "考驗、整頓與定型",
    light: "能長期投入，把事情一磚一瓦蓋起來",
    shadow: "過度自我要求，或被「不夠好」的恐懼綁住",
    question: "哪一份責任其實早就該放下，哪一份才是真正屬於你的？",
    topics: ["career", "lesson", "family"],
  },
  uranus: {
    role: "突破、自由與獨特性",
    keywords: ["變革", "獨立", "創新", "意外", "覺醒"],
    relational: "帶來驚喜與刺激，也帶來不穩定與距離感",
    transit: "突變與解放",
    light: "勇於與眾不同，替自己和世界打開新的可能",
    shadow: "為了反抗而反抗，難以承受親密與承諾",
    question: "你在哪裡還沒有允許自己做自己？",
    topics: ["growth", "friends", "career"],
  },
  neptune: {
    role: "夢想、靈性與感受力",
    keywords: ["想像", "慈悲", "幻象", "藝術", "消融"],
    relational: "帶來浪漫與靈魂層次的連結，也可能帶來投射與幻滅",
    transit: "迷霧、靈感與鬆動",
    light: "能感受萬物、能創造美，能無條件地愛",
    shadow: "逃避現實，把幻想當成真相，或為別人犧牲到看不見自己",
    question: "你正在把哪個理想化的想像，放在一個真實的人或事上？",
    topics: ["spirit", "creativity", "love"],
  },
  pluto: {
    role: "深層力量與轉化",
    keywords: ["權力", "執著", "重生", "秘密", "控制"],
    relational: "帶來強烈、無法忽視的吸引，也可能牽動控制與權力議題",
    transit: "深層的瓦解與重生",
    light: "能直視黑暗，從失去中長出真正的力量",
    shadow: "用控制來對抗失控的恐懼",
    question: "你最怕失去的東西，正在如何掌控你？",
    topics: ["lesson", "money", "love"],
  },
  chiron: {
    role: "傷口與療癒的天賦",
    keywords: ["傷痛", "療癒", "教導", "邊緣", "接納"],
    relational: "觸碰到彼此的舊傷，也可能成為對方的療癒者",
    transit: "舊傷浮現與療癒契機",
    light: "因為受過傷，所以懂得陪伴別人走過",
    shadow: "反覆碰觸同一個傷口，或只顧著療癒別人卻忘了自己",
    question: "你最在意的那個「不夠」，是在什麼時候第一次出現的？",
    topics: ["lesson", "health", "spirit"],
  },
  node: {
    role: "此生想走向的方向",
    keywords: ["成長方向", "陌生的功課", "使命", "未來"],
    relational: "讓人覺得「命中注定」，彼此推動對方往前走",
    transit: "命運的岔路口",
    light: "願意走進不熟悉的地方，讓生命往前長",
    shadow: "因為不熟悉而退縮，一直回到舒適圈",
    question: "有什麼事讓你又害怕又嚮往？",
    topics: ["lesson", "growth"],
  },
  snode: {
    role: "與生俱來的熟悉能力",
    keywords: ["舊習慣", "天生的本事", "舒適圈", "過去"],
    relational: "帶來似曾相識的熟悉感",
    transit: "放下與釋放",
    light: "天生就會，信手拈來",
    shadow: "停在熟悉的位置，不敢改變",
    question: "哪一個你最擅長的角色，其實已經讓你厭倦？",
    topics: ["lesson"],
  },
  lilith: {
    role: "被壓抑的本能與不馴服的自我",
    keywords: ["禁忌", "原始慾望", "拒絕", "陰性力量"],
    relational: "勾起原始的吸引，也勾起被拒絕的恐懼",
    transit: "壓抑之物的反撲",
    light: "拒絕被定義，忠於自己的本性",
    shadow: "因為曾被否定，而用憤怒或疏離保護自己",
    question: "你身上哪一部分，曾被說成「不應該」？",
    topics: ["love", "lesson"],
  },
  ceres: {
    role: "滋養與被滋養的方式",
    keywords: ["照顧", "食物", "失去與回歸", "母性"],
    relational: "決定你們如何照顧彼此",
    transit: "照顧與失去的循環",
    light: "懂得給予恰到好處的照顧",
    shadow: "用照顧換取被需要",
    question: "你需要什麼樣的照顧？你願意開口嗎？",
    topics: ["family", "health"],
  },
  pallas: {
    role: "策略與創造性的智慧",
    keywords: ["洞察", "模式辨識", "策略", "藝術"],
    relational: "讓你們成為一起解決問題的夥伴",
    transit: "看清局勢的時刻",
    light: "一眼看出全局的模式",
    shadow: "用頭腦隔開感受",
    question: "你最常在什麼問題上看見別人沒看見的答案？",
    topics: ["career", "study"],
  },
  juno: {
    role: "承諾與伴侶關係的需要",
    keywords: ["婚姻", "忠誠", "平等", "契約"],
    relational: "揭示你們對承諾的期待是否一致",
    transit: "承諾的考題",
    light: "懂得經營長久的關係",
    shadow: "在關係裡失去平衡，或被嫉妒綁住",
    question: "對你來說，一段公平的關係長什麼樣子？",
    topics: ["love"],
  },
  vesta: {
    role: "專注與奉獻",
    keywords: ["專注", "神聖", "獨處", "使命感"],
    relational: "看出你們能否守護彼此重視的東西",
    transit: "回到核心",
    light: "能全心投入一件有意義的事",
    shadow: "投入到忘了自己與他人",
    question: "什麼事值得你一再地回到它身邊？",
    topics: ["career", "spirit"],
  },
  asc: {
    role: "面對世界的方式與第一印象",
    keywords: ["外在形象", "身體", "人生起點", "本能反應"],
    relational: "你們初見時的感覺",
    transit: "個人狀態與形象的變化",
    light: "自然地展現自己，讓人一眼認得你",
    shadow: "把面具當成全部的自己",
    question: "別人對你的第一印象，和你對自己的認識有什麼不同？",
    topics: ["self", "health"],
  },
  mc: {
    role: "志向、名聲與社會角色",
    keywords: ["事業", "成就", "公眾形象", "人生目標"],
    relational: "你們在彼此的志向中扮演什麼角色",
    transit: "事業與方向的轉折",
    light: "知道自己要往哪裡去，並讓世界看見",
    shadow: "被外在成就定義自己",
    question: "如果不在乎別人怎麼看，你想在世界上留下什麼？",
    topics: ["career"],
  },
  dsc: {
    role: "吸引你的人與伴侶模式",
    keywords: ["伴侶", "合作", "投射", "對手"],
    relational: "你在對方身上看見的自己",
    transit: "關係的變化",
    light: "透過關係認識自己",
    shadow: "把自己不承認的部分投射給伴侶",
    question: "你一再被哪一種人吸引？",
    topics: ["love"],
  },
  ic: {
    role: "根源、家庭與內在基石",
    keywords: ["原生家庭", "家", "內心深處", "晚年"],
    relational: "彼此對「家」的想像",
    transit: "家庭與內在根基的變動",
    light: "有一個能讓自己歸來的地方",
    shadow: "被家庭的舊劇本困住",
    question: "你心中的「家」是什麼樣子？",
    topics: ["family"],
  },
  fortune: {
    role: "自然流動的福氣與身心安適",
    keywords: ["福氣", "順流", "健康", "物質"],
    relational: "你們在一起時最自在的地方",
    transit: "好運的觸發點",
    light: "知道怎樣的生活讓自己順",
    shadow: "只追求順，不願面對該面對的事",
    question: "什麼時候你覺得一切都剛剛好？",
    topics: ["money", "health"],
  },
  vertex: {
    role: "命運般的相遇與轉折",
    keywords: ["際遇", "緣分", "轉折"],
    relational: "帶來命中注定的感覺",
    transit: "意外的相遇",
    light: "對生命的安排保持開放",
    shadow: "把一切都歸給命運",
    question: "哪一次相遇改變了你的方向？",
    topics: ["love"],
  },
};

export interface SignInfo {
  /** 表現方式（副詞片語，用於「以…的方式」） */
  style: string;
  keywords: string[];
  need: string;
  light: string;
  shadow: string;
  /** 一句話形容 */
  motto: string;
}

export const SIGNS: SignInfo[] = [
  { style: "直接、果斷、搶先一步", keywords: ["開創", "勇敢", "衝動", "熱血"], need: "行動與挑戰", light: "第一個站出來的勇氣", shadow: "沒有耐心，容易半途而廢", motto: "先做再說" },
  { style: "穩定、務實、按自己的步調", keywords: ["踏實", "感官", "固執", "可靠"], need: "安全與實在的享受", light: "讓事情慢慢成真的定力", shadow: "抗拒改變，抓著不放", motto: "慢慢來，比較快" },
  { style: "靈活、好奇、多管道並行", keywords: ["機智", "多變", "交流", "輕快"], need: "新鮮資訊與交談", light: "把點子串起來的速度", shadow: "分心、淺嘗即止", motto: "我想知道更多" },
  { style: "細膩、保護、帶著感情", keywords: ["照顧", "敏感", "懷舊", "防衛"], need: "歸屬與被照顧", light: "讓人安心的溫度", shadow: "情緒化、退回殼裡", motto: "家人最重要" },
  { style: "大方、熱烈、帶著自信", keywords: ["表現", "尊嚴", "慷慨", "戲劇性"], need: "被看見與被欣賞", light: "點亮全場的溫暖", shadow: "太在意面子與掌聲", motto: "活出光芒" },
  { style: "仔細、講究、追求改善", keywords: ["分析", "服務", "完美", "實用"], need: "秩序與有用", light: "把事情做到好的用心", shadow: "挑剔、焦慮、對自己太嚴", motto: "還可以更好" },
  { style: "優雅、協調、顧及雙方", keywords: ["平衡", "審美", "公平", "社交"], need: "和諧與夥伴", light: "看見每一方立場的能力", shadow: "猶豫不決，害怕衝突", motto: "我們一起" },
  { style: "深入、專注、全有或全無", keywords: ["強烈", "洞察", "神秘", "執著"], need: "深度與真實", light: "穿透表象的直覺", shadow: "猜疑、控制、難以放手", motto: "要就要全部" },
  { style: "開闊、樂觀、追尋意義", keywords: ["自由", "探索", "哲學", "直率"], need: "遠方與意義", light: "讓人相信更大可能的熱情", shadow: "說得多做得少，不受約束", motto: "世界很大" },
  { style: "沉穩、有計畫、目標導向", keywords: ["責任", "野心", "自律", "務實"], need: "成就與尊重", light: "長期耕耘的毅力", shadow: "壓抑感受，只看結果", motto: "一步一步往上爬" },
  { style: "獨立、前衛、從群體角度出發", keywords: ["創新", "理想", "疏離", "友誼"], need: "自由與志同道合", light: "跳出框架的遠見", shadow: "情感上保持距離，固執己見", motto: "做不一樣的事" },
  { style: "柔軟、感性、隨流而行", keywords: ["同理", "想像", "包容", "逃避"], need: "連結與意義", light: "與萬物同感的慈悲", shadow: "界線模糊，容易逃避現實", motto: "一切都相連" },
];

export interface HouseInfo {
  domain: string;
  keywords: string[];
  /** 該宮被強調時的一句話 */
  emphasis: string;
  topics: string[];
  question: string;
}

export const HOUSES: HouseInfo[] = [
  { domain: "自我形象與個人起點", keywords: ["外表", "個性", "身體", "開端"], emphasis: "你的人生很大一部分在回答「我是誰」", topics: ["self", "health"], question: "你想讓世界怎麼認識你？" },
  { domain: "金錢、資源與自我價值", keywords: ["收入", "財物", "才能", "安全感"], emphasis: "你透過「擁有」與「創造價值」來建立安全感", topics: ["money"], question: "你覺得自己值多少？" },
  { domain: "溝通、學習與日常往來", keywords: ["兄弟姊妹", "鄰里", "短途", "寫作"], emphasis: "語言、資訊與身邊的人，是你生活的重心", topics: ["communication", "study"], question: "你最想跟誰好好說一次話？" },
  { domain: "家庭、根源與內在安全", keywords: ["原生家庭", "住所", "父母", "內心"], emphasis: "家與根源，是你一生反覆回望的地方", topics: ["family", "emotion"], question: "你從家裡帶走了什麼，又想留下什麼？" },
  { domain: "創造、戀愛與玩樂", keywords: ["子女", "興趣", "表演", "冒險"], emphasis: "你需要透過創造與熱愛，感受活著的喜悅", topics: ["love", "creativity"], question: "什麼事讓你玩到忘記時間？" },
  { domain: "工作、日常習慣與健康", keywords: ["職務", "同事", "作息", "服務"], emphasis: "你在日常的節奏與工作細節裡找到意義", topics: ["career", "health"], question: "你的日常，有在照顧你嗎？" },
  { domain: "伴侶、合作與一對一關係", keywords: ["婚姻", "夥伴", "契約", "對手"], emphasis: "你在關係中認識自己，伴侶是你重要的鏡子", topics: ["love"], question: "你在關係裡最常扮演什麼角色？" },
  { domain: "親密、共享資源與生死轉化", keywords: ["性", "債務", "遺產", "危機", "心理深處"], emphasis: "你的人生會經歷深刻的轉化，也擁有看透事物的能力", topics: ["love", "money", "lesson"], question: "你願意讓誰真正靠近你？" },
  { domain: "信念、高等學習與遠方", keywords: ["哲學", "出國", "宗教", "出版"], emphasis: "你一生都在追尋意義，旅行與學習會改變你", topics: ["study", "growth", "spirit"], question: "你現在相信的事，是誰教你的？" },
  { domain: "事業、名聲與社會地位", keywords: ["職涯", "成就", "上司", "公眾形象"], emphasis: "你的志向與社會角色，是人生的主軸之一", topics: ["career"], question: "你希望在世界上留下什麼名字？" },
  { domain: "朋友、社群與未來願景", keywords: ["團體", "人脈", "理想", "希望"], emphasis: "志同道合的人與共同的願景，是你的力量來源", topics: ["friends", "growth"], question: "你想和誰一起改變什麼？" },
  { domain: "潛意識、隱退與靈性", keywords: ["孤獨", "幕後", "療癒", "業力", "夢"], emphasis: "你有豐富的內在世界，需要獨處與沉澱", topics: ["spirit", "emotion"], question: "你一個人的時候，心裡在想什麼？" },
];

export const TOPIC_NAMES: Record<string, string> = {
  self: "性格與自我",
  emotion: "情緒與內在",
  love: "愛情與關係",
  career: "事業與志向",
  money: "金錢與價值",
  family: "家庭與根源",
  communication: "溝通與思考",
  study: "學習與信念",
  creativity: "創造與玩樂",
  health: "身體與作息",
  friends: "朋友與社群",
  growth: "成長與機會",
  lesson: "人生課題",
  spirit: "靈性與內在世界",
};
