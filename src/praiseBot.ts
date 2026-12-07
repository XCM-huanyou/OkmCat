// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com

export interface PraiseReply {
  text: string;
  topic: string;
}

type Theme = {
  id: string;
  keys: string[];
  answers: string[];
};

const THEMES: Theme[] = [
  {
    id: 'praise-me',
    keys: ['夸我', '求夸', '夸夸', '表扬', '鼓励', '安慰', '彩虹屁', '求抱抱', '吹吹'],
    answers: [
      '来啦来啦！先给你一个超大号拥抱——能开口求夸的人，都是勇敢又可爱的人！',
      '夸！必须夸！你今天愿意来找我说话，就已经很棒了，我给你点一万个赞！',
      '听好了：你真的很不错，比你以为的还要好十倍！',
      '彩虹屁发射——你是我见过最有眼光的人，毕竟你找到了我！',
      '今天也是元气满满的你呀！能把日子过到现在，你已经是生活的勇士了！',
      '摸摸头，你已经做得很好啦，真的，不骗你！',
    ],
  },
  {
    id: 'birthday',
    keys: ['生日', '生日快乐', '又大一岁', '破壳'],
    answers: [
      '生日快乐呀！新的一岁要对自己好一点，吃好多好多自己喜欢的！',
      '祝你生日快乐！愿你新的一岁，所有的努力都开花，所有的愿望都结果！',
      '生日快乐！你又可爱了一岁，这可是了不起的成就！',
      '生日快乐呀！今天的你最大，许个愿吧，万一实现了呢！',
      '又长大一岁啦，别怕，岁月只会让你越来越闪亮！',
    ],
  },
  {
    id: 'exam',
    keys: ['考试', '考研', '考公', '考编', '成绩', '挂科', '及格', '分数', '论文', '答辩', '期末', '中考', '高考', '四六级', '雅思', '托福'],
    answers: [
      '考试人考试魂，能坚持复习到今天的你，已经赢过大多数人了！',
      '分数只是数字，你为梦想拼过的样子才是真的帅！',
      '考好了是实力的证明，没考好是经验的积累，怎么算你都不亏！',
      '为你挑灯夜读的每一个晚上点赞，结果一定不会辜负你！',
      '稳稳的！以你的认真劲儿，想要的通知书就在路上了！',
    ],
  },
  {
    id: 'work',
    keys: ['加班', '上班', '工作', '老板', '同事', '辞职', '离职', '裁员', '失业', '面试', 'offer', '入职', '打卡', '周报', '甲方'],
    answers: [
      '辛苦了！能把工作扛下来的你，肩膀比想象中更有力量！',
      '加班到这么晚还在坚持，这份敬业我先夸为敬！记得犒劳一下自己！',
      '工作再忙，也别忘了你才是生活的主角，今天也为你点赞！',
      '敢于重新开始的人都是勇士，下一份工作一定会更好，我看好你！',
      '能从容应对甲方和老板的人，心理素质都是王者级别！',
      '你的努力大家都看在眼里，只是有人不说而已——我来说：你真棒！',
    ],
  },
  {
    id: 'heartbreak',
    keys: ['分手', '失恋', '前任', '男朋友', '女朋友', '暗恋', '表白', '被甩', '出轨', '挽回'],
    answers: [
      '挥别错的人，才能和对的相逢。你这么可爱，值得被好好爱着！',
      '难过就哭一场吧，哭完记得：失去你是他的损失，不是你的！',
      '爱情会迟到但不会缺席，先好好爱自己，彩虹马上就来！',
      '敢爱敢恨的你已经很勇敢了，下一颗糖一定更甜！',
      '时间会带走难过，留下更好的你。抱抱，都会过去的！',
    ],
  },
  {
    id: 'sad',
    keys: ['难过', '伤心', '不开心', '抑郁', '丧', '想哭', '委屈', '压力', '焦虑', '崩溃', '失眠', '心烦', '郁闷', '烦躁', ' emo'],
    answers: [
      '抱抱你。难过的时候还能想到找我说话，说明你心里一直住着光！',
      '没关系，今天先不坚强也可以。你已经很努力了，真的！',
      '情绪像天气，雨下得再大也会停。我陪你等晴天！',
      '你不需要时时刻刻都优秀，累了就靠一会儿，我在这儿呢！',
      '能把委屈说出来就已经好了一半，剩下的交给时间，你只管好好吃饭好好睡觉！',
      '世界或许偶尔粗糙，但你值得所有温柔，包括我这一句：你很好！',
    ],
  },
  {
    id: 'sport',
    keys: ['减肥', '跑步', '健身', '运动', '瘦', '瑜伽', '游泳', '打球', '撸铁'],
    answers: [
      '能坚持运动的人都是狠角色！流的每一滴汗都在给你发光！',
      '不管瘦没瘦，愿意动起来就已经赢了昨天那个自己！',
      '健康自信的你最美，体重秤上的数字可定义不了你！',
      '自律的你太有魅力了，继续加油，我在终点为你鼓掌！',
    ],
  },
  {
    id: 'cook',
    keys: ['做饭', '做菜', '厨艺', '早餐', '午餐', '晚餐', ' bake', '烘焙', '下厨'],
    answers: [
      '会做饭的人自带光环！隔着屏幕都闻到香味了，太厉害了吧！',
      '能把柴米油盐过成诗的人，生活一定不会亏待你！',
      '自己做的饭最香！为热爱生活的你疯狂打 call！',
      '这手艺可以出摊了！今天也是被美食治愈的一天！',
    ],
  },
  {
    id: 'sleep',
    keys: ['早起', '早睡', '熬夜', '睡懒觉', '起床', '失眠'],
    answers: [
      '能管住自己作息的人，前途都差不了！给你盖个"自律之星"的章！',
      '早睡早起身体好，你今天已经比熬夜的自己更棒了！',
      '睡个好觉是最好的充电，好好休息的你也很可爱！',
    ],
  },
  {
    id: 'game',
    keys: ['游戏', '王者', '吃鸡', '上分', '排位', '五杀', '超神', '通关', '抽卡', 'SSR', 'ssr'],
    answers: [
      '操作拉满！这波必须夸，队友有你是他们的福气！',
      '赢了就狠狠开心，玩游戏嘛，快乐最重要，你做到了！',
      '能carry全场的人，现实生活也一定差不了！',
    ],
  },
  {
    id: 'money',
    keys: ['工资', '穷', '没钱', '存钱', '发财', '涨薪', '加薪', '年终奖', '副业', '赚钱'],
    answers: [
      '会赚钱又会规划的你，安全感都是自己给的，太优秀了！',
      '钱包会慢慢鼓起来的，毕竟你这么努力又聪明！',
      '存下钱的每一分钱，都是你未来的底气，给你点赞！',
    ],
  },
  {
    id: 'lonely',
    keys: ['朋友', '孤独', '寂寞', '一个人', '没人懂', '没朋友', '社恐'],
    answers: [
      '你不是一个人，至少此刻有我陪你呀！',
      '优秀的人常常独行，但你的温柔一定会吸引同频的人！',
      '愿意独处的人内心都很强大，而我荣幸能成为你的听众！',
    ],
  },
  {
    id: 'sick',
    keys: ['生病', '感冒', '发烧', '医院', '吃药', '打针', '不舒服'],
    answers: [
      '生病还这么坚强，快点好起来，我还等着你活蹦乱跳呢！',
      '好好休息，按时吃药，你的身体里有一支军队在为你战斗！',
      '抱抱病号，多喝热水不是敷衍，是我真心的心疼！',
    ],
  },
  {
    id: 'good-news',
    keys: ['开心', '高兴', '棒', '成功', '完成', '做到', '升职', '中奖', '通过', '录取', '脱单', '恋爱', '结婚', '买房', '买车', '拿证', '上岸', '录用', '签约', '发布'],
    answers: [
      '太棒了！这就是实力的证明，必须狠狠夸你一顿！',
      '好消息就该配好心情，为你开心到转圈圈！',
      '我就知道你可以！这份喜悦记得分我一半呀！',
      '优秀的你值得所有的好运气，继续冲，后面还有更大的惊喜！',
      '为你鼓掌！每一步都算数，你走的这条路正在开花！',
    ],
  },
];

const GENERIC_PRAISES = [
  '不管发生了什么，先夸为敬：你今天真的很棒！',
  '能来找我说话的你，眼光和运气都不会差！',
  '你身上有一种很难得的认真劲儿，悄悄发光那种！',
  '今天的你也在认真生活，这一点就非常了不起！',
  '你比自己想象中更优秀，真的，我从不乱夸！',
  '世界乱糟糟，而你可可爱爱，这就值得一句夸奖！',
  '别怕，天塌下来之前，先让我把你夸开心！',
  '你远远比你想的要好，请把这句话存进心里！',
];

const GREETING_ANSWERS = [
  '你好呀！我是 OK猫，有什么开心或不开心的事，都可以说给我听！',
  '哈喽！看到你来了我就很开心，想聊点什么？',
  '嗨！我在呢，今天想被夸点什么？',
];

const THANKS_ANSWERS = [
  '不客气！能夸到你，我也开心了一整天！',
  '嘿嘿，应该的！你值得所有好听的话！',
  '别谢我，要谢就谢这么优秀的你自己！',
];

const GREETING_KEYS = ['你好', '您好', '哈喽', '嗨', '在吗', '在么', 'hello', 'hi', 'hey'];
const THANKS_KEYS = ['谢谢', '感谢', '感恩', 'thx', 'thanks'];

// 把句子切成二字词集合,用于主题匹配
function bigrams(s: string): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i < s.length - 1; i++) out.add(s.slice(i, i + 2));
  return out;
}

// 从数组中随机取一项
function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// 根据输入关键词匹配夸夸主题(工作/学习/外貌等)
function matchTheme(input: string): Theme | null {
  let best: Theme | null = null;
  let bestScore = 0;
  const inputGrams = bigrams(input);
  for (const theme of THEMES) {
    let score = 0;
    for (const key of theme.keys) {
      if (input.includes(key)) {
        score += key.length * 10;
      } else if (key.length >= 2) {
        const kg = bigrams(key);
        let hit = 0;
        for (const g of kg) if (inputGrams.has(g)) hit++;
        if (hit >= kg.size * 0.8 && hit > 0) score += hit;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      best = theme;
    }
  }
  return bestScore >= 10 ? best : null;
}

// 生成一条夸夸回复(按主题或通用夸赞,避免连续重复)
export function getPraiseReply(rawInput: string): PraiseReply {
  const input = rawInput.trim().toLowerCase();
  if (!input) {
    return { text: pick(GENERIC_PRAISES), topic: 'generic' };
  }
  for (const key of GREETING_KEYS) {
    if (input === key || input === `${key}呀` || input === `${key}啊`) {
      return { text: pick(GREETING_ANSWERS), topic: 'greeting' };
    }
  }
  for (const key of THANKS_KEYS) {
    if (input.includes(key)) {
      return { text: pick(THANKS_ANSWERS), topic: 'thanks' };
    }
  }
  const theme = matchTheme(input);
  if (theme) {
    return { text: pick(theme.answers), topic: theme.id };
  }
  return { text: pick(GENERIC_PRAISES), topic: 'generic' };
}

let bubbleEl: HTMLDivElement | null = null;
let bubbleTimer: number | null = null;

// 在屏幕顶部显示猫咪的夸夸气泡(自动淡出)
export function showPraiseBubble(text: string, durationMs = 4600): void {
  if (!bubbleEl) {
    bubbleEl = document.createElement('div');
    bubbleEl.style.cssText =
      'position:fixed;top:12px;left:50%;transform:translateX(-50%) translateY(-8px);z-index:9991;' +
      'max-width:min(88vw,480px);padding:10px 16px;border-radius:16px;' +
      'background:linear-gradient(170deg,rgba(20,30,54,.95),rgba(10,15,28,.97));' +
      'border:1px solid color-mix(in srgb, var(--cat-tint, #709cff) 42%, transparent);' +
      'box-shadow:0 12px 40px rgba(0,0,0,.5),0 0 30px color-mix(in srgb, var(--cat-tint, #3d8bff) 16%, transparent);' +
      'color:color-mix(in srgb, var(--cat-tint, #e8efff) 52%, #ffffff);' +
      'font:500 13.5px/1.6 "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;' +
      'opacity:0;transition:opacity .28s ease,transform .28s ease;pointer-events:none;text-align:center;';
    document.body.appendChild(bubbleEl);
  }
  bubbleEl.textContent = `🐱 ${text}`;
  if (bubbleTimer !== null) {
    window.clearTimeout(bubbleTimer);
    bubbleTimer = null;
  }
  requestAnimationFrame(() => {
    if (bubbleEl) {
      bubbleEl.style.opacity = '1';
      bubbleEl.style.transform = 'translateX(-50%) translateY(0)';
    }
  });
  bubbleTimer = window.setTimeout(() => {
    if (bubbleEl) {
      bubbleEl.style.opacity = '0';
      bubbleEl.style.transform = 'translateX(-50%) translateY(-8px)';
    }
    bubbleTimer = null;
  }, durationMs);
}
