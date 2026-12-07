// 创作者: SUYUHUAN
// 创作灵感: 一次孤独时光的理解
// 联系方式: 18928465260@163.com

export type SnackKind2 = 'food' | 'candy';

export type RewardEvent =
  | { kind: 'earnCandy' }
  | { kind: 'earnFood' }
  | { kind: 'tired'; ate: boolean }
  | { kind: 'hungry'; ate: boolean };

export type RewardStats = {
  today: number;
  candy: number;
  food: number;
};

type PersistState = {
  day: string;
  today: number;
  candy: number;
  food: number;
  accCandy: number;
  accFood: number;
  accTired: number;
  accHungry: number;
  totalTyped: number;
  songsPlayed: number;
  candyEarned: number;
  foodEarned: number;
  fedFood: number;
  fedCandy: number;
  praises: number;
};

const STORE_KEY = 'okm-typing-rewards';
const CANDY_EARN_AT = 50;
const FOOD_EARN_AT = 100;
const TIRED_AT = 100;
const HUNGRY_AT = 200;
const STOCK_CAP = 99;

// 返回本地日期字符串 YYYY-MM-DD(用于按天归零)
function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// 创建一份全新的统计数据初始值
function freshState(): PersistState {
  return {
    day: todayStr(),
    today: 0,
    candy: 0,
    food: 0,
    accCandy: 0,
    accFood: 0,
    accTired: 0,
    accHungry: 0,
    totalTyped: 0,
    songsPlayed: 0,
    candyEarned: 0,
    foodEarned: 0,
    fedFood: 0,
    fedCandy: 0,
    praises: 0,
  };
}

export class TypingRewards {
  public onChanged: ((stats: RewardStats) => void) | null = null;

  private state: PersistState = freshState();
  private saveTimer: number | null = null;
  private storeKey = STORE_KEY;

  // 构造时从 localStorage 恢复统计数据
  constructor() {
    this.load();
  }

  // 切换统计数据的账号存储桶(换账号时保存旧的并加载新的)
  public setUser(user: string | null): void {
    const key = user ? `${STORE_KEY}:${user}` : STORE_KEY;
    if (key === this.storeKey) return;
    this.saveNow();
    this.storeKey = key;
    this.state = freshState();
    this.load();
    this.emitChanged();
  }

  // 用云端快照覆盖本地统计(登录后恢复该账号数据)
  public hydrateFromCloud(d: Record<string, string>): void {
    const num = (k: string): number | null => {
      const v = parseInt(d[k] ?? '', 10);
      return Number.isFinite(v) && v >= 0 ? v : null;
    };
    const st = this.state;
    const set = (k: string, apply: (v: number) => void): void => {
      const v = num(k);
      if (v !== null) apply(v);
    };
    st.day = todayStr();
    set('typed_today', (v) => { st.today = v; });
    set('typed_total', (v) => { st.totalTyped = v; });
    set('candy', (v) => { st.candy = Math.min(STOCK_CAP, v); });
    set('food', (v) => { st.food = Math.min(STOCK_CAP, v); });
    set('candy_earned', (v) => { st.candyEarned = v; });
    set('food_earned', (v) => { st.foodEarned = v; });
    set('fed_food', (v) => { st.fedFood = v; });
    set('fed_candy', (v) => { st.fedCandy = v; });
    set('songs', (v) => { st.songsPlayed = v; });
    set('praises', (v) => { st.praises = v; });
    st.accCandy = 0;
    st.accFood = 0;
    st.accTired = 0;
    st.accHungry = 0;
    this.scheduleSave();
    this.emitChanged();
  }

  // 立即把当前统计写入当前账号的存储桶
  private saveNow(): void {
    try {
      localStorage.setItem(this.storeKey, JSON.stringify(this.state));
    } catch {
    }
  }

  // 获取今日打字与零食库存(供面板显示)
  public getStats(): RewardStats {
    this.rolloverIfNeeded();
    return { today: this.state.today, candy: this.state.candy, food: this.state.food };
  }

  // 每输入一个字符调用:累计并按规则产出奖励事件
  public onChar(): RewardEvent[] {
    this.rolloverIfNeeded();
    const s = this.state;
    s.today += 1;
    s.totalTyped += 1;
    s.accCandy += 1;
    s.accFood += 1;
    s.accTired += 1;
    s.accHungry += 1;

    const events: RewardEvent[] = [];
    if (s.accCandy >= CANDY_EARN_AT) {
      s.accCandy -= CANDY_EARN_AT;
      s.candy = Math.min(STOCK_CAP, s.candy + 1);
      s.candyEarned += 1;
      events.push({ kind: 'earnCandy' });
    }
    if (s.accFood >= FOOD_EARN_AT) {
      s.accFood -= FOOD_EARN_AT;
      s.food = Math.min(STOCK_CAP, s.food + 1);
      s.foodEarned += 1;
      events.push({ kind: 'earnFood' });
    }
    if (s.accTired >= TIRED_AT) {
      s.accTired -= TIRED_AT;
      const ate = s.candy > 0;
      if (ate) s.candy -= 1;
      events.push({ kind: 'tired', ate });
    }
    if (s.accHungry >= HUNGRY_AT) {
      s.accHungry -= HUNGRY_AT;
      const ate = s.food > 0;
      if (ate) s.food -= 1;
      events.push({ kind: 'hungry', ate });
    }

    this.scheduleSave();
    if (events.length > 0) this.emitChanged();
    return events;
  }

  // 消耗一份零食(喂食时调用,库存不足返回 false)
  public consume(kind: SnackKind2): boolean {
    this.rolloverIfNeeded();
    if (kind === 'candy') {
      if (this.state.candy <= 0) return false;
      this.state.candy -= 1;
    } else {
      if (this.state.food <= 0) return false;
      this.state.food -= 1;
    }
    this.scheduleSave();
    this.emitChanged();
    return true;
  }

  // 记录一次喂食行为(猫粮/棒棒糖计数)
  public noteFeed(kind: SnackKind2): void {
    if (kind === 'candy') this.state.fedCandy += 1;
    else this.state.fedFood += 1;
    this.scheduleSave();
  }

  // 记录一次演奏(回放)完成
  public noteSongPlayed(): void {
    this.state.songsPlayed += 1;
    this.scheduleSave();
  }

  // 记录一次求夸
  public notePraise(): void {
    this.state.praises += 1;
    this.scheduleSave();
  }

  // 导出云端同步所需的全部统计字段
  public getSyncSnapshot(): {
    typedToday: number;
    typedTotal: number;
    candy: number;
    food: number;
    candyEarned: number;
    foodEarned: number;
    fedFood: number;
    fedCandy: number;
    songs: number;
    praises: number;
  } {
    this.rolloverIfNeeded();
    const s = this.state;
    return {
      typedToday: s.today,
      typedTotal: s.totalTyped,
      candy: s.candy,
      food: s.food,
      candyEarned: s.candyEarned,
      foodEarned: s.foodEarned,
      fedFood: s.fedFood,
      fedCandy: s.fedCandy,
      songs: s.songsPlayed,
      praises: s.praises,
    };
  }

  // 获取累计统计(打字/演奏/获得/喂食)
  public getLifetimeStats(): {
    typed: number;
    songs: number;
    candy: number;
    food: number;
    fed: number;
    fedCandy: number;
  } {
    const s = this.state;
    return {
      typed: s.totalTyped,
      songs: s.songsPlayed,
      candy: s.candyEarned,
      food: s.foodEarned,
      fed: s.fedFood,
      fedCandy: s.fedCandy,
    };
  }

  // 跨天时把"今日打字"归零
  private rolloverIfNeeded(): void {
    const t = todayStr();
    if (this.state.day !== t) {
      this.state.day = t;
      this.state.today = 0;
      this.scheduleSave();
      this.emitChanged();
    }
  }

  // 触发统计变化回调(刷新零食面板)
  private emitChanged(): void {
    this.onChanged?.(this.getStats());
  }

  // 防抖保存统计数据到 localStorage
  private scheduleSave(): void {
    if (this.saveTimer !== null) return;
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null;
      try {
        localStorage.setItem(this.storeKey, JSON.stringify(this.state));
      } catch {
      }
    }, 800);
  }

  // 从当前账号存储桶读取统计数据并做字段校验合并
  private load(): void {
    try {
      const raw = localStorage.getItem(this.storeKey);
      if (!raw) return;
      const p = JSON.parse(raw) as Partial<PersistState>;
      const s = freshState();
      if (typeof p.day === 'string') s.day = p.day;
      for (const k of [
        'today',
        'candy',
        'food',
        'accCandy',
        'accFood',
        'accTired',
        'accHungry',
        'totalTyped',
        'songsPlayed',
        'candyEarned',
        'foodEarned',
        'fedFood',
        'fedCandy',
        'praises',
      ] as const) {
        const v = p[k];
        if (typeof v === 'number' && Number.isFinite(v) && v >= 0) s[k] = Math.floor(v);
      }
      s.candy = Math.min(STOCK_CAP, s.candy);
      s.food = Math.min(STOCK_CAP, s.food);
      if (s.day !== todayStr()) {
        s.day = todayStr();
        s.today = 0;
      }
      this.state = s;
    } catch {
    }
  }
}

export const typingRewards = new TypingRewards();
