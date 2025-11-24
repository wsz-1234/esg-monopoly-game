// =======================================
// === 3D 骰子 Web Component (保留) ===
// =======================================
(function() {
    // 六個面定義：標準骰子配置
    const faces = ['front', 'back', 'right', 'left', 'top', 'bottom'];
    const faceToPoints = {
        front: 1,
        back: 6,
        right: 3,
        left: 4,
        top: 5,
        bottom: 2
    };

    // SVG 點樣式（1 紅 其他黑）
    const dotSVG = (positions, isRed = false) => {
        const color = isRed ? 'red' : 'black';
        return `<svg viewBox="0 0 100 100">${positions.map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="12" fill="${color}" />`).join('')}</svg>`;
    };

    const faceSVGs = {
        front: dotSVG([[50, 50]], true), // 1 點 (紅)
        back: dotSVG([[25, 25], [25, 75], [75, 25], [75, 75], [25, 50], [75, 50]]), // 6 點
        right: dotSVG([[75, 25], [50, 50], [25, 75]]), // 3 點
        left: dotSVG([[25, 25], [25, 75], [75, 25], [75, 75]], true), // 4 點 (紅)
        top: dotSVG([[25, 25], [25, 75], [75, 25], [75, 75], [50, 50]]), // 5 點
        bottom: dotSVG([[75, 25], [25, 75]]) // 2 點
    };

    // 定義每個點數的「最終朝上」旋轉角度 (靜態值)
    const getTargetStaticRotation = (face) => {
        // 這裡需要旋轉的是整個 cube，讓目標 face 移動到 front face 的位置
        const targetRotations = { 
            1: {x: 0, y: 0},
            2: {x: 90, y: 0},   
            3: {x: 0, y: -90},  
            4: {x: 0, y: 90},   
            5: {x: -90, y: 0},  
            6: {x: 0, y: 180}   // 繞 Y 180 度，讓 back 面朝前
        };
        return targetRotations[face];
    };


    function getRandomRotation(face) {
        const base = getTargetStaticRotation(face);
        // 在原始旋轉角度基礎上加上多圈旋轉 (增加隨機感)
        const randomX = base.x + 360 * (3 + Math.floor(Math.random() * 2));
        const randomY = base.y + 360 * (3 + Math.floor(Math.random() * 2));
        const randomZ = 360 * (Math.floor(Math.random() * 2)); // 讓 Z 軸隨機旋轉，不影響最終朝向

        return { x: randomX, y: randomY, z: randomZ };
    }

    class DiceCube extends HTMLElement {
        constructor() {
            super();
            this.value = 1;
            this.innerHTML = `
                <div class="dice-cube-inner">
                    <div class="cube show-front">
                        ${faces.map(face => `
                            <div class="cube__face cube__face--${face}">
                                ${faceSVGs[face]}
                            </div>
                        `).join('')}
                    </div>
                </div>`;
            this.cube = this.querySelector('.cube');
        }

        /**
         * 擲骰子動畫 + 結果
         */
        throw(result = null, duration = 2200) {
            const diceResult = result || Math.floor(Math.random() * 6) + 1;
            this.value = diceResult;

            // 1. 計算動畫和靜態目標旋轉
            const { x: animX, y: animY, z: animZ } = getRandomRotation(diceResult);
            const { x: staticX, y: staticY } = getTargetStaticRotation(diceResult);
            
            // 2. 設置動畫
            this.cube.style.transition = `transform ${duration}ms cubic-bezier(0.2, 1, 0.3, 1)`;
            this.cube.style.transform = `translateZ(calc(var(--dice-size) / -2)) rotateX(${animX}deg) rotateY(${animY}deg) rotateZ(${animZ}deg)`;

            // 3. 儲存精確的靜態旋轉，供鎖定使用
            this.dataset.staticX = staticX;
            this.dataset.staticY = staticY;
            this.dataset.duration = duration;

            return diceResult;
        }
        
        /**
         * 鎖定骰子的視覺狀態，確保顯示的點數絕對正確。
         */
        lockVisuals() {
            const staticX = this.dataset.staticX;
            const staticY = this.dataset.staticY;
            
            // 確保動畫結束後，移除過渡效果
            this.cube.style.transitionDuration = '0ms'; 

            // 重新應用精確的靜態旋轉，消除任何動畫殘留。
            this.cube.style.transform = `translateZ(calc(var(--dice-size) / -2)) rotateX(${staticX}deg) rotateY(${staticY}deg) rotateZ(0deg)`;
        }
    }

    customElements.define('dice-cube', DiceCube);
})();

// =======================================
// === 遊戲資料 (全盤平衡版) ===
// =======================================

let MAX_TURNS = 20; 
const INITIAL_MONEY = 30000; // 起始資金
const INITIAL_SUSTAIN = 50;  // 初始給一點，避免開局太難看
const INITIAL_CARBON = 0; 

const GO_BONUS = 10000; 
const GO_ECO_BONUS = 30; // 經過起點給 20 Eco (原本 5 太少)

const MAX_SUSTAIN = 3000; // 合理的上限
const MAX_CARBON = 2000;

// 🔥 SVI 黃金公式：直觀且平衡
// $100 = 1 SVI, 1 Eco = 1 SVI, 1 Carbon = -2 SVI
function calculateSVI(p) {
    // 範例：Eco 300 + 現金 $50,000 (500分) - 碳排 0 = 800 分
    let score = p.sustainability + (p.money / 100) - (p.carbon_debt * 2);
    return Math.max(0, Math.round(score));
}
// 企業類型
const playerTypes = {
    pioneer: { name: '綠能先鋒', color: '#3cb371', icon: '🌱', sustainRate: 1.2, carbonRate: 0.9 },
    master: { name: '資本巨頭', color: '#ff6347', icon: '💼', sustainRate: 0.9, carbonRate: 1.1 },
    techie: { name: '科技革新者', color: '#4682b4', icon: '⚙️', sustainRate: 1.0, carbonRate: 0.7 },
    shark: { name: '社會企業家', color: '#daa520', icon: '🤝', rentMultiplier: 1.2, sustainRate: 0.8, carbonRate: 1.0 }
};

// NEW: 問答格難度平衡版
const QUIZ_DIFFICULTIES = {
    easy: {
        name: "簡單",
        ecoBonus: 20,      // 升級
        carbonPenalty: 0,
        moneyBonus: 1000,
        penaltyOnWrong: false,
    },
    medium: {
        name: "中等",
        ecoBonus: 40,      // 升級
        carbonPenalty: 0,
        moneyBonus: 2000,
        penaltyOnWrong: false,
    },
    hard: {
        name: "困難",
        ecoBonus: 60,      // 升級
        carbonPenalty: 30, // 答錯懲罰也變重
        moneyBonus: 3000,
        penaltyOnWrong: true,
    }, 
};

// =======================================
// === 升級版 ESG 題庫 (含難度分類) ===
// =======================================
const quizQuestions = [
    // === 簡單 (Easy) - 生活常識與直觀行為 ===
    { difficulty: "easy", q: "哪一項是環境保護的行為？", options: ["A. 隨手關燈", "B. 整晚開燈", "C. 亂丟垃圾", "D. 浪費水"], correct: "A", explain: "隨手關燈可節能減碳，是最簡單的環保行動。" },
    { difficulty: "easy", q: "想要減少塑膠垃圾，下列哪一個做法最佳？", options: ["A. 自備環保杯", "B. 買瓶裝水", "C. 用一次性吸管", "D. 每天多拿塑膠袋"], correct: "A", explain: "重複使用容器可有效減少一次性塑膠量。" },
    { difficulty: "easy", q: "節能最有效的方法之一是？", options: ["A. 使用節能家電", "B. 一直開冷氣", "C. 待機不關電", "D. 開燈到天亮"], correct: "A", explain: "節能家電效率較高，可降低整體電力消耗。" },
    { difficulty: "easy", q: "哪一個行為可節省用水？", options: ["A. 縮短洗澡時間", "B. 開水不關", "C. 洗車用大量水", "D. 長時間泡澡"], correct: "A", explain: "縮短洗澡能有效降低生活用水量。" },
    { difficulty: "easy", q: "回收前的寶特瓶應該？", options: ["A. 倒空並壓扁", "B. 裝滿水", "C. 放食物", "D. 用火烤"], correct: "A", explain: "倒空壓扁可節省回收運輸體積。" },
    { difficulty: "easy", q: "以下哪一種垃圾分類屬正確？", options: ["A. 紙類與塑膠分開", "B. 所有垃圾混一起", "C. 玻璃丟一般垃圾", "D. 金屬丟廚餘"], correct: "A", explain: "紙類與塑膠分類回收可提高再利用效率。" },
    { difficulty: "easy", q: "節電時最推薦的冷氣設定溫度為？", options: ["A. 26-28 度", "B. 18 度", "C. 15 度", "D. 30 度"], correct: "A", explain: "26-28 度最省電也最舒適。" },
    { difficulty: "easy", q: "以下哪個是不當的環保行為？", options: ["A. 亂丟垃圾", "B. 隨手關燈", "C. 減塑", "D. 分類回收"], correct: "A", explain: "亂丟垃圾會造成環境污染。" },
    { difficulty: "easy", q: "保護水資源的方式為？", options: ["A. 定期檢查漏水", "B. 不管漏水", "C. 一直開水", "D. 洗車用大量水"], correct: "A", explain: "漏水會造成大量水資源浪費。" },
    { difficulty: "easy", q: "乾電池應該如何處理？", options: ["A. 投入電池回收桶", "B. 丟一般垃圾", "C. 燒掉", "D. 埋在土裡"], correct: "A", explain: "乾電池含金屬，應專區回收避免污染。" },
    { difficulty: "easy", q: "玻璃瓶回收前應該？", options: ["A. 清洗並分類", "B. 裝滿液體", "C. 敲碎", "D. 和廚餘丟一起"], correct: "A", explain: "乾淨分類可提高回收利用率。" },
    { difficulty: "easy", q: "下列何者屬於節能行為？", options: ["A. 拔掉不使用的插頭", "B. 不關燈", "C. 冷氣開到最低", "D. 整天充電"], correct: "A", explain: "待機用電也會消耗能源。" },
    { difficulty: "easy", q: "廢棄物分類的目的是？", options: ["A. 提升回收效率", "B. 增加垃圾量", "C. 讓垃圾更亂", "D. 難以處理"], correct: "A", explain: "正確分類可協助資源再利用。" },
    { difficulty: "easy", q: "在辦公室最有效的節電方式是？", options: ["A. 不用設備時關機", "B. 亮燈到下班", "C. 冷氣開到16度", "D. 電腦一直待機"], correct: "A", explain: "不用設備關機能節省大量電力。" },
    { difficulty: "easy", q: "節能燈泡相較於一般燈泡的優點是？", options: ["A. 更省電", "B. 更耗能", "C. 壽命更短", "D. 更熱"], correct: "A", explain: "LED 節能燈泡能耗低、壽命長。" },
    { difficulty: "easy", q: "以下哪種行為有助於永續環境？", options: ["A. 落實垃圾分類", "B. 亂丟垃圾", "C. 製造大量廢棄物", "D. 任意排放廢水"], correct: "A", explain: "垃圾分類是達成資源循環、減少汙染的重要步驟。" },
    { difficulty: "easy", q: "下列哪一項是可回收資源？", options: ["A. 乾淨寶特瓶", "B. 衛生紙", "C. 用過的面紙", "D. 髒污餐盒"], correct: "A", explain: "PET 寶特瓶可再生為再生塑料，是循環經濟重要材料。" },
    { difficulty: "easy", q: "減少使用一次性用品能達成？", options: ["A. 降低廢棄物", "B. 增加污染", "C. 提升垃圾量", "D. 讓環境惡化"], correct: "A", explain: "減少一次性用品即減少源頭廢棄物。" },

    // === 中等 (Medium) - 環境概念與能源知識 ===
    { difficulty: "medium", q: "下列哪一項屬於再生能源？", options: ["A. 太陽能", "B. 石油", "C. 煤炭", "D. 柴油"], correct: "A", explain: "太陽能來自自然、不會耗盡，是典型再生能源。" },
    { difficulty: "medium", q: "哪一個行為能降低交通碳排放？", options: ["A. 搭乘大眾交通", "B. 開車繞路", "C. 怠速停車", "D. 常開高速"], correct: "A", explain: "大眾交通每人碳排遠低於自用車。" },
    { difficulty: "medium", q: "全球暖化的主要原因是？", options: ["A. 溫室氣體排放增加", "B. 地球變老", "C. 空氣變冷", "D. 海水變藍"], correct: "A", explain: "二氧化碳等溫室氣體使熱量滯留，導致暖化。" },
    { difficulty: "medium", q: "海洋垃圾最主要的來源是？", options: ["A. 塑膠廢棄物", "B. 貝殼", "C. 海藻", "D. 礁石"], correct: "A", explain: "塑膠在海中不易分解，造成長期汙染。" },
    { difficulty: "medium", q: "種樹有助於？", options: ["A. 吸收二氧化碳", "B. 製造垃圾", "C. 增加廢熱", "D. 產生光害"], correct: "A", explain: "樹木是天然碳匯，可吸收 CO₂。" },
    { difficulty: "medium", q: "企業推動節能設備的目的為？", options: ["A. 降低能源使用", "B. 增加浪費", "C. 讓機器變大聲", "D. 降低產品品質"], correct: "A", explain: "節能設備能降低電力消耗與成本。" },
    { difficulty: "medium", q: "循環經濟的核心概念是？", options: ["A. 資源再利用", "B. 一次用完即丟", "C. 大量浪費", "D. 增加廢棄物"], correct: "A", explain: "循環經濟推動資源延長使用、減少廢棄物。" },
    { difficulty: "medium", q: "為何企業要減少碳排放？", options: ["A. 減緩氣候變遷影響", "B. 讓空氣變重", "C. 讓天空變黑", "D. 增加能源浪費"], correct: "A", explain: "降低碳排有助應對氣候變遷、提升企業競爭力。" },
    { difficulty: "medium", q: "以下哪個屬於低碳交通工具？", options: ["A. 腳踏車", "B. 機車", "C. 汽車", "D. 貨車"], correct: "A", explain: "腳踏車是零排放交通工具。" },
    { difficulty: "medium", q: "提高生產效率同時節能屬於？", options: ["A. 環境永續", "B. 浪費能源", "C. 增加污染", "D. 降低效率"], correct: "A", explain: "高效率製程通常伴隨能源使用降低。" },
    { difficulty: "medium", q: "植樹活動可達成？", options: ["A. 碳吸收與生物多樣性提升", "B. 增加空污", "C. 減少綠地", "D. 破壞環境"], correct: "A", explain: "植樹可涵養水源、吸碳並增進生態。" },
    { difficulty: "medium", q: "用電高峰避免大量使用電力設備可？", options: ["A. 減少電網負荷", "B. 增加跳電風險", "C. 提高電價", "D. 造成污染"], correct: "A", explain: "避開尖峰用電可提升電力系統穩定性。" },
    { difficulty: "medium", q: "減少食物浪費可帶來什麼好處？", options: ["A. 降低碳排與廢棄物", "B. 增加垃圾量", "C. 提高成本", "D. 使污染變嚴重"], correct: "A", explain: "食物生產需大量能源與水資源，減少浪費可減碳。" },
    { difficulty: "medium", q: "購買在地食品可以？", options: ["A. 降低運輸碳排", "B. 增加碳排", "C. 讓食物更不新鮮", "D. 破壞生態"], correct: "A", explain: "食物里程越短，運輸排放越低。" },
    { difficulty: "medium", q: "企業使用環保材料能達成？", options: ["A. 減少環境衝擊", "B. 增加污染", "C. 浪費資源", "D. 提升碳排"], correct: "A", explain: "環保材料可減少生產過程和廢棄物的環境影響。" },
    { difficulty: "medium", q: "企業採用太陽能屬於？", options: ["A. 環境永續", "B. 娛樂活動", "C. 純財務行為", "D. 行銷策略"], correct: "A", explain: "太陽能能降低碳排，提高綠能使用比例。" },
    { difficulty: "medium", q: "企業使用 rPET 再生料製品的環境效益為？", options: ["A. 降低塑膠原料需求", "B. 增加廢棄物", "C. 提升能源浪費", "D. 增加污染"], correct: "A", explain: "再生 PET 可減少原生塑料與碳排。" },

    // === 困難 (Hard) - ESG 專業術語、公司治理、宏全專屬題 ===
    { difficulty: "hard", q: "企業公布 ESG 報告書主要目的為？", options: ["A. 提高透明度", "B. 娛樂大眾", "C. 增加廣告", "D. 裝飾網站"], correct: "A", explain: "ESG 報告提升企業資訊公開與問責程度。" },
    { difficulty: "hard", q: "ESG 中的 E 代表什麼？", options: ["A. 環境 (Environment)", "B. 娛樂 (Entertainment)", "C. 效率 (Efficiency)", "D. 能源補助"], correct: "A", explain: "E = Environment，指環境永續相關指標。" },
    { difficulty: "hard", q: "ESG 中的 S 代表什麼？", options: ["A. 社會 (Social)", "B. 速度 (Speed)", "C. 商品 (Sales)", "D. 稅務 (Tax)"], correct: "A", explain: "S = Social，包含員工照顧、公益等議題。" },
    { difficulty: "hard", q: "ESG 中的 G 指的是？", options: ["A. 公司治理 ", "B. 自然資源", "C. 綠能", "D. 政府補助"], correct: "A", explain: "G = Governance，重視企業管理透明與誠信。" },
    { difficulty: "hard", q: "企業舉辦志工活動屬於 ESG 的哪部分？", options: ["A. 社會 (S)", "B. 環境 (E)", "C. 財務", "D. 稅務"], correct: "A", explain: "志工服務與公益均屬於 S－社會面向。" },
    { difficulty: "hard", q: "企業提供員工安全教育主要屬於？", options: ["A. 社會面 (S)", "B. 環境面 (E)", "C. 治理面 (G)", "D. 財務管理"], correct: "A", explain: "員工健康與安全屬於社會面。" },
    { difficulty: "hard", q: "淨零排放 (Net Zero) 的目標是？", options: ["A. 減少或抵銷碳排放", "B. 增加污染量", "C. 提高廢氣排放", "D. 使溫室氣體倍增"], correct: "A", explain: "淨零指排放與吸收達平衡。" },
    { difficulty: "hard", q: "公司定期公布財報屬於 ESG 哪一面向？", options: ["A. 治理面 (G)", "B. 環境面 (E)", "C. 社會面 (S)", "D. 市場面"], correct: "A", explain: "資訊透明度屬治理面。" },
    { difficulty: "hard", q: "支援弱勢學生的獎助學金屬於哪項 ESG 類別？", options: ["A. 社會 (S)", "B. 環境 (E)", "C. 治理 (G)", "D. 財務"], correct: "A", explain: "教育公益屬於社會面向。" },
    { difficulty: "hard", q: "員工健康檢查屬於？", options: ["A. 社會面 (S)", "B. 環境面 (E)", "C. 治理面 (G)", "D. 財務管理"], correct: "A", explain: "健康與福祉為社會重要指標。" },
    { difficulty: "hard", q: "企業辦理災害演練主要目的為？", options: ["A. 提升安全與應變能力", "B. 製造恐慌", "C. 浪費時間", "D. 增加成本"], correct: "A", explain: "災害演練提升企業韌性與員工安全。" },
    { difficulty: "hard", q: "企業推動職安措施屬於？", options: ["A. 社會面 (S)", "B. 環境面 (E)", "C. 治理面 (G)", "D. 財務面"], correct: "A", explain: "職安屬員工福祉議題。" },
    { difficulty: "hard", q: "企業誠信經營屬於 ESG 哪一面向？", options: ["A. 治理 (G)", "B. 環境 (E)", "C. 社會 (S)", "D. 財務"], correct: "A", explain: "誠信與法遵是治理面最重要項目之一。" },
    { difficulty: "hard", q: "推動多元與平等的職場文化屬於？", options: ["A. 社會 ", "B. 環境", "C. 治理", "D. 財務"], correct: "A", explain: "多元平等與員工照顧屬於社會面。" },
    { difficulty: "hard", q: "企業自願揭露永續績效的好處是？", options: ["A. 提升信任與透明度", "B. 增加疑慮", "C. 降低企業形象", "D. 讓資訊不清楚"], correct: "A", explain: "透明揭露能讓利害關係人更信任企業。" },
    { difficulty: "hard", q: "宏全在推動永續發展中，使用哪種方式來減少生產過程的能源消耗？", options: ["A. 導入高耗能設備", "B. 採用節能環保設備", "C. 增加生產線數量", "D. 延長生產時間"], correct: "B", explain: "宏全積極導入節能環保設備，降低生產過程的能源消耗，符合永續發展策略。" },
    { difficulty: "hard", q: "下列何者屬於宏全社會關懷行動的一部分？", options: ["A. 員工健康促進計畫", "B. 志工服務", "C. 捐贈助學金", "D. 以上皆是"], correct: "D", explain: "宏全透過多角多元的社會公益行動，包括志工服務、捐贈助學金及員工健康促進計畫，展現企業社會責任。" },
    { difficulty: "hard", q: "宏全在包裝研發中，使用哪種材料作為永續包材研發的基礎？", options: ["A. PVC", "B. HDPE", "C. rPET", "D. LDPE"], correct: "C", explain: "宏全依據衛生福利部規定，採用 rPET 再製酯粒作為永續包材研發基礎，以降低環境影響。" },
    { difficulty: "hard", q: "下列何種策略屬於負碳技術？", options: ["A. 森林碳匯", "B. 海洋碳匯", "C. 土壤碳匯", "D. 循環經濟"], correct: "D", explain: "負碳技術包括碳捕集與循環經濟等措施，而森林、海洋、土壤碳匯屬於自然碳匯。" },
    { difficulty: "hard", q: "宏全投入六大核心資本中，『透過源頭管理、降低自然資源耗用』屬於哪一類？", options: ["A. 社會與關係", "B. 自然", "C. 智慧", "D. 製造"], correct: "B", explain: "六大核心資本包括財務、製造、智慧、人力、自然、社會與關係，其中透過源頭管理、降低自然資源耗用屬於自然資本。" }
];
// =======================================
// === 企業決策事件 (數值全面升級版) ===
// =======================================
const decisionEvents = [
    // 1. 太陽能 (高 CP 值入門)
    { 
        title: "投資太陽能板？", 
        desc: "投入再生能源，犧牲短期資金換取長期評分？", 
        choiceA: "🌱 綠能提升：花 $2000，Eco+50", 
        choiceB: "🏢 暫緩：省錢，碳排+10", 
        effectA: { m: -2000, e: 50, c: 0 }, 
        effectB: { m: 0, e: 0, c: 10 } 
    },
    // 2. 低碳物流 (專注減碳)
    { 
        title: "採用低碳物流？", 
        desc: "選擇更環保但成本較高的運輸方式：", 
        choiceA: "🚛 減碳行動：花 $1000，碳排-30", 
        choiceB: "🚚 無改變：暫不改變", 
        effectA: { m: -1000, e: 0, c: -30 }, 
        effectB: { m: 0, e: 0, c: 0 } 
    },
    // 3. 工廠設備 (高成本高回報)
    { 
        title: "改善工廠設備？", 
        desc: "是否升級設備以提升效能，降低短期成本？", 
        choiceA: "🔧 提升效能：花 $3000，Eco+80", 
        choiceB: "🏭 維持現狀：碳排+20", 
        effectA: { m: -3000, e: 80, c: 0 }, 
        effectB: { m: 0, e: 0, c: 20 } 
    },
    // 4. 永續基金 (便宜好用)
    { 
        title: "捐款永續基金？", 
        desc: "是否投入資金提升社會形象？", 
        choiceA: "❤️ 社會責任：花 $1500，Eco+40", 
        choiceB: "💰 省下資金：無變動", 
        effectA: { m: -1500, e: 40, c: 0 }, 
        effectB: { m: 0, e: 0, c: 0 } 
    },
    // 5. 環保研發 (中階投資)
    { 
        title: "研發環保新產品？", 
        desc: "投入資金進行長期研發，犧牲短期資金換取長期效益？", 
        choiceA: "💡 長期效益：花 $2500，Eco+60", 
        choiceB: "📈 維持現狀：暫緩研發", 
        effectA: { m: -2500, e: 60, c: 0 }, 
        effectB: { m: 0, e: 0, c: 0 } 
    },
    // 6. 綠建築 (超高價，雙重獎勵)
    { 
        title: "建置綠建築？", 
        desc: "是否投資綠色節能建築，但成本較高？", 
        choiceA: "🏢 節能建築：花 $5000，碳排-30，Eco+50", 
        choiceB: "🏠 舊式建築：無變動", 
        effectA: { m: -5000, e: 50, c: -30 }, 
        effectB: { m: 0, e: 0, c: 0 } 
    },
    // 7. 員工健康 (小額投資)
    { 
        title: "啟用員工健康政策？", 
        desc: "是否投資員工健康與福利，提升社會面 ESG？", 
        choiceA: "🧑‍⚕️ 提升社會面：花 $1000，Eco+30", 
        choiceB: "💰 暫緩實施：無變動", 
        effectA: { m: -1000, e: 30, c: 0 }, 
        effectB: { m: 0, e: 0, c: 0 } 
    },
    // 8. 電動車工廠 (關鍵轉型)
    { 
        title: "投資電動車工廠？", 
        desc: "是否抓住永續轉型機會，或將資金用於保守投資？", 
        choiceA: "🚗 永續轉型：花 $4000，Eco+90", 
        choiceB: "🚫 放棄機會：無變動", 
        effectA: { m: -4000, e: 90, c: 0 }, 
        effectB: { m: 0, e: 0, c: 0 } 
    },
    // 9. 供應鏈透明 (最便宜的加分)
    { 
        title: "供應鏈透明度？", 
        desc: "是否公開您的供應鏈，確保無剝削或污染？", 
        choiceA: "🤝 提高透明：花 $800，Eco+20", 
        choiceB: "🤐 維持保密：無影響", 
        effectA: { m: -800, e: 20, c: 0 }, 
        effectB: { m: 0, e: 0, c: 0 } 
    },
    // 10. 廢棄物再利用 (雙重優化)
    { 
        title: "廢棄物再利用？", 
        desc: "是否投資高價的廢棄物再利用技術？", 
        choiceA: "♻️ 循環經濟：花 $1500，碳排-20，Eco+30", 
        choiceB: "🏭 傳統處理：無變動", 
        effectA: { m: -1500, e: 30, c: -20 }, 
        effectB: { m: 0, e: 0, c: 0 } 
    },
];
const allPlayerEvents = [
    { title: "🧾 政府發布碳稅新制", desc: "所有企業將面臨更高的碳排放成本。", effect: { m: 0, e: 0, c: 1 }, logMsg: "因碳稅新制，全體碳排 +1" },
    { title: "🌪️ 洪災導致原料短缺", desc: "極端氣候影響供應鏈，導致資金流動困難。", effect: { m: -1000, e: 0, c: 1 }, logMsg: "因洪災影響，全體 - $1000，碳排 +1" },
    { title: "🧑‍⚕️ 員工健康政策通過", desc: "社會面 ESG 提升，所有企業皆因政策受益。", effect: { m: 0, e: 1, c: 0 }, logMsg: "因員工健康政策通過，全體 Eco +1" },
    { title: "⛽ 全球油價上漲", desc: "能源價格全面提升，所有企業營運成本增加。", effect: { m: -1000, e: 0, c: 0 }, logMsg: "因全球油價上漲，全體 - $1000" },
    { title: "💰 政府獎勵環保企業", desc: "政府提供綠色新政補助金，鼓勵永續投資。", effect: { m: 1000, e: 0, c: 0 }, logMsg: "因政府獎勵，全體獲得 $1000" },
    { title: "🤝 全球減碳協定簽署", desc: "國際政策推動永續進步，所有企業的平均碳排略微下降。", effect: { m: 0, e: 0, c: -1 }, logMsg: "因國際協定簽署，全體碳排 -1" },
    { title: "🌲 生態保育區劃定", desc: "政府擴大生態保育區，未來開發限制增加。", effect: { m: -500, e: 0, c: 0 }, logMsg: "因生態保育，全體 - $500" },
    { title: "🔬 綠色技術突破", desc: "新的環保技術被公開，所有企業能以更低成本減排。", effect: { m: 0, e: 1, c: -1 }, logMsg: "因綠色技術突破，全體 Eco +1, 碳排 -1" },
];

const knowledgeCards = [
    {
    id: 0,
    icon: "♻️",
    title: "全球塑膠回收率低",
    lead: "只有少數塑膠能被成功回收",
    body: "全球每年生產大量塑膠，但最終回收率僅約 9%。提升回收與再製造能力能大幅減少海洋與陸地污染。",
    rewardText: "+10 環保分",
    tag: "回收數據"
  },
  {
    id: 1,
    icon: "🌳",
    title: "植樹可以吸碳",
    lead: "每棵樹每年可吸收數十公斤 CO₂",
    body: "在都市綠化與植樹計畫中，樹木能夠長期儲存碳並提升生物多樣性。鼓勵企業與社區共同參與植樹。",
    rewardText: "+10 環保分",
    tag: "碳吸收"
  },
  {
    id: 2,
    icon: "💡",
    title: "節能並非只關燈",
    lead: "能源效率提升才能有效減碳",
    body: "更換為高效率電器與改善熱管理能比單純關燈節能更多。企業可透過能源管理系統 (EMS) 優化耗能。",
    rewardText: "+10 環保分",
    tag: "節能"
  },
  {
    id: 3,
    icon: "📦",
    title: "包裝會增加碳足跡",
    lead: "輕量化與回收材質能降低影響",
    body: "產品包裝的設計選擇直接影響物流與回收效率。企業應優先使用再生材質或簡化包裝。",
    rewardText: "+10 環保分",
    tag: "包裝"
  },
  {
    id: 4,
    icon: "🔋",
    title: "電池回收的重要性",
    lead: "正確回收避免重金屬污染",
    body: "電池含有有害金屬，若丟棄或焚燒會造成土壤與水體污染。請使用回收窗口或專門回收箱。",
    rewardText: "+10 環保分",
    tag: "有害廢棄物"
  },
  {
    id: 5,
    icon: "🚗",
    title: "綠色運輸",
    lead: "替代能源或大眾運輸能減碳",
    body: "推動電動車、公共運輸與共享運輸能減少個人運具的碳排放，同時改善空氣品質。",
    rewardText: "+10 環保分",
    tag: "交通"
  },
  {
    id: 6,
    icon: "🏭",
    title: "產業排放與循環經濟",
    lead: "循環經濟降低原料消耗",
    body: "企業採用循環經濟策略（如回收再製、設計可修復商品）可降低整體原料需求與汙染。",
    rewardText: "+10 環保分",
    tag: "產業策略"
  },
  {
    id: 7,
    icon: "🍽️",
    title: "食物浪費的真相",
    lead: "食物浪費同時浪費土地與水資源",
    body: "減少浪費的措施包括採購計畫、剩食捐贈與堆肥化。一餐一動作，都有影響。",
    rewardText: "+10 環保分",
    tag: "食品浪費"
  },
  {
    id: 8,
    icon: "💧",
    title: "節水也能減碳",
    lead: "水資源處理本身耗能",
    body: "淨水與污水處理都需要能源，節水可減少這些能耗與相關碳足跡。",
    rewardText: "+10 環保分",
    tag: "水資源"
  },
  {
    id: 9,
    icon: "🧾",
    title: "消費者力量",
    lead: "你的選擇影響市場",
    body: "選擇永續品牌、支持回收方案與購買二手商品，都能傳遞市場訊號，鼓勵企業改變。",
    rewardText: "+10 環保分",
    tag: "消費者行為"
  }
];

/* 2. Modal 建構與操作邏輯 */
let currentKnowledgeIndex = 0;
let onKnowledgeClose = null; // 儲存回呼函式

function createKnowledgeModal() {
  if (document.querySelector('.kmodal-backdrop')) return;

  const backdrop = document.createElement('div');
  backdrop.className = 'kmodal-backdrop';
  backdrop.innerHTML = `
    <div class="kmodal" role="dialog" aria-modal="true">
      <div class="kbadge">環保知識</div>
      <div class="kcard-visual">
        <div class="kcard-icon" id="kcard-icon">♻️</div>
        <div style="text-align:center; font-weight:700; color:#114B3C" id="kcard-tag">回收</div>
      </div>
      <div class="kcard-content">
        <h3 class="kcard-title" id="kcard-title">標題</h3>
        <p class="kcard-lead" id="kcard-lead">導語</p>
        <div class="kcard-body" id="kcard-body">內文...</div>
        <div class="kcard-meta">
          <div class="meta-pill" id="kcard-reward">+0 環保分</div>
          <div style="flex:1"></div>
          <button class="btn secondary" id="kcard-prev">上一張</button>
          <button class="btn secondary" id="kcard-next">下一張</button>
        </div>
        <div class="kcard-actions">
          <button class="btn secondary" id="kcard-close">我學到了 (領取獎勵)</button>
        </div>
      </div>
      <div class="kcard-pager" id="kcard-pager"></div>
    </div>
  `;
  document.body.appendChild(backdrop);

  // 綁定事件
  backdrop.querySelector('#kcard-close').addEventListener('click', () => closeKnowledgeModal(true));
  backdrop.querySelector('#kcard-prev').addEventListener('click', () => showKnowledgeByOffset(-1));
  backdrop.querySelector('#kcard-next').addEventListener('click', () => showKnowledgeByOffset(1));
}

function renderKnowledgeCard(index) {
  // 循環索引處理
  index = ((index % knowledgeCards.length) + knowledgeCards.length) % knowledgeCards.length;
  currentKnowledgeIndex = index;
  const card = knowledgeCards[index];
  const el = document.querySelector('.kmodal-backdrop');
  if (!el) return;

  // 更新內容
  el.querySelector('#kcard-icon').textContent = card.icon;
  el.querySelector('#kcard-tag').textContent = card.tag;
  el.querySelector('#kcard-title').textContent = card.title;
  el.querySelector('#kcard-lead').textContent = card.lead;
  el.querySelector('#kcard-body').textContent = card.body;
  el.querySelector('#kcard-reward').textContent = card.rewardText;

  // 更新頁碼點點
  const pager = el.querySelector('#kcard-pager');
  pager.innerHTML = '';
  for (let i=0; i<knowledgeCards.length; i++){
    const d = document.createElement('div');
    d.className = 'pager-dot' + (i===index ? ' active' : '');
    d.onclick = () => renderKnowledgeCard(i); // 點擊跳轉
    pager.appendChild(d);
  }
}

function showKnowledgeByOffset(offset) {
  renderKnowledgeCard(currentKnowledgeIndex + offset);
}

function closeKnowledgeModal(rewardGiven) {
  const el = document.querySelector('.kmodal-backdrop');
  if (el) el.remove();
  document.body.style.overflow = ''; // 恢復捲動
  
  // 執行回呼
  if (typeof onKnowledgeClose === 'function') {
    onKnowledgeClose(rewardGiven);
  }
}

// 全域呼叫入口
window.openKnowledgeModalForGame = function(options = {}) {
  onKnowledgeClose = options.onClose; // 設定回呼
  createKnowledgeModal();
  document.body.style.overflow = 'hidden'; // 禁止背景捲動
  
  // 隨機開啟一張
  const idx = Math.floor(Math.random() * knowledgeCards.length);
  renderKnowledgeCard(idx);
};

const randomEvents = [
    { name: "企業榮獲永續獎", effect: { m: 1500, e: 2, c: 0 }, logMsg: "恭喜！您的企業登上綠色榜單。", type: 'good' },
    { name: "廢水外洩事故", effect: { m: -2000, e: 0, c: 3 }, logMsg: "因管理疏忽導致污染事件。", type: 'bad' },
    { name: "舉辦淨灘活動", effect: { m: 0, e: 3, c: 0 }, logMsg: "員工熱心參與，提升企業形象。", type: 'good' },
    { name: "原料短缺", effect: { m: -1000, e: 0, c: 0 }, logMsg: "全球供應鏈危機影響營運。", type: 'bad' },
    { name: "市場對手漂綠曝光", effect: { m: 500, e: 1, c: 0 }, logMsg: "對手被揭露漂綠，您的市場佔有率提高。", type: 'good' },
    { name: "內部管理疏失", effect: { m: -800, e: 0, c: 1 }, logMsg: "因系統錯誤導致小額損失與碳排增加。", type: 'bad' },
];

// =======================================
// === 遊戲地塊數據 (完美平衡版) ===
// =======================================
// =======================================
// === 遊戲地塊數據 (快節奏高互動版) ===
// =======================================
const board = [
    { id: 0, name: "起點 (GO)", type: "corner", action: "start", bonus: 10000, ecoBonus: 30, grid: "11 / 1 / 12 / 2", icon: '🏁' },
    
    // --- 底部 (便宜區：$3,000 ~ $4,000) --- 
    // 策略：隨便買，用來稍微卡住對手
    { id: 1, name: "廢棄物工廠 I", type: "property", colorGroup: "#8b4513", price: 3000, rent: 600, sustainImpact: 0, carbonImpact: 20, grid: "11 / 2 / 12 / 3" },
    { id: 2, name: "ESG 問答格", type: "quiz", grid: "11 / 3 / 12 / 4", icon: '🧠' },
    { id: 3, name: "塑戰回收站", type: "property", colorGroup: "#3cb371", price: 3500, rent: 700, sustainImpact: 80, carbonImpact: 0, grid: "11 / 4 / 12 / 5" },
    { id: 4, name: "企業決策格", type: "decision", grid: "11 / 5 / 12 / 6", icon: '⚖️' },
    { id: 5, name: "電動車運輸", type: "investment", colorGroup: "#4682b4", price: 4000, rent: 1000, sustainImpact: 50, carbonImpact: -10, grid: "11 / 6 / 12 / 7", icon: '🚚' },
    { id: 6, name: "廢棄物工廠 II", type: "property", colorGroup: "#8b4513", price: 3000, rent: 600, sustainImpact: 0, carbonImpact: 25, grid: "11 / 7 / 12 / 8" },
    { id: 7, name: "機會與懲罰", type: "random", grid: "11 / 8 / 12 / 9", icon: '❓' },
    { id: 8, name: "綠色產品設計", type: "property", colorGroup: "#add8e6", price: 4500, rent: 900, sustainImpact: 100, carbonImpact: 0, grid: "11 / 9 / 12 / 10" },
    { id: 9, name: "環保知識卡格", type: "knowledge", grid: "11 / 10 / 12 / 11", icon: '📗' },
    { id: 10, name: "反思休息區", type: "corner", action: "rest", grid: "11 / 11 / 12 / 12", icon: '⏸️' },
    
    // --- 右側 (中價區：$5,000 ~ $7,000) ---
    // 策略：CP值最高，也是主要戰場
    { id: 11, name: "rPET 研發中心", type: "property", colorGroup: "#daa520", price: 5000, rent: 1200, sustainImpact: 150, carbonImpact: -20, grid: "10 / 11 / 11 / 12" },
    { id: 12, name: "真實分類挑戰", type: "challenge", grid: "9 / 11 / 10 / 12", icon: '♻️' },
    { id: 13, name: "綠色供應鏈", type: "property", colorGroup: "#daa520", price: 5500, rent: 1300, sustainImpact: 160, carbonImpact: -20, grid: "8 / 11 / 9 / 12" },
    { id: 14, name: "企業決策格", type: "decision", grid: "7 / 11 / 8 / 12", icon: '⚖️' },
    
    // ☀️ 太陽能：售價 $7000，加分多，租金也不錯 ($1500)
    { id: 15, name: "SDG 13: 太陽能", type: "investment", colorGroup: "#ff0000", price: 7000, rent: 1500, sustainImpact: 400, carbonImpact: -100, grid: "6 / 11 / 7 / 12", icon: '☀️' },
    
    { id: 16, name: "再生能源基地", type: "property", colorGroup: "#ff0000", price: 6500, rent: 1400, sustainImpact: 350, carbonImpact: -80, grid: "5 / 11 / 6 / 12" },
    { id: 17, name: "社會事件格", type: "event_all", grid: "4 / 11 / 5 / 12", icon: '🌍' },
    { id: 18, name: "ESG 問答格", type: "quiz", grid: "3 / 11 / 4 / 12", icon: '🧠' },
    
    // 🏭 污染工廠 IV：這格稍微貴一點，但租金很痛
    { id: 19, name: "污染工廠 IV", type: "property", colorGroup: "#a52a2a", price: 6000, rent: 2000, sustainImpact: -50, carbonImpact: 100, grid: "2 / 11 / 3 / 12" },
    
    { id: 20, name: "污染監獄", type: "corner", action: "jail_space", grid: "1 / 11 / 2 / 12", icon: '🏭' },
    
    // --- 頂部 (高價區：$8,000 ~ $10,000) ---
    { id: 21, name: "環境保護局", type: "property", colorGroup: "#00ced1", price: 8000, rent: 1800, sustainImpact: 200, carbonImpact: -40, grid: "1 / 10 / 2 / 11" },
    { id: 22, name: "真實分類挑戰", type: "challenge", grid: "1 / 9 / 2 / 10", icon: '♻️' },
    { id: 23, name: "環境工程師", type: "property", colorGroup: "#00ced1", price: 8500, rent: 2000, sustainImpact: 220, carbonImpact: -40, grid: "1 / 8 / 2 / 9" },
    { id: 24, name: "企業決策格", type: "decision", grid: "1 / 7 / 2 / 8", icon: '⚖️' },
    
    // 🚂 火車：穩定收益
    { id: 25, name: "火車運輸", type: "investment", colorGroup: "#4682b4", price: 8000, rent: 2200, sustainImpact: 100, carbonImpact: -20, grid: "1 / 6 / 2 / 7", icon: '🚂' },
    
    { id: 26, name: "ESG 問答格", type: "quiz", grid: "1 / 5 / 2 / 6", icon: '🧠' },
    { id: 27, name: "綠色技術升級", type: "property", colorGroup: "#ffff00", price: 9000, rent: 2400, sustainImpact: 250, carbonImpact: -50, grid: "1 / 4 / 2 / 5" },
    { id: 28, name: "社會事件格", type: "event_all", grid: "1 / 3 / 2 / 4", icon: '🌍' },
    { id: 29, name: "碳捕集與封存", type: "property", colorGroup: "#ffff00", price: 9500, rent: 2500, sustainImpact: 300, carbonImpact: -80, grid: "1 / 2 / 2 / 3" },
    { id: 30, name: "碳中和檢查", type: "corner", action: "go_to_jail", cost: 3000, grid: "1 / 1 / 2 / 2", icon: '🚨' },
    
    // --- 左側 (富人區：$10,000 ~ $12,000) ---
    // 這裡雖然貴，但 $50,000 起始資金可以買 4-5 棟！
    { id: 31, name: "SDG 7: 風力發電", type: "property", colorGroup: "#008000", price: 10000, rent: 2600, sustainImpact: 500, carbonImpact: -150, grid: "2 / 1 / 3 / 2" },
    { id: 32, name: "環保知識卡格", type: "knowledge", grid: "3 / 1 / 4 / 2", icon: '📗' },
    { id: 33, name: "地熱能源", type: "property", colorGroup: "#008000", price: 11000, rent: 2800, sustainImpact: 550, carbonImpact: -160, grid: "4 / 1 / 5 / 2" },
    { id: 34, name: "企業決策格", type: "decision", grid: "5 / 1 / 6 / 2", icon: '⚖️' },
    
    // ✈️ 航空：租金王 ($4000)，價格只要 $10000
    { id: 35, name: "航空運輸", type: "investment", colorGroup: "#4682b4", price: 10000, rent: 4000, sustainImpact: -50, carbonImpact: 150, grid: "6 / 1 / 7 / 2", icon: '✈️' },
    
    { id: 36, name: "ESG 問答格", type: "quiz", grid: "7 / 1 / 8 / 2", icon: '🧠' },
    { id: 37, name: "碳權交易所", type: "property", colorGroup: "#0000ff", price: 11500, rent: 3200, sustainImpact: 300, carbonImpact: -100, grid: "8 / 1 / 9 / 2" },
    { id: 38, name: "社會事件格", type: "event_all", grid: "9 / 1 / 10 / 2", icon: '🌍' },
    
    // 👑 地王：$12,000，租金 $3,500，SVI 加分也多
    { id: 39, name: "全球供應鏈中心", type: "property", colorGroup: "#0000ff", price: 12000, rent: 3500, sustainImpact: 600, carbonImpact: -200, grid: "10 / 1 / 11 / 2" }
];

// 遊戲狀態變數 (原始)
let players = [];
let currentPlayerIndex = 0;
let currentTurn = 1;
let dice1, dice2;
let doubleCount = 0;
let gameInProgress = false;

// NEW: 問答難度 (保留原 script.js 中的定義)
let currentQuizDifficulty = 'easy'; 

// =======================================
// === 音效管理器 (安全佔位符) ===
// =======================================

function playSound(id) {
    const audioEl = document.getElementById(`audio-${id}`);
    if (audioEl) {
        try {
            audioEl.currentTime = 0;
            audioEl.play().catch(e => {
                // 捕捉播放錯誤
            });
        } catch (e) {
            // 捕捉其他錯誤
        }
    }
}


// =======================================
// === DOM 元素引用與輔助函式 (已修改 renderBoard) ===
// =======================================
const screens = {
    loading: document.getElementById('loading-screen'),
    setup: document.getElementById('setup-screen'),
    // *** 修正點：將 mainMenu 的 ID 更改為新的 overlay ID ***
    mainMenu: document.getElementById('main-menu-overlay'), 
    game: document.getElementById('game-screen')
};
const logEl = document.getElementById('game-log');
const turnInfoEl = document.getElementById('turn-info');
const currentPlayerTurnEl = document.getElementById('current-player-turn');
const playerInfoContainer = document.getElementById('player-info-container');
const gameBoardEl = document.getElementById('game-board');
const sviRankingEl = document.getElementById('svi-ranking');

const rollDiceBtn = document.getElementById('roll-dice-btn');
const actionBtn = document.getElementById('action-btn');
const endTurnBtn = document.getElementById('end-turn-btn');

// NEW: 回合數輸入
const maxTurnsInput = document.getElementById('max-turns-input'); 

const quizModal = {
    el: document.getElementById('quiz-modal'),
    difficultySelect: document.getElementById('quiz-difficulty-select'), 
    questionArea: document.getElementById('quiz-question-area'),       
    question: document.getElementById('quiz-question'),
    options: document.getElementById('quiz-options'),
    result: document.getElementById('quiz-result'),
    confirmBtn: document.getElementById('quiz-confirm-btn')
};
const decisionModal = {
    el: document.getElementById('decision-modal'),
    title: document.getElementById('decision-title'),
    desc: document.getElementById('decision-desc'),
    btnA: document.getElementById('decision-btn-a'),
    btnB: document.getElementById('decision-btn-b')
};
const allPlayerEventModal = {
    el: document.getElementById('all-player-event-modal'),
    title: document.getElementById('all-event-title'),
    desc: document.getElementById('all-event-desc')
};
const knowledgeModal = {
    el: document.getElementById('knowledge-modal'),
    title: document.getElementById('knowledge-title'),
    content: document.getElementById('knowledge-content'),
    icon: document.getElementById('knowledge-icon'),
};
const randomEventModal = {
    el: document.getElementById('random-event-modal'),
    card: document.getElementById('random-event-card'),
    title: document.getElementById('random-event-title'),
    desc: document.getElementById('random-event-desc'),
    effect: document.getElementById('random-event-effect'),
    confirmBtn: document.getElementById('random-event-confirm-btn')
};
const propertyActionModal = {
    el: document.getElementById('property-action-modal'),
    title: document.getElementById('property-modal-title'),
    desc: document.getElementById('property-modal-desc'),
    impact: document.getElementById('property-modal-impact'),
    btnBuy: document.getElementById('property-btn-buy'),
    btnSkip: document.getElementById('property-btn-skip')
};
const recycleMatchModal = {
    el: document.getElementById('recycle-match-modal'), 
    result: document.getElementById('match-result'),
};


function log(message, type = 'system') {
    const p = document.createElement('p');
    const currentPlayer = players[currentPlayerIndex];
    const prefix = (type === 'system' || !currentPlayer) ? '[系統]' : `[T${currentTurn}] ${currentPlayer.icon}`;
    p.className = type;
    p.innerHTML = `${prefix} ${message}`;
    logEl.prepend(p);
    while (logEl.children.length > 100) {
        logEl.removeChild(logEl.lastChild);
    }
}

function showScreen(screenId) {
    // 原始 showScreen 邏輯...
    Object.keys(screens).forEach(key => {
        if (screens[key]) screens[key].classList.remove('active');
    });
    
    if (screens[screenId]) screens[screenId].classList.add('active'); 

    if (screenId === 'setup' && players.length === 0) {
        setupPlayerCards(2);
        const defaultBtn = document.querySelector('.player-count-btn[data-count="2"]');
        if (defaultBtn) defaultBtn.classList.add('active');
    }
    
    // *** 修正點：影片切換邏輯 (確保主選單時播放，否則暫停) ***
    const videoLayer = document.getElementById('video-background-layer');
    const videoElement = document.getElementById('site-video-bg');

    if (screenId === 'mainMenu' || screenId === 'loading') {
        if (videoLayer) videoLayer.classList.remove('hide-video');
        if (videoElement) videoElement.play();
    } else { // 針對 setup 和 game 畫面
        if (videoLayer) videoLayer.classList.add('hide-video');
        if (videoElement) videoElement.pause();
    }
}


function showFloatingText(text, color, tileEl) {
    const floatEl = document.createElement('div');
    floatEl.className = 'floating-text';
    floatEl.textContent = text;
    floatEl.style.color = color;

    if (!tileEl) {
        tileEl = document.getElementById(`space-${players[currentPlayerIndex].position}`) || gameBoardEl;
    }

    const rect = tileEl.getBoundingClientRect();
    const gameRect = screens.game.getBoundingClientRect(); 

    if(gameRect) {
        floatEl.style.left = `${rect.left - gameRect.left + rect.width / 2}px`;
        floatEl.style.top = `${rect.top - gameRect.top + rect.height / 2}px`;
    } else {
        floatEl.style.left = `${rect.left + rect.width / 2}px`;
        floatEl.style.top = `${rect.top + rect.height / 2}px`;
    }

    const animationContainer = document.getElementById('animation-container');
    animationContainer.appendChild(floatEl);

    setTimeout(() => floatEl.remove(), 2000);
}

function updateGameDisplay() {
    renderPlayerInfo();
    renderSVIRanking();
    renderPawns();
    updateTurnInfo();
    renderBoardState();
}

/**
 * 核心修改：移除地塊內的價格、租金和 ESG 影響力文字。
 * 這些資訊被存儲在 data-* 屬性中，供 CSS 懸停框使用。
 */
function renderBoard() {
    if (gameBoardEl.querySelectorAll('.tile').length > 0) return; 

    board.forEach(space => {
        const tile = document.createElement('div');
        tile.id = `space-${space.id}`;
        tile.className = `tile tile-type-${space.type}`; 
        
        if (space.grid) {
             tile.style.gridArea = space.grid;
        } else {
             console.error(`地塊 ${space.id} 缺少 grid 屬性`);
             return;
        }

        if (space.type === 'corner') tile.classList.add('tile-corner');
        
        // --- 設定資料屬性 (供懸停顯示與 CSS 使用) ---
        if (space.type === 'property' || space.type === 'investment') {
            tile.classList.add('tile-ownable');
            tile.dataset.price = space.price ? `$${(space.price / 1000).toFixed(0)}K` : '';
            if (space.rent) tile.dataset.rent = `$${(space.rent / 1000).toFixed(0)}K`;
            
            if (space.sustainImpact !== undefined) {
                 tile.dataset.sustain = `${space.sustainImpact < 0 ? '減' : '增'} ${Math.abs(space.sustainImpact)}S`;
                 tile.dataset.carbon = `${space.carbonImpact < 0 ? '減' : '增'} ${Math.abs(space.carbonImpact)}C`;
            } 
        } else if (space.cost) { 
             tile.dataset.cost = `$${(space.cost / 1000).toFixed(0)}K`;
        }

        // --- 設定完整名稱 (供懸停氣泡 Popover 使用) ---
        tile.dataset.nameFull = space.name; 
        if (space.type === 'corner') {
             if (space.action === 'start') {
                 tile.dataset.nameFull = '起點 (GO)\n經過獎勵 +$1K / +1 Eco';
             } else if (space.action === 'go_to_jail') {
                 tile.dataset.nameFull = '碳中和檢查 (GO TO JAIL)\n支付 $5K 罰款並進入監獄！';
             }
        } else if (['quiz', 'decision', 'challenge', 'event_all', 'knowledge', 'random'].includes(space.type)) {
            // 簡單的說明文字映射
            const descriptions = {
                'quiz': '選擇難度答題，賺取 Eco！',
                'decision': '做出關鍵企業決策，影響 ESG！',
                'challenge': '點擊進入挑戰遊戲，測試環保知識！',
                'event_all': '觸發影響所有玩家的環境/社會事件！',
                'knowledge': '獲得隨機環保新知！',
                'random': '抽取機會與懲罰卡！'
            };
            tile.dataset.nameFull = space.name + '\n' + (descriptions[space.type] || '');
}

        // --- 構建 HTML 結構 ---
        
        // 1. 顏色條 (僅地產/投資格顯示)
        let colorBarHTML = '';
        if (space.type === 'property' || space.type === 'investment') {
            // 使用 inline style 預設顏色，之後 renderBoardState 會更新
            const color = space.colorGroup || '#999';
            colorBarHTML = `<div class="property-color-bar" style="background-color: ${color};"></div>`;
        }

        // 2. 擁有者標記 (小圓點)
        const ownerMarkerHTML = `<div class="tile-owner-marker"></div>`;

        // 3. 主要內容 (圖示 + 名稱 + 價格)
        const contentHTML = `
            <div class="tile-content">
                <div class="tile-icon">${space.icon || ''}</div>
                <div class="tile-name">${space.name}</div>
                ${space.price ? `<div class="tile-price">$${(space.price/1000).toFixed(0)}K</div>` : ''}
            </div>
        `;

        // 組合 HTML (順序：顏色條 -> 擁有者標記 -> 內容)
        tile.innerHTML = colorBarHTML + ownerMarkerHTML + contentHTML;
        
        gameBoardEl.appendChild(tile);
    });
}

function renderBoardState() {
    board.forEach(space => {
        const tileEl = document.getElementById(`space-${space.id}`);
        if (!tileEl) return;
        
        const ownerMarker = tileEl.querySelector('.tile-owner-marker');
        const colorBar = tileEl.querySelector('.property-color-bar');
        // 找到名字元素，我們要把等級加在名字後面
        const nameEl = tileEl.querySelector('.tile-name'); 

        // ... (原本的清理代碼) ...
        tileEl.removeAttribute('data-owner');
        if (ownerMarker) {
             ownerMarker.style.backgroundColor = 'transparent'; 
             ownerMarker.textContent = '';
        }
        if (colorBar) colorBar.style.backgroundColor = 'transparent';

        // 還原名字 (去除之前的星星)
        if (nameEl && nameEl.dataset.originalName) {
            nameEl.textContent = nameEl.dataset.originalName;
        } else if (nameEl) {
            nameEl.dataset.originalName = nameEl.textContent; // 第一次存起來
        }

        if (space.owner !== undefined && space.owner !== -1) {
            if (players && players[space.owner]) {
                const owner = players[space.owner];
                tileEl.setAttribute('data-owner', owner.name);
                
                if (ownerMarker) {
                    ownerMarker.style.backgroundColor = owner.color;
                    ownerMarker.textContent = owner.icon;
                }
                if (colorBar && space.colorGroup) {
                    colorBar.style.backgroundColor = space.colorGroup; 
                }
                
                // 🔥 新增：顯示等級星星
                if (space.level > 0 && nameEl) {
                    const stars = "⭐".repeat(space.level);
                    nameEl.innerHTML = `${nameEl.dataset.originalName}<br><span style="color:#f1c40f; font-size:0.8em">${stars}</span>`;
                }
            }
        }
    });
}


function renderPawns() {
    document.querySelectorAll('.pawn').forEach(pawn => pawn.remove());

    if (!players) return;

    players.forEach((player, index) => {
        const spaceId = player.position;
        const tileEl = document.getElementById(`space-${spaceId}`);
        if (!tileEl) return;

        const pawn = document.createElement('div');
        pawn.className = 'pawn';
        pawn.style.backgroundColor = player.color;
        pawn.style.color = 'white';
        pawn.style.zIndex = 50 + index;
        pawn.style.lineHeight = 'var(--pawn-size)';
        pawn.textContent = player.icon;
        pawn.id = `pawn-${index}`;

        const pawnOffset = 8; 
        const angle = (index / players.length) * 2 * Math.PI; 
        const xOffset = Math.cos(angle) * pawnOffset;
        const yOffset = Math.sin(angle) * pawnOffset;
        pawn.style.transform = `translate(${xOffset}px, ${yOffset}px)`;


        tileEl.appendChild(pawn);
    });
}


function renderPlayerInfo() {
    playerInfoContainer.innerHTML = '<h3>企業儀表板</h3>';
    if (!players) return;

    players.forEach((player, index) => {
        const card = document.createElement('div');
        card.className = `player-info-card${index === currentPlayerIndex ? ' active-player' : ''}`;
        card.style.borderLeftColor = player.color;
        card.id = `player-card-${index}`;

        // 計算 SVI
        const svi = (player.sustainability * 2) + (player.money * 0.1) - (player.carbon_debt * 1.5);
        player.svi = calculateSVI(player);

        card.innerHTML = `
            <div class="player-name-display" style="color: ${player.color};">
                ${player.icon} ${player.name}
            </div>
            <div class="player-stats">
                <p class="stat-money">💰 金錢: <span class="value">$${player.money.toLocaleString()}</span></p>
                <p class="stat-svi">📈 SVI 指數: <span class="value">${player.svi}</span></p>
                <p class="stat-eco">🌱 環保分: <span class="value">${player.sustainability} / ${MAX_SUSTAIN}</span></p>
                <p class="stat-carbon">🏭 碳排: <span class="value">${player.carbon_debt} / ${MAX_CARBON} tCO₂e</span></p>
                <p>所在地：<span class="value">${board[player.position] ? board[player.position].name.split('(')[0] : '未知'}</span></p> ${player.jailTurns > 0 ? `<p class="stat-jail">污染監獄：<span class="value">${player.jailTurns} 回合</span></p>` : ''}
            </div>
        `;
        playerInfoContainer.appendChild(card);
    });
}

function renderSVIRanking() {
    sviRankingEl.innerHTML = '';
    if (!players || players.length === 0) return;

    const rankedPlayers = [...players].sort((a, b) => {
        if (a.svi !== b.svi) {
            return b.svi - a.svi;
        } else {
            return a.carbon_debt - b.carbon_debt; 
        }
    });

    rankedPlayers.forEach((player, index) => {
        const rankItem = document.createElement('div');
        rankItem.className = 'rank-item';
        if (index === 0) rankItem.style.fontWeight = 'bold';

        rankItem.innerHTML = `
            <div class="rank-item-info">
                <span>#${index + 1}</span>
                <span style="color: ${player.color};">${player.icon} ${player.name}</span>
            </div>
            <span class="rank-item-svi">${player.svi}</span>
        `;
        sviRankingEl.appendChild(rankItem);
    });
}


function updateTurnInfo() {
    turnInfoEl.textContent = `回合 ${currentTurn} / ${MAX_TURNS}`;
    if (players && players[currentPlayerIndex]) {
        const currentPlayer = players[currentPlayerIndex];
        currentPlayerTurnEl.textContent = `輪到 ${currentPlayer.icon} ${currentPlayer.name}`;
        currentPlayerTurnEl.style.color = currentPlayer.color;
    } else {
        currentPlayerTurnEl.textContent = '等待玩家...';
        currentPlayerTurnEl.style.color = 'grey';
    }
}

function showModal(modalId) {
    playSound('card');
    const modalEl = document.getElementById(modalId);
    if (modalEl) modalEl.classList.add('active');
}

function closeModal(modalId, isActionComplete) {
    playSound('click');
    const modalEl = document.getElementById(modalId);
    if (modalEl) modalEl.classList.remove('active');

    if (isActionComplete) {
        const shouldProgressGame = ['quiz-modal', 'decision-modal', 'all-player-event-modal', 'knowledge-modal', 'random-event-modal', 'recycle-match-modal'].includes(modalId);

        if (shouldProgressGame) {
            checkDoubleRollAndProceed();
        }
    }
}


document.querySelectorAll('.player-count-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        playSound('click');
        document.querySelectorAll('.player-count-btn').forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        const count = parseInt(e.currentTarget.dataset.count);
        setupPlayerCards(count);
    });
});

function setupPlayerCards(count) {
    const setupArea = document.getElementById('player-setup-area');
    setupArea.innerHTML = '';

    const defaultSettings = [
        { name: '綠能先鋒', type: 'pioneer' },
        { name: '資本巨頭', type: 'master' },
        { name: '科技革新者', type: 'techie' },
        { name: '社會企業家', type: 'shark' },
    ];

    for (let i = 0; i < count; i++) {
        const name = defaultSettings[i].name;
        const type = defaultSettings[i].type;
        const typeData = playerTypes[type];

        const card = document.createElement('div');
        card.className = 'player-card';
        card.id = `player-setup-card-${i}`;
        if (typeData) {
             card.style.borderColor = typeData.color;
        } else {
             card.style.borderColor = '#ccc';
             console.error(`找不到玩家類型 ${type} 的顏色`);
        }

        let characterOptionsHTML = '';
        Object.keys(playerTypes).forEach(charType => {
            const data = playerTypes[charType];
            const isSelected = charType === type;
            characterOptionsHTML += `
                <div class="character-card-mini ${isSelected ? 'selected' : ''}"
                     data-type="${charType}"
                     onclick="selectCharacterType(${i}, '${charType}')">
                    <div class="icon">${data.icon}</div>
                    <h5>${data.name}</h5>
                </div>
            `;
        });

        card.innerHTML = `
            <h4>玩家 ${i + 1} 設定</h4>
            <label for="p${i}-name">名稱:</label>
            <input type="text" id="p${i}-name" value="${name}">

            <label>企業類型:</label>
            <div class="character-select-grid" id="p${i}-type-grid">
                ${characterOptionsHTML}
            </div>
            <input type="hidden" id="p${i}-type" value="${type}">
        `;
        setupArea.appendChild(card);
    }
}

function selectCharacterType(playerIndex, selectedType) {
    playSound('click');
    document.getElementById(`p${playerIndex}-type`).value = selectedType;
    if (playerTypes[selectedType]) {
        document.getElementById(`player-setup-card-${playerIndex}`).style.borderColor = playerTypes[selectedType].color;
    } else {
        console.error(`找不到玩家類型 ${selectedType} 的顏色`);
    }

    const grid = document.getElementById(`p${playerIndex}-type-grid`);
    grid.querySelectorAll('.character-card-mini').forEach(card => {
        card.classList.toggle('selected', card.dataset.type === selectedType);
    });
}

function startGame() {
    // 遊戲開始時，隱藏影片背景層並停止播放
    const videoLayer = document.getElementById('video-background-layer');
    const videoElement = document.getElementById('site-video-bg');

    if (videoLayer) videoLayer.classList.add('hide-video');
    if (videoElement) videoElement.pause();
    // **********************************************

    playSound('click');
    const activePlayerCountBtn = document.querySelector('.player-count-btn.active');
    if (!activePlayerCountBtn) {
        alert("請選擇玩家人數！");
        return;
    }
    const playerCount = parseInt(activePlayerCountBtn.dataset.count);
    
    // 讀取並設定 MAX_TURNS
    if (maxTurnsInput && parseInt(maxTurnsInput.value) >= 1) {
        MAX_TURNS = parseInt(maxTurnsInput.value);
    } else {
        MAX_TURNS = 20; // 如果輸入無效，恢復為預設 20
    }

    players = [];
    currentPlayerIndex = 0;
    currentTurn = 1;
    doubleCount = 0;
    logEl.innerHTML = '<p class="system">[系統] 歡迎來到 ESG 永續大富翁！</p>';

    board.forEach(space => {
        if (space.type === 'property' || space.type === 'investment') {
            space.owner = -1;
        }
    });

    for (let i = 0; i < playerCount; i++) {
        const nameInput = document.getElementById(`p${i}-name`);
        const typeInput = document.getElementById(`p${i}-type`);
        if (!nameInput || !typeInput) {
             console.error(`找不到玩家 ${i} 的設定元素`);
             continue;
        }

        const name = nameInput.value || `玩家 ${i + 1}`;
        const type = typeInput.value;
        const typeData = playerTypes[type];

        if (!typeData) {
             console.error(`找不到玩家類型 ${type} 的資料`);
             continue;
        }

        let initialMoney = INITIAL_MONEY;
        let initialSustain = INITIAL_SUSTAIN;
        let initialCarbon = INITIAL_CARBON;

        players.push({
            id: i,
            name: name,
            color: typeData.color,
            icon: typeData.icon,
            type: type,
            money: initialMoney,
            sustainability: Math.max(0, initialSustain),
            carbon_debt: Math.max(0, initialCarbon),
            svi: 0,
            position: 0,
            properties: [],
            isJailed: false,
            jailTurns: 0
        });

        log(`[系統] ${players[i].icon} ${players[i].name} (類型: ${typeData.name}) 加入了遊戲。`, 'system');
    }

    renderBoard();

    dice1 = document.getElementById('dice-1');
    dice2 = document.getElementById('dice-2');

    if (!dice1 || !dice2) {
         console.error("找不到骰子元素！遊戲無法啟動。");
         return;
    }
    
    // 綁定回收連連看模組的事件 (只需要在這裡呼叫一次)
    RecycleMatchModule.initialize();

    showScreen('game');
    log(`[T${currentTurn}] 遊戲設定完成 (共 ${MAX_TURNS} 回合)，準備開始。目標：SVI 最高者勝！`, 'system'); // 更新 Log
    updateGameDisplay();
    rollDiceBtn.disabled = false;
    endTurnBtn.classList.add('hidden');
    actionBtn.classList.add('hidden');
    gameInProgress = true; 
}


async function rollDice() {
    if (!players || players.length === 0 || !players[currentPlayerIndex]) {
        console.error("擲骰子錯誤：找不到當前玩家。");
        return;
    }
    const currentPlayer = players[currentPlayerIndex];

    if (currentPlayer.isJailed) {
        log(`${currentPlayer.icon} 嘗試擲雙骰離開污染監獄...`, 'event');
    }

    rollDiceBtn.disabled = true;
    playSound('dice');

    if (!dice1 || !dice2) {
        console.error("擲骰子錯誤：骰子元素未初始化。");
        rollDiceBtn.disabled = false; 
        return;
    }

    const ANIMATION_DURATION = 2200;
    const LOCK_DELAY = 300; 

    const d1_val = dice1.throw(null, ANIMATION_DURATION);
    const d2_val = dice2.throw(null, ANIMATION_DURATION);
    
    await new Promise(resolve => setTimeout(resolve, ANIMATION_DURATION + LOCK_DELAY));
    
    dice1.lockVisuals();
    dice2.lockVisuals();
    
    await new Promise(resolve => setTimeout(resolve, 50)); 

    const totalMove = d1_val + d2_val;
    const isDouble = (d1_val === d2_val);

    log(`${currentPlayer.icon} 擲出 ${d1_val} 和 ${d2_val}，總和 **${totalMove}** 步${isDouble ? ' (雙骰!)' : ''}`, 'roll');

    if (currentPlayer.isJailed) {
        handleJailRoll(isDouble, totalMove);
    } else {
        handleNormalRoll(isDouble, totalMove);
    }
}

function handleJailRoll(isDouble, totalMove) {
    const currentPlayer = players[currentPlayerIndex];

    if (isDouble) {
        currentPlayer.isJailed = false;
        currentPlayer.jailTurns = 0;
        log(`✅ 雙骰 ${totalMove}！${currentPlayer.icon} 離開污染監獄！`, 'event-good');
        playSound('eco');
        movePlayer(totalMove, true);
    } else {
        currentPlayer.jailTurns--;
        log(`❌ 未擲出雙骰。剩餘 ${currentPlayer.jailTurns} 回合。`, 'event-bad');
        if (currentPlayer.jailTurns === 0) {
            currentPlayer.money -= 5000;
            currentPlayer.isJailed = false;
            log(`🚫 滿 3 回合，強制支付 $5000 罰款離開監獄。`, 'jail');
            playSound('lose');
            showFloatingText("-$5000", "red", document.getElementById(`space-${currentPlayer.position}`));
            movePlayer(totalMove, true);
        } else {
            endTurnBtn.classList.remove('hidden'); 
        }
    }
    updateGameDisplay();
}

/**
 * 修正後的 handleNormalRoll
 * 確保非雙骰時才重置 doubleCount
 */
function handleNormalRoll(isDouble, totalMove) {
    const currentPlayer = players[currentPlayerIndex];
    if (!currentPlayer) return;

    if (isDouble) {
        doubleCount++;
    } else {
        doubleCount = 0; // 非雙骰時重置
    }

    if (doubleCount === 3) {
        log(`💣 3 次雙骰！${currentPlayer.icon} 因「碳排超標」被送入污染監獄！`, 'jail');
        doubleCount = 0;
        goToJail();
        return;
    }

    movePlayer(totalMove);
}

async function movePlayer(steps, skipPassGoCheck = false) {
    const currentPlayer = players[currentPlayerIndex];
    if (!currentPlayer) return;
    const currentTileEl = document.getElementById(`space-${currentPlayer.position}`);

    for (let i = 0; i < steps; i++) {
        currentPlayer.position = (currentPlayer.position + 1) % board.length;
        renderPawns();

        if (!skipPassGoCheck && currentPlayer.position === 0) {
            log(`🏁 經過 **起點 (GO)**，獲得 $${GO_BONUS.toLocaleString()} 永續獎金與 ${GO_ECO_BONUS} 環保分！`, 'event-good');
            currentPlayer.money += GO_BONUS;
            currentPlayer.sustainability = Math.min(MAX_SUSTAIN, currentPlayer.sustainability + GO_ECO_BONUS);
            playSound('coin');
            const startTile = document.getElementById('space-0');
            if (startTile) {
                 showFloatingText(`+$${GO_BONUS}`, 'gold', startTile);
                 showFloatingText(`+${GO_ECO_BONUS}S`, 'var(--color-eco)', startTile);
            }
            renderPlayerInfo();
        }
        await new Promise(resolve => setTimeout(resolve, 300));
    }

    const currentTile = board[currentPlayer.position];
    if (currentTile) {
        log(`${currentPlayer.icon} 移動到地塊 ${currentPlayer.position}: **${currentTile.name}**`, 'event-good');
        updateGameDisplay();
        handleSpaceAction(currentPlayer.position);
    } else {
        console.error(`移動錯誤：找不到地塊 ID ${currentPlayer.position}`);
        checkDoubleRollAndProceed();
    }
}

function handleSpaceAction(spaceId) {
    const space = board[spaceId];
    const currentPlayer = players[currentPlayerIndex];
    if (!space || !currentPlayer) return; 

    rollDiceBtn.classList.add('hidden');
    actionBtn.classList.add('hidden');
    endTurnBtn.classList.add('hidden');

    let showEndTurnDefault = true; 

    switch (space.type) {
        case 'property':
        case 'investment':
            handleProperty(space, currentPlayer);
            showEndTurnDefault = false; 
            break;
        case 'tax':
        case 'fine':
            handleTaxOrFine(space, currentPlayer); 
            showEndTurnDefault = false;
            break;
        case 'corner':
            handleCorner(space, currentPlayer);
            if (space.action === 'go_to_jail') {
                 showEndTurnDefault = false; 
            }
            break;
        case 'quiz': 
            handleQuiz(); 
            showEndTurnDefault = false; 
            break;
        case 'decision': 
            handleDecision(currentPlayer);
            showEndTurnDefault = false; 
            break;
        case 'event_all': 
            handleAllPlayerEvent(space, currentPlayer);
            showEndTurnDefault = false; 
            break;
        case 'challenge': 
            openRecycleMatchGame(); // 使用新的連連看模組入口
            showEndTurnDefault = false; 
            break;
        case 'knowledge': 
            handleKnowledgeCard(currentPlayer);
            showEndTurnDefault = false;
            break;
        case 'random': 
            handleRandomEvent(currentPlayer);
            showEndTurnDefault = false;
            break;
        default:
            actionBtn.classList.add('hidden');
            break;
    }

    if (showEndTurnDefault) {
        actionBtn.classList.add('hidden');
        endTurnBtn.classList.remove('hidden');
    }
}

// ============================================================
// === 🚑 修復：handleProperty 與 buyProperty (已分離且邏輯正確) ===
// ============================================================

function handleProperty(space, player) {
    const tileEl = document.getElementById(`space-${space.id}`);

    // 情況 A: 沒人買 -> 開放購買
    if (space.owner === undefined || space.owner === -1) { 
        
        propertyActionModal.title.textContent = `投資機會：${space.name}`;
        propertyActionModal.desc.textContent = `購買此資產可獲得 ESG 影響力與未來租金收益。`;
        
        const sVal = space.sustainImpact || 0;
        const cVal = space.carbonImpact || 0;
        
        let statsHTML = '';
        if (sVal !== 0) statsHTML += `<span class="stat-pill eco">🌱 環保 ${sVal > 0 ? '+' : ''}${sVal}</span>`;
        if (cVal !== 0) statsHTML += `<span class="stat-pill carbon">🏭 碳排 ${cVal > 0 ? '+' : ''}${cVal}</span>`;

        propertyActionModal.impact.innerHTML = `
            <div class="price-tag">$${space.price.toLocaleString()}</div>
            <div class="stats-row">${statsHTML}</div>
            ${player.money < space.price ? '<p class="warning-text">⚠️ 資金不足</p>' : ''}
        `;

        propertyActionModal.btnBuy.innerHTML = `<span>💰 立即投資</span>`;
        propertyActionModal.btnBuy.onclick = () => {
            closeModal('property-action-modal', false); 
            buyProperty(space.id); 
            checkDoubleRollAndProceed(); 
        };
        
        // ... (Skip 按鈕邏輯不變) ...
        propertyActionModal.btnSkip.innerHTML = `<span>放棄</span>`;
        propertyActionModal.btnSkip.onclick = () => {
            closeModal('property-action-modal', false);
            checkDoubleRollAndProceed();
        };

        // 資金檢查
        if (player.money < space.price) {
            propertyActionModal.btnBuy.disabled = true;
            propertyActionModal.btnBuy.classList.add('disabled');
        } else {
            propertyActionModal.btnBuy.disabled = false;
            propertyActionModal.btnBuy.classList.remove('disabled');
        }
        showModal('property-action-modal');

    } 
    // 情況 B: 是我自己的地 -> 開放升級 (Upgrade)
    else if (space.owner === player.id) {
        
        const upgradeCost = Math.round(space.price * 0.5); // 升級費是原價一半
        const currentLevel = space.level || 0;
        
        // 最高升到 3 級
        if (currentLevel >= 3) {
            log(`💪 你的 **${space.name}** 已經是頂級設施了！`, 'system');
            checkDoubleRollAndProceed();
            return;
        }

        propertyActionModal.title.textContent = `升級資產：${space.name}`;
        propertyActionModal.desc.textContent = `升級可提升 50% 租金收益與 ESG 效益！(目前 Lv.${currentLevel})`;
        
        propertyActionModal.impact.innerHTML = `
            <div class="price-tag">升級費 $${upgradeCost.toLocaleString()}</div>
            <p style="color:var(--color-primary); font-weight:bold;">🏗️ 租金將提升至 $${Math.round(space.rent * (1 + (currentLevel + 1)*0.5)).toLocaleString()}</p>
        `;

        propertyActionModal.btnBuy.innerHTML = `<span>⬆️ 確認升級 (Lv.${currentLevel+1})</span>`;
        propertyActionModal.btnBuy.onclick = () => {
            closeModal('property-action-modal', false); 
            upgradeProperty(space.id); // 呼叫新的升級函式
            checkDoubleRollAndProceed(); 
        };
        
        propertyActionModal.btnSkip.innerHTML = `<span>維持現狀</span>`;
        propertyActionModal.btnSkip.onclick = () => {
            closeModal('property-action-modal', false);
            checkDoubleRollAndProceed();
        };

        // 資金檢查
        if (player.money < upgradeCost) {
            propertyActionModal.btnBuy.disabled = true;
            propertyActionModal.btnBuy.classList.add('disabled');
            propertyActionModal.impact.innerHTML += '<p class="warning-text">⚠️ 資金不足</p>';
        } else {
            propertyActionModal.btnBuy.disabled = false;
            propertyActionModal.btnBuy.classList.remove('disabled');
        }
        showModal('property-action-modal');

    } 
    // 情況 C: 別人的地 -> 付房租
    else if (space.owner !== player.id) { 
        // ... (原本的支付租金邏輯，但按鈕要改成觸發 payRent) ...
        actionBtn.textContent = `支付租金`;
        actionBtn.onclick = () => payRent(space.id);
        actionBtn.classList.remove('hidden');
        actionBtn.disabled = false;
        endTurnBtn.classList.add('hidden'); 
    }
}

function buyProperty(spaceId) {
    const space = board[spaceId];
    const player = players[currentPlayerIndex];
    
    if (!space || !player || player.money < space.price) return;

    const tileEl = document.getElementById(`space-${spaceId}`);

    // 1. 記錄購買前的 SVI
    const oldSVI = calculateSVI(player);

    // 2. 交易執行
    player.money -= space.price;
    player.properties.push(spaceId);
    space.owner = player.id;
    showFloatingText(`-$${space.price}`, "red", tileEl, -20);

    // 3. 更新屬性
    const typeData = playerTypes[player.type];
    let sustainChange = Math.round((space.sustainImpact || 0) * typeData.sustainRate);
    let carbonChange = Math.round((space.carbonImpact || 0) * typeData.carbonRate);

    player.sustainability += sustainChange;
    player.carbon_debt = Math.max(0, player.carbon_debt + carbonChange);

    // 4. 記錄購買後的 SVI 並比較
    const newSVI = calculateSVI(player);
    const sviDiff = newSVI - oldSVI;
    
    let logMsg = `🎉 ${player.icon} 購入 **${space.name}**！`;
    
    // 智慧提示：告訴玩家這筆交易划不划算
    if (sviDiff > 0) {
        logMsg += ` (SVI 上升 📈 ${sviDiff}，優質投資！)`;
        playSound("eco");
        showFloatingText(`+${sustainChange} Eco`, "#2ecc71", tileEl, 0);
    } else {
        logMsg += ` (SVI 暫降 📉 ${Math.abs(sviDiff)}，以租金換取現金流！)`;
        playSound("coin");
    }
    
    if (carbonChange !== 0) {
        const color = carbonChange > 0 ? "#7f8c8d" : "#3498db";
        showFloatingText(`${carbonChange > 0 ? "+" : ""}${carbonChange} Carbon`, color, tileEl, 20);
    }

    log(logMsg, "invest");
    updateGameDisplay();
}

function upgradeProperty(spaceId) {
    const space = board[spaceId];
    const player = players[currentPlayerIndex];
    const upgradeCost = Math.round(space.price * 0.5);

    if (player.money < upgradeCost) return;

    // 1. 扣錢升級
    player.money -= upgradeCost;
    space.level = (space.level || 0) + 1; // 等級 +1

    // 2. 提升 SVI 數值 (升級也會增加環保能力)
    const sustainBonus = Math.round((space.sustainImpact || 0) * 0.5); 
    player.sustainability += sustainBonus;

    // 3. 視覺回饋
    const tileEl = document.getElementById(`space-${spaceId}`);
    showFloatingText(`-$${upgradeCost}`, "red", tileEl, -20);
    showFloatingText(`⬆️ Lv.${space.level}`, "gold", tileEl, 0);
    
    // 在格子名稱旁邊加星星或等級標示
    const nameEl = tileEl.querySelector('.tile-name');
    // 簡單用星星表示等級
    let stars = "⭐".repeat(space.level);
    // 這裡需要一點技巧來更新顯示，最簡單是重新 renderBoardState 或者直接改 innerHTML
    // 為了簡單，我們讓 updateGameDisplay 處理，但我們需要修改 renderBoardState 讓它顯示等級
    
    playSound('upgrade'); // 如果你有這個音效，或者用 'coin'
    log(`🏗️ ${player.icon} 將 **${space.name}** 升級至 Lv.${space.level}！租金與影響力大幅提升。`, 'invest');
    
    updateGameDisplay();
}

// 輔助函式：檢查玩家是否擁有該顏色的所有地產
function ownsAllColorGroup(player, color) {
    if (!color) return false;
    // 找出地圖上所有該顏色的地
    const groupProps = board.filter(b => b.colorGroup === color);
    // 檢查是否全部都是這位玩家擁有的
    return groupProps.every(p => p.owner === player.id);
}

function payRent(spaceId) {
    const space = board[spaceId];
    const player = players[currentPlayerIndex];
    
    if (!space || !player || !players[space.owner]) {
        checkDoubleRollAndProceed();
        return;
    }

    const owner = players[space.owner];
    const tileEl = document.getElementById(`space-${space.id}`);
    
    // --- 1. 計算基礎租金 ---
    let rent = space.rent;
    let multiplierMsg = "";

    // --- 2. 檢查「同色壟斷」加成 (Monopoly Bonus) ---
    if (space.colorGroup && ownsAllColorGroup(owner, space.colorGroup)) {
        rent *= 2; // 租金翻倍！
        multiplierMsg = " (🔥同色壟斷 x2)";
    }

    // --- 3. 檢查「建築等級」加成 (如果有升級系統) ---
    // 假設 space.level 預設是 0，每升一級租金 +50%
    const level = space.level || 0;
    if (level > 0) {
        const levelMultiplier = 1 + (level * 0.5); // Lv1=1.5倍, Lv2=2倍...
        rent = Math.round(rent * levelMultiplier);
        multiplierMsg += ` (🏗️Lv${level}設施)`;
    }

    // 角色技能加成 (社會企業家)
    if (owner.type === 'shark') {
        rent = Math.round(rent * playerTypes.shark.rentMultiplier);
    }

    // --- 4. 執行交易 ---
    // 如果玩家錢不夠，就破產 (這裡簡化為扣到負數)
    player.money -= rent;
    owner.money += rent;

    // --- 5. 視覺回饋 ---
    showFloatingText(`-$${rent}`, "red", tileEl, -20); 
    showFloatingText(`+$${rent}`, "gold", document.getElementById(`pawn-${space.owner}`), -40); 

    // Log 加上加成提示，讓玩家知道為什麼這麼貴
    log(`💸 ${player.icon} 踩到 **${space.name}**${multiplierMsg}！支付租金 **$${rent.toLocaleString()}**。`, 'event-bad');
    
    playSound('lose');
    updateGameDisplay();
    
    actionBtn.classList.add('hidden');
    checkDoubleRollAndProceed();
}

function handleTaxOrFine(space, player) {
    const cost = space.cost || 0;
    const carbonImpact = space.carbonImpact || 0;
    const tileEl = document.getElementById(`space-${space.id}`);

    player.money -= cost;
    player.carbon_debt = Math.min(MAX_CARBON, Math.max(0, player.carbon_debt + carbonImpact));
    showFloatingText(`-$${cost}`, "red", tileEl);
    if (carbonImpact > 0) showFloatingText(`+${carbonImpact}C`, 'var(--color-accent)', tileEl);

    log(`💰 支付 **${space.name}** $${(cost / 1000).toFixed(0)}K 費用。${carbonImpact > 0 ? `碳排 ⬆️ ${carbonImpact}。` : ''}`, 'event-bad');
    playSound('lose');

    updateGameDisplay();
    actionBtn.classList.add('hidden');
    checkDoubleRollAndProceed();
}

function handleCorner(space, player) {
    actionBtn.classList.add('hidden');
    endTurnBtn.classList.remove('hidden'); 
    
    const tileEl = document.getElementById(`space-${player.position}`);

    switch (space.action) {
        case 'start':
            // 起點的邏輯在 movePlayer 裡處理過了，這裡只是再次確認
            log(`🏁 回到 **${space.name}**。`, 'event-good');
            break;

        case 'rest':
            // === ✨ 改良版：反思休息區 (跳出視窗 + 音樂) ===
            
            // 1. 先隱藏結束回合按鈕 (強制玩家看卡片)
            endTurnBtn.classList.add('hidden'); 
            
            const reduceCarbon = 10; // 設定減少的量
            const restModalDesc = document.getElementById('rest-modal-desc');
            const restEffectDisplay = document.getElementById('rest-effect-display');
            
            // 2. 判斷玩家狀態並設定文字
            if (player.carbon_debt > 0) {
                const actualReduce = Math.min(player.carbon_debt, reduceCarbon);
                player.carbon_debt -= actualReduce;
                
                // 設定視窗內容
                restModalDesc.innerHTML = `${player.icon} 暫停腳步，重新審視碳足跡...<br>透過優化流程，減少了浪費。`;
                restEffectDisplay.innerHTML = `📉 碳排放減少：<span style="font-size: 1.5em;">${actualReduce}</span> tCO₂e`;
                
                // 紀錄 Log
                log(`🧘 ${player.icon} 在 **反思休息區** 減少了 ${actualReduce} 碳排！`, 'event-good');
                
                // 3. 播放音效 (這裡用 eco 音效，聽起來很像獲得能量)
                playSound('eco'); 
            } else {
                // 如果已經是 0 碳排
                restModalDesc.innerHTML = `${player.icon} 暫停腳步，享受片刻寧靜。<br>您的企業目前是淨零排放狀態，非常完美！`;
                restEffectDisplay.innerHTML = `✨ 狀態：<span style="color: #2e7d32;">最佳綠色企業</span>`;
                
                log(`🧘 ${player.icon} 在 **反思休息區** 享受寧靜 (無碳債)。`, 'event-good');
                
                // 播放輕鬆的音效 (這裡借用 coin 音效代表心情好，或者你可以維持 eco)
                playSound('coin'); 
            }
            
            // 4. 更新背後的介面數值
            updateGameDisplay();
            
            // 5. 打開我們剛剛做好的視窗
            showModal('rest-modal');
            break;

        case 'jail_space':
            log(`⛓️ 路過 **污染監獄** (只是探監，沒事)。`, 'system');
            break;
            
        case 'go_to_jail':
            goToJail();
            endTurnBtn.classList.remove('hidden'); 
            break;
    }
}

function goToJail() {
    const player = players[currentPlayerIndex];
    const space = board[30]; 
    if (!player || !space) return;

    if (space.cost) {
        player.money -= space.cost;
        log(`💸 ${player.icon} 支付 **碳中和檢查** 罰款 $${(space.cost / 1000).toFixed(0)}K。`, 'jail');
        showFloatingText(`-$${space.cost}`, "red", document.getElementById(`space-${player.position}`));
    }

    player.position = 20; 
    player.isJailed = true;
    player.jailTurns = 3;
    doubleCount = 0; 

    log(`🚨 ${player.icon} 被送入 **污染監獄** (地塊 20)！`, 'jail');
    playSound('jail');

    updateGameDisplay();

    endTurnBtn.classList.remove('hidden');
    actionBtn.classList.add('hidden');
    rollDiceBtn.classList.add('hidden');
}

function handleQuiz() {
    if (!quizModal.difficultySelect || !quizModal.questionArea) {
        console.error("Quiz Modal 元素未找到，請檢查 HTML ID 是否正確 (quiz-difficulty-select/quiz-question-area)");
        checkDoubleRollAndProceed();
        return;
    }

    document.getElementById('quiz-question-area').classList.add('hidden');
    document.getElementById('quiz-difficulty-select').classList.remove('hidden');
    
    quizModal.result.textContent = '';
    quizModal.confirmBtn.classList.add('hidden');

    const difficultyContainer = document.getElementById('quiz-difficulty-select');
    difficultyContainer.innerHTML = '<h4>選擇難度：</h4>';

    Object.keys(QUIZ_DIFFICULTIES).forEach(key => {
        const diff = QUIZ_DIFFICULTIES[key];
        const btn = document.createElement('button');
        btn.textContent = `${diff.name} (+${diff.ecoBonus} Eco${diff.penaltyOnWrong ? `, 答錯 +${diff.carbonPenalty} 碳排` : ''})`;
        btn.onclick = () => startQuiz(key);
        difficultyContainer.appendChild(btn);
    });

    showModal('quiz-modal');
}

function startQuiz(difficulty) {
    currentQuizDifficulty = difficulty; 
    
    document.getElementById('quiz-difficulty-select').classList.add('hidden');
    document.getElementById('quiz-question-area').classList.remove('hidden');

    const player = players[currentPlayerIndex];
    
    // NEW: 根據難度過濾題目
    const filteredQuestions = quizQuestions.filter(q => q.difficulty === difficulty);
    // 如果該難度沒有題目 (安全措施)，則使用所有題目
    const pool = filteredQuestions.length > 0 ? filteredQuestions : quizQuestions;

    const question = pool[Math.floor(Math.random() * pool.length)];

    quizModal.question.textContent = question.q;
    quizModal.options.innerHTML = '';
    
    question.options.forEach(opt => {
        const btn = document.createElement('button');
        btn.className = 'quiz-option-btn';
        const optionText = opt.substring(opt.indexOf('.') + 1).trim(); 
        btn.textContent = optionText;
        btn.onclick = () => quizAnswer(opt.startsWith(question.correct), question);
        quizModal.options.appendChild(btn);
    });
}

function quizAnswer(isCorrect, question) {
    const player = players[currentPlayerIndex];
    if (!player) return;

    const difficultySettings = QUIZ_DIFFICULTIES[currentQuizDifficulty];
    const tileEl = document.getElementById(`space-${player.position}`);
    
    quizModal.options.querySelectorAll('button').forEach(btn => {
        btn.disabled = true;
        const correctOptionText = question.options.find(o => o.startsWith(question.correct)).substring(question.options.find(o => o.startsWith(question.correct)).indexOf('.') + 1).trim();
        if (btn.textContent === correctOptionText) {
             btn.classList.add('correct');
        } else {
             btn.classList.add('wrong');
        }
    });

    if (isCorrect) {
        player.sustainability = Math.min(MAX_SUSTAIN, Math.max(0, player.sustainability + difficultySettings.ecoBonus));
        player.money += difficultySettings.moneyBonus;
        
        quizModal.result.innerHTML = `✅ 答對了！ ${question.explain}<br>獎勵：環保分 **+${difficultySettings.ecoBonus}**, 金錢 **+$${difficultySettings.moneyBonus.toLocaleString()}**`;
        quizModal.result.className = 'quiz-result-correct';
        log(`💡 ${player.icon} 回答正確！環保分 +${difficultySettings.ecoBonus}`, 'event-good');
        playSound('eco');
        showFloatingText(`+${difficultySettings.ecoBonus}S`, 'var(--color-eco)', tileEl);
        if (difficultySettings.moneyBonus > 0) playSound('coin'); showFloatingText(`+$${difficultySettings.moneyBonus}`, 'green', tileEl);
    } else {
        let penaltyText = '';
        if (difficultySettings.penaltyOnWrong) {
            player.carbon_debt = Math.min(MAX_CARBON, Math.max(0, player.carbon_debt + difficultySettings.carbonPenalty));
            penaltyText = `<br>懲罰：碳排 **+${difficultySettings.carbonPenalty}**`;
            playSound('lose');
            playSound('carbon');
            showFloatingText(`+${difficultySettings.carbonPenalty}C`, 'var(--color-accent)', tileEl);
        }
        quizModal.result.innerHTML = `❌ 答錯了！正確答案是 ${question.correct.substring(0,1)}。${penaltyText}`;
        quizModal.result.className = 'quiz-result-wrong';
        log(`💡 ${player.icon} 回答錯誤！${penaltyText}`, 'event-bad');
    }

    updateGameDisplay();
    quizModal.confirmBtn.classList.remove('hidden');
}


function handleDecision(player) {
    actionBtn.classList.add('hidden');
    endTurnBtn.classList.add('hidden'); 

    const decision = decisionEvents[Math.floor(Math.random() * decisionEvents.length)];

    decisionModal.title.textContent = decision.title;
    decisionModal.desc.textContent = decision.desc;
    decisionModal.btnA.innerHTML = decision.choiceA;
    decisionModal.btnB.innerHTML = decision.choiceB;

    decisionModal.btnA.onclick = () => handleDecisionChoice(true, decision);
    decisionModal.btnB.onclick = () => handleDecisionChoice(false, decision);

    showModal('decision-modal');
}

function handleDecisionChoice(isChoiceA, decision) {
    const player = players[currentPlayerIndex];
    if (!decision || !player) {
        closeModal('decision-modal', true);
        return;
    }

    const choice = isChoiceA ? decision.effectA : decision.effectB;
    const choiceText = isChoiceA ? "選項 A" : "選項 B";
    const tileEl = document.getElementById(`space-${player.position}`);
    
    player.money += choice.m;
    player.sustainability = Math.min(MAX_SUSTAIN, Math.max(0, player.sustainability + choice.e));
    player.carbon_debt = Math.min(MAX_CARBON, Math.max(0, player.carbon_debt + choice.c));

    log(`⚖️ ${player.icon} 做出「${choiceText}」決策。資金 ${choice.m>0?'+':''}${choice.m}, 環保分 ${choice.e>0?'+':''}${choice.e}, 碳排 ${choice.c>0?'+':''}${choice.c}`, choice.e > 0 || choice.c < 0 ? 'event-good' : (choice.c > 0 ? 'event-bad' : 'invest'));

    if (choice.m !== 0) showFloatingText(`${choice.m > 0 ? '+' : '-'}$${Math.abs(choice.m)}`, choice.m > 0 ? 'green' : 'red', tileEl);
    if (choice.e !== 0) showFloatingText(`${choice.e > 0 ? '+' : '-'}${Math.abs(choice.e)}S`, choice.e > 0 ? 'var(--color-eco)' : 'red', tileEl);
    if (choice.c !== 0) showFloatingText(`${choice.c > 0 ? '+' : '-'}${Math.abs(choice.c)}C`, choice.c > 0 ? 'var(--color-accent)' : 'var(--color-primary)', tileEl);

    if (choice.m > 0) playSound('coin');
    if (choice.m < 0) playSound('lose');
    if (choice.e > 0) playSound('eco');
    if (choice.c > 0) playSound('carbon');

    updateGameDisplay();
    closeModal('decision-modal', true); 
}

function handleAllPlayerEvent(space, player) {
    actionBtn.classList.add('hidden');
    endTurnBtn.classList.add('hidden'); 

    const event = allPlayerEvents[Math.floor(Math.random() * allPlayerEvents.length)];

    log(`🌍 **社會事件觸發：${event.title}**`, 'turn');

    players.forEach(p => {
        p.money += event.effect.m;
        p.sustainability = Math.min(MAX_SUSTAIN, Math.max(0, p.sustainability + event.effect.e));
        p.carbon_debt = Math.min(MAX_CARBON, Math.max(0, p.carbon_debt + event.effect.c));
        
        const pTileEl = document.getElementById(`space-${p.position}`);
        if (event.effect.m !== 0) showFloatingText(`${event.effect.m > 0 ? '+' : '-'}$${Math.abs(event.effect.m)}`, event.effect.m > 0 ? 'green' : 'red', pTileEl);
        if (event.effect.e !== 0) showFloatingText(`${event.effect.e > 0 ? '+' : '-'}${Math.abs(event.effect.e)}S`, event.effect.e > 0 ? 'var(--color-eco)' : 'red', pTileEl);
        if (event.effect.c !== 0) showFloatingText(`${event.effect.c > 0 ? '+' : '-'}${Math.abs(event.effect.c)}C`, event.effect.c > 0 ? 'var(--color-accent)' : 'var(--color-primary)', pTileEl);
    });
    
    if (event.effect.m > 0) playSound('coin');
    if (event.effect.m < 0) playSound('lose');
    if (event.effect.e > 0) playSound('eco');
    if (event.effect.c > 0) playSound('carbon');

    log(event.logMsg, event.effect.c > 0 ? 'event-bad' : 'event-good');

    allPlayerEventModal.title.textContent = event.title;
    allPlayerEventModal.desc.textContent = event.desc + ` (${event.logMsg})`;

    updateGameDisplay();
    showModal('all-player-event-modal');
}

function handleKnowledgeCard(player) {
    actionBtn.classList.add('hidden');
    endTurnBtn.classList.add('hidden'); 
    rollDiceBtn.classList.add('hidden');
    
    openKnowledgeModalForGame({
        onClose: (rewardGiven) => {
            // Modal 關閉後的邏輯
            const tileEl = document.getElementById(`space-${player.position}`);
            
            if (rewardGiven) {
                const bonus = 10; // 設定獎勵分數
                
                // 更新玩家數據
                player.sustainability = Math.min(MAX_SUSTAIN, player.sustainability + bonus);
                
                // 播放音效與顯示特效
                playSound('eco');
                log(`📗 ${player.icon} 閱讀知識卡，獲得獎勵：+${bonus} 環保分`, 'event-good');
                showFloatingText(`+${bonus}S`, 'var(--color-eco)', tileEl);
            } else {
                log(`📗 ${player.icon} 閱讀了知識卡。`, 'system');
            }

            // 更新畫面
            updateGameDisplay();

            // 3. 重要：顯示「結束回合」按鈕，讓遊戲繼續
            endTurnBtn.classList.remove('hidden');
        }
    });
}

function handleRandomEvent(player) {
    actionBtn.classList.add('hidden');
    endTurnBtn.classList.add('hidden'); 
    
    const event = randomEvents[Math.floor(Math.random() * randomEvents.length)];
    const tileEl = document.getElementById(`space-${player.position}`);
    const isGood = event.type === 'good';
    
    randomEventModal.card.classList.remove('card-flip-animation', 'card-good', 'card-bad');
    randomEventModal.title.textContent = '抽取事件卡...';
    randomEventModal.desc.textContent = '請點擊卡片翻開';
    randomEventModal.effect.innerHTML = '';
    randomEventModal.confirmBtn.classList.add('hidden');
    
    randomEventModal.card.onclick = null;

    showModal('random-event-modal');
    
    randomEventModal.card.onclick = () => {
        if (randomEventModal.card.classList.contains('card-flip-animation')) return; 
        
        playSound('card');
        randomEventModal.card.classList.add('card-flip-animation');
        randomEventModal.card.classList.add(isGood ? 'card-good' : 'card-bad');

        setTimeout(() => {
            randomEventModal.title.textContent = `${isGood ? '🎉' : '⚠️'} ${event.name}`;
            randomEventModal.desc.textContent = event.logMsg;
            
            player.money += event.effect.m;
            player.sustainability = Math.min(MAX_SUSTAIN, Math.max(0, player.sustainability + event.effect.e));
            player.carbon_debt = Math.min(MAX_CARBON, Math.max(0, player.carbon_debt + event.effect.c));

            let effectText = [];
            if (event.effect.m !== 0) { 
                effectText.push(`💰 金錢: ${event.effect.m > 0 ? '+' : ''}$${event.effect.m}`);
                showFloatingText(`${event.effect.m > 0 ? '+' : '-'}$${Math.abs(event.effect.m)}`, event.effect.m > 0 ? 'green' : 'red', tileEl);
                if (event.effect.m > 0) playSound('coin'); else playSound('lose');
            }
            if (event.effect.e !== 0) {
                effectText.push(`🌱 環保分: ${event.effect.e > 0 ? '+' : ''}${event.effect.e}`);
                showFloatingText(`${event.effect.e > 0 ? '+' : '-'}${Math.abs(event.effect.e)}S`, event.effect.e > 0 ? 'var(--color-eco)' : 'red', tileEl);
                if (event.effect.e > 0) playSound('eco');
            }
            if (event.effect.c !== 0) {
                effectText.push(`🏭 碳排: ${event.effect.c > 0 ? '+' : ''}${event.effect.c}`);
                showFloatingText(`${event.effect.c > 0 ? '+' : '-'}${Math.abs(event.effect.c)}C`, event.effect.c > 0 ? 'var(--color-accent)' : 'var(--color-primary)', tileEl);
                if (event.effect.c > 0) playSound('carbon');
            }
            
            randomEventModal.effect.innerHTML = effectText.join('<br>');
            log(`${isGood ? '🎉' : '⚠️'} ${player.icon} 抽到 **${event.name}**。${event.logMsg}`, isGood ? 'event-good' : 'event-bad');

            updateGameDisplay();
            randomEventModal.confirmBtn.classList.remove('hidden');
        }, 1000); 
    };
}


/**
 * 修正後的 checkDoubleRollAndProceed
 * 確保雙骰時不重置 doubleCount
 */
function checkDoubleRollAndProceed() {
    const currentPlayer = players[currentPlayerIndex];

    if (currentPlayer && doubleCount > 0 && !currentPlayer.isJailed) {
        log(`🔁 ${currentPlayer.icon} 因雙骰獲得額外回合！請再擲一次。`, 'system');
        rollDiceBtn.textContent = '再次擲骰 🎲';
        rollDiceBtn.classList.remove('hidden');
        rollDiceBtn.disabled = false;
        actionBtn.classList.add('hidden');
        endTurnBtn.classList.add('hidden');
        // doubleCount 不重置，留給下次擲骰檢查是否達到 3 次
    } else {
        doubleCount = 0; // 非雙骰或額外回合結束，重置雙骰計數
        proceedToNextPlayer();
    }
}


function proceedToNextPlayer() {
    rollDiceBtn.classList.add('hidden');
    actionBtn.classList.add('hidden');
    endTurnBtn.classList.add('hidden');

    currentPlayerIndex = (currentPlayerIndex + 1) % players.length;

    if (currentPlayerIndex === 0) {
        currentTurn++;
        log(`--- **第 ${currentTurn} 回合** 永續競爭開始 ---`, 'turn');
        if (checkGameEnd()) return;
    }

    const activePlayers = players.filter(p => p.money > -5000); 
    if (activePlayers.length < players.length) {
        const currentIdBeforeFilter = players[currentPlayerIndex]?.id; 
        players = activePlayers; 
        log(`[系統] 有玩家因負債過高而破產了！`, 'system');

        if (players.length < 2) {
             checkGameEnd();
             return;
        }

        let nextPlayerFound = false;
        for (let i = 0; i < players.length; i++) {
             if (players[i].id >= currentIdBeforeFilter) {
                 currentPlayerIndex = i;
                 nextPlayerFound = true;
                 break;
             }
        }
        if (!nextPlayerFound) {
             currentPlayerIndex = 0;
        }
    }

    if (players.length < 2 && currentTurn > 1) {
        checkGameEnd();
        return;
    }

    if (currentPlayerIndex >= players.length) {
         currentPlayerIndex = 0;
    }

    const nextPlayer = players[currentPlayerIndex];
    if (nextPlayer) {
        log(`--- 輪到 ${nextPlayer.icon} ${nextPlayer.name} ---`, 'system');
        updateGameDisplay();

        if (nextPlayer.isJailed) {
             log(`${nextPlayer.icon} 在污染監獄中，請嘗試擲骰或等待。`, 'jail');
             rollDiceBtn.textContent = '嘗試擲骰離開'; 
             rollDiceBtn.disabled = false;
             rollDiceBtn.classList.remove('hidden');
             endTurnBtn.classList.remove('hidden'); 
        } else {
             rollDiceBtn.textContent = '擲骰子 🎲'; 
             rollDiceBtn.disabled = false;
             rollDiceBtn.classList.remove('hidden');
        }
    } else {
        console.error("結束回合錯誤：找不到有效玩家");
        endGame("找不到有效玩家");
    }
}


function checkGameEnd() {
    if (!gameInProgress) return true;

    if (currentTurn > MAX_TURNS) {
        endGame('回合數結束');
        return true;
    }
    if (players.length < 2 && currentTurn > 1) {
         endGame('只剩一名玩家');
         return true;
    }
    return false;
}

function endGame(reason) {
    if (!gameInProgress) return; 
    gameInProgress = false; 

    log(`--- **遊戲結束**：${reason} ---`, 'system');
    playSound('win');

    if (!players || players.length === 0) {
        console.error("遊戲結束錯誤：找不到玩家資料");
        document.getElementById('winner-name').textContent = `遊戲結束！`;
        document.getElementById('winner-score').textContent = `原因：${reason}`;
        document.getElementById('final-ranking').innerHTML = '';
        showModal('win-modal');
        return;
    }

    players.forEach((p) => {
        p.svi = calculateSVI(p); 
        log(`${p.icon} ${p.name} - 最終 SVI: ${p.svi}`, "system");
    });

    players.sort((a, b) => {
        if (a.svi !== b.svi) {
            return b.svi - a.svi;
        } else {
            return a.carbon_debt - b.carbon_debt; 
        }
    });

    const winner = players[0];

    document.getElementById('winner-name').textContent = `🏆 ESG 冠軍是 ${winner.icon} ${winner.name}！`;
    document.getElementById('winner-score').textContent = `最終 SVI 指數：${winner.svi}`;

    const rankingEl = document.getElementById('final-ranking');
    rankingEl.innerHTML = '<h4>最終排名：</h4>';
    players.forEach((p, index) => {
        rankingEl.innerHTML += `
            <div class="rank-item">
                <span><b>第 ${index + 1} 名</b> ${p.icon} ${p.name}</span>
                <span class="svi-score">SVI: ${p.svi}</span>
                <span>(🏭 ${p.carbon_debt})</span>
            </div>
        `;
    });

    showModal('win-modal');
    startFireworks();
}


// =======================================
// === NEW: 回收連連看遊戲邏輯 (模組化整合) ===
// =======================================

/**
 * 輔助函式：取得回收連連看 Modal 的核心元素
 */
function getRecycleElements() {
    return {
        imagesCol: document.querySelector('#match-game-area .images-column'),
        labelsCol: document.querySelector('#match-game-area .labels-column'),
        result: document.getElementById('match-result'),
        canvas: document.getElementById('match-lines'),
        gameArea: document.getElementById('match-game-area'),
        modalEl: document.getElementById('recycle-match-modal')
    };
}

// 將您提供的單一檔案邏輯封裝在此模組中
let RecycleMatchModule = (function() {
    // 內部狀態變數
    let currentItems = [];
    let links = []; // {left: index, right: originalIndex, isCorrect: boolean, checked: boolean, path: coords}
    let selectedLeft = null;
    let isDragging = false;
    let ctx, canvas, imagesCol, labelsCol, resultEl, gameArea;
    const MATCH_PAIRS_COUNT = 4;
    
    // 獨立的回收項目數據 (避免依賴主文件的 RECYCLE_ITEMS_DATA)
    // 整合自您的連連看程式碼
    const RECYCLE_ITEMS_DATA_MODULE = [
        { img: "https://images.unsplash.com/photo-1470790376778-a9fbc86d70e2?auto=format&fit=crop&q=60&w=900", type: "紙類" },
        { img: "https://images.unsplash.com/photo-1597348989645-46b190ce4918?auto=format&fit=crop&q=60&w=800", type: "塑膠類" },
        { img: "https://images.unsplash.com/photo-1687472238512-ccbfd3fa9238?auto=format&fit=crop&q=60&w=900", type: "玻璃類" },
        { img: "https://images.unsplash.com/photo-1654781639631-9ed8b0168ea1?auto=format&fit=crop&q=60&w=900", type: "金屬類" },
        { img: "https://images.unsplash.com/photo-1576834975354-ee694be1f0d1?auto=format&fit=crop&q=60&w=900", type: "電池" },
        { img: "https://images.unsplash.com/photo-1560164959-216ab1ebb716?auto=format&fit=crop&q=60&w=800", type: "電子電器" },
        { img: "https://media.istockphoto.com/id/2151976100/photo/banana-on-a-white-background.webp?a=1&s=612x612&w=0&k=20&c=5xD_xXAeAKiVrql3HdHWWYTb3-ud9I6Cs5LaM0EHP-g=", type: "廚餘" }
    ]; 


    /**
     * 檢查點是否在線段附近 (來自您的原始程式碼)
     */
    function isPointNearLine(px, py, x1, y1, x2, y2, threshold) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const lengthSq = dx * dx + dy * dy;
        let t = ((px - x1) * dx + (py - y1) * dy) / lengthSq;
        t = Math.max(0, Math.min(1, t));
        const closestX = x1 + t * dx;
        const closestY = y1 + t * dy;
        const dist = Math.hypot(px - closestX, py - closestY);
        return dist <= threshold;
    }

    /**
     * 處理點擊右側標籤 (來自您的原始程式碼)
     */
    function selectRight(originalIndex) {
        if (selectedLeft === null) return;
        
        if (links.some(l => l.checked)) return;

        // 1. 刪除所有與當前選中元素相關的舊連線 (強制一對一)
        links = links.filter(l => l.left !== selectedLeft);
        links = links.filter(l => l.right !== originalIndex);

        // 2. 建立新連線
        links.push({ left: selectedLeft, right: originalIndex, isCorrect: false, checked: false });

        selectedLeft = null;
        isDragging = false;

        // 視覺更新
        Array.from(imagesCol.children).forEach(img => img.classList.remove('selected'));
        drawAllLinks();

        document.getElementById('complete-btn').style.display = links.length >= MATCH_PAIRS_COUNT ? 'inline-block' : 'none';
    }


    /**
     * 處理點擊左側圖片 (來自您的原始程式碼)
     */
    function selectLeft(index) {
        if (links.some(l => l.checked)) return;

        // 允許取消選中
        if (selectedLeft === index) {
            selectedLeft = null;
        } else {
            selectedLeft = index;
        }

        isDragging = selectedLeft !== null;
        Array.from(imagesCol.children).forEach((img, i) => img.classList.toggle('selected', i === selectedLeft));
        drawAllLinks();
    }

    /**
     * 繪製所有已建立的連線 (修正邏輯：錯誤答案的線條維持原色，只新增紅線提示)
     */
    function drawAllLinks() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        const canvasRect = canvas.getBoundingClientRect();

        links.forEach(l => {
            const leftEl = imagesCol.children[l.left];
            const rightEl = Array.from(labelsCol.children).find(div => parseInt(div.dataset.originalIndex) === l.right);

            if (!leftEl || !rightEl) return;

            const leftRect = leftEl.getBoundingClientRect();
            const rightRect = rightEl.getBoundingClientRect();

            // 使用 Canvas 相對座標
            const startX = leftRect.right - canvasRect.left;
            const startY = leftRect.top + leftRect.height / 2 - canvasRect.top;
            const endX = rightRect.left - canvasRect.left;
            const endY = rightRect.top + rightRect.height / 2 - canvasRect.top;

            ctx.beginPath();
            ctx.moveTo(startX, startY);
            ctx.lineTo(endX, endY);
            
            // 繪製玩家連線 (維持深綠色)
            ctx.strokeStyle = '#0B6E4F'; 
            ctx.lineWidth = 4;
            ctx.setLineDash([]);
            ctx.stroke();

            // 儲存連線座標供點擊刪除使用
            l.path = { x1: startX, y1: startY, x2: endX, y2: endY };
            
            // 修正邏輯：如果已檢查且答案錯誤，則繪製紅線正解
            if (l.checked && !l.isCorrect) {
                // 找出正確的右側元素 (Correct Answer Pointer)
                const leftItemType = currentItems[l.left].type;
                const correctRightIndex = RECYCLE_ITEMS_DATA_MODULE.findIndex(item => item.type === leftItemType); 
                const correctRightEl = Array.from(labelsCol.children).find(div => parseInt(div.dataset.originalIndex) === correctRightIndex);

                if (correctRightEl) {
                    const correctRect = correctRightEl.getBoundingClientRect();
                    const correctEndX = correctRect.left - canvasRect.left;
                    const correctEndY = correctRect.top + correctRect.height / 2 - canvasRect.top;

                    ctx.beginPath();
                    ctx.moveTo(startX, startY); 
                    ctx.lineTo(correctEndX, correctEndY);
                    ctx.strokeStyle = '#ff6347'; // 紅色
                    ctx.lineWidth = 3;
                    ctx.setLineDash([5, 5]); // 虛線
                    ctx.stroke();
                    ctx.setLineDash([]); // 重置線條樣式
                }
            }
        });
        
        // 繪製臨時線 (來自您的原始程式碼)
        if(isDragging && selectedLeft !== null) {
             const leftEl = imagesCol.children[selectedLeft];
             if(!leftEl) return;
             
             // 確保 mouseX_module 和 mouseY_module 存在 (在 initialize 中綁定)
             const mouseX = window.mouseX_module; 
             const mouseY = window.mouseY_module;

             const leftRect = leftEl.getBoundingClientRect();
             const startX = leftRect.right - canvasRect.left;
             const startY = leftRect.top + leftRect.height / 2 - canvasRect.top;

             ctx.beginPath();
             ctx.moveTo(startX, startY);
             ctx.lineTo(mouseX, mouseY);
             ctx.strokeStyle = '#0B6E4F';
             ctx.lineWidth = 2;
             ctx.setLineDash([5, 5]);
             ctx.stroke();
             ctx.setLineDash([]);
        }

    }

    /**
     * 繪製臨時線 (更新全域座標) (來自您的原始程式碼)
     */
    function drawTemporaryLine(e) {
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        window.mouseX_module = e.clientX - rect.left;
        window.mouseY_module = e.clientY - rect.top;
        if(isDragging) drawAllLinks(); 
    }

    /**
     * 點擊線條刪除 (來自您的原始程式碼)
     */
    function clickLineToDelete(e) {
        if (links.some(l => l.checked)) return; // 檢查後不允許刪除

        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        for (let i = links.length - 1; i >= 0; i--) {
            const l = links[i];
            if (isPointNearLine(x, y, l.path.x1, l.path.y1, l.path.x2, l.path.y2, 10)) { 
                playSound('lose');
                links.splice(i, 1);
                drawAllLinks();
                document.getElementById('complete-btn').style.display = links.length >= MATCH_PAIRS_COUNT ? 'inline-block' : 'none';
                break;
            }
        }
    }

    /**
     * 調整 Canvas 尺寸
     */
    function resizeCanvas() {
        if (!gameArea) return;
        canvas.width = gameArea.offsetWidth;
        canvas.height = gameArea.offsetHeight;
        drawAllLinks();
    }
    
    /**
     * 遊戲初始化 (綁定事件並渲染元素)
     */
    function initGame() {
        // 重置狀態
        links = []; selectedLeft = null; isDragging = false;
        
        // 顯示/隱藏元素 (與主邏輯同步)
        document.getElementById('game-intro').style.display = 'none';
        document.getElementById('start-btn').style.display = 'none';
        document.getElementById('match-game-area').style.display = 'flex';
        document.getElementById('complete-btn').style.display = 'none';
        document.getElementById('match-cancel-btn').style.display = 'inline-block';
        imagesCol.innerHTML = ''; labelsCol.innerHTML = ''; resultEl.textContent = '';
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // 隨機選擇 4 組項目 (來自您的原始程式碼)
        const shuffled = [...RECYCLE_ITEMS_DATA_MODULE].sort(() => 0.5 - Math.random());
        currentItems = shuffled.slice(0, MATCH_PAIRS_COUNT);

        // 渲染左側圖片 (來自您的原始程式碼)
        currentItems.forEach((item, index) => {
            const img = document.createElement('img');
            img.src = item.img;
            img.dataset.index = index;
            img.onclick = () => selectLeft(index);
            imagesCol.appendChild(img);
        });

        // 渲染右側標籤 (來自您的原始程式碼)
        const shuffledLabels = [...currentItems].sort(() => 0.5 - Math.random());
        shuffledLabels.forEach((item) => {
            const div = document.createElement('div');
            div.className = 'label-item';
            div.textContent = item.type;
            const originalIndex = RECYCLE_ITEMS_DATA_MODULE.findIndex(ci => ci.type === item.type);
            div.dataset.originalIndex = originalIndex; // 使用原始索引來追蹤
            div.onclick = () => selectRight(originalIndex);
            labelsCol.appendChild(div);
        });

        // ****** 關鍵修正：延遲呼叫 resizeCanvas ******
        // 確保 DOM 完成佈局計算後，Canvas 才能取得正確的父容器尺寸。
        setTimeout(resizeCanvas, 50); 
    }

    /**
     * 遊戲結束/檢查結果 (將結果傳遞給主邏輯)
     */
    function endGame() {
        if (links.length !== MATCH_PAIRS_COUNT) {
            resultEl.innerHTML = `<span style="color:var(--color-accent);">請完成所有 ${MATCH_PAIRS_COUNT} 組連線再提交！</span>`;
            playSound('lose');
            return;
        }
        
        // 禁用臨時線繪製
        isDragging = false;

        let correctCount = 0;
        // 檢查並標記結果
        links.forEach(l => {
             // 根據左側圖片的類型，與右側標籤對應的類型進行比較
            const leftItemType = currentItems[l.left].type;
            const rightItemType = RECYCLE_ITEMS_DATA_MODULE[l.right].type;

            if (leftItemType === rightItemType) {
                l.isCorrect = true;
                correctCount++;
            }
            l.checked = true; // 標記為已檢查
        });

        drawAllLinks(); // 重新繪製以顯示顏色結果和紅線提示 (深綠色 + 錯誤時紅線)

        // 禁用圖片和標籤的點擊
        Array.from(imagesCol.children).forEach(img => img.onclick = null);
        Array.from(labelsCol.children).forEach(div => div.onclick = null);

        // 呼叫主邏輯函式處理獎懲
        checkMatchResults(correctCount); 
    }
    
    // 模組初始化 (用於綁定 DOM)
    function initialize() {
        const els = getRecycleElements();
        canvas = els.canvas;
        ctx = canvas.getContext('2d');
        imagesCol = els.imagesCol;
        labelsCol = els.labelsCol;
        resultEl = els.result;
        gameArea = els.gameArea;

        // 綁定事件 (只綁定一次，在遊戲開始時)
        document.getElementById('start-btn').onclick = () => { playSound('click'); initGame(); };
        document.getElementById('complete-btn').onclick = endGame;
        canvas.addEventListener('click', clickLineToDelete);
        window.addEventListener('resize', resizeCanvas);
        window.addEventListener('mousemove', drawTemporaryLine);
    }


    return {
        initialize: initialize,
        initGame: initGame,
        resizeCanvas: resizeCanvas,
    };
})();

// =======================================
// === 遊戲主邏輯 Hook 函式 (主程式碼需呼叫) ===
// =======================================

/**
 * 挑戰格入口邏輯 (開啟連連看 Modal)
 */
function openRecycleMatchGame() {
    // 顯示介紹畫面
    document.getElementById('game-intro').style.display = 'block';
    document.getElementById('start-btn').style.display = 'inline-block';
    document.getElementById('match-game-area').style.display = 'none';
    document.getElementById('complete-btn').style.display = 'none';
    document.getElementById('match-cancel-btn').style.display = 'inline-block'; 
    document.getElementById('match-cancel-btn').onclick = () => closeRecycleMatch(false); // 綁定取消事件
    
    // 重置按鈕文字
    document.getElementById('complete-btn').textContent = '完成作答';
    

    
    showModal('recycle-match-modal');
}


// 檢查連線結果並給予獎勵 (從模組中獨立出來，以便存取玩家狀態)
function  checkMatchResults(correctCount) {
    const player = players[currentPlayerIndex];
    const { result } = recycleMatchModal; 
    const tileEl = document.getElementById(`space-${player.position}`);
    const modalEl = document.getElementById('recycle-match-modal');

    const totalPairs = 4;
    const isSuccess = correctCount === totalPairs;
    const rewardMoney = isSuccess ? 3000 : 0;
    const ecoBonus = isSuccess ? 50 : 0;
    const carbonPenalty = isSuccess ? 0 : 2000;
    
    if (isSuccess) {
        player.money += rewardMoney;
        player.sustainability = Math.min(MAX_SUSTAIN, Math.max(0, player.sustainability + ecoBonus));
        
        result.innerHTML = `🎉 **挑戰成功！** 答對 ${correctCount}/${totalPairs} 組。<br>獎勵：+$${rewardMoney.toLocaleString()}，Eco +${ecoBonus}！`;
        result.style.color = 'var(--color-eco)';
        playSound('eco');
        log(`♻️ ${player.icon} 成功完成回收分類！Eco +${ecoBonus}，+$${rewardMoney.toLocaleString()}`, 'event-good');
        showFloatingText(`+$${rewardMoney}`, 'green', tileEl);
        showFloatingText(`+${ecoBonus}S`, 'var(--color-eco)', tileEl);

    } else {
        player.money -= carbonPenalty;
        
        result.innerHTML = `❌ **挑戰失敗！** 答對 ${correctCount}/${totalPairs} 組。<br>懲罰：罰款 $${carbonPenalty.toLocaleString()}。<br><span style="color:var(--color-accent); font-weight:normal;">紅線為正確連線，繼續加油！</span>`;
        result.style.color = 'var(--color-accent)';
        playSound('lose');
        log(`♻️ ${player.icon} 回收分類錯誤！罰款 $${carbonPenalty.toLocaleString()}`, 'event-bad');
        showFloatingText(`-$${carbonPenalty}`, 'red', tileEl);
    }
    
    // 顯示最終確認按鈕
    const confirmBtn = modalEl.querySelector('#complete-btn');
    confirmBtn.textContent = '確認結果';
    confirmBtn.onclick = () => closeModal('recycle-match-modal', true); 
    confirmBtn.style.display = 'inline-block';

    document.getElementById('match-cancel-btn').style.display = 'none';
    
    updateGameDisplay();
}


/**
 * 關閉 Modal (isActionComplete 表示是否已完成挑戰)
 */
function closeRecycleMatch(isActionComplete) {
    const player = players[currentPlayerIndex];

    if (!isActionComplete && player) { 
        // 這是因為玩家點擊了「取消」按鈕 (罰款 $2000)
        player.money -= 2000;
        log(`🚫 ${player.icon} 取消回收分類挑戰，罰款 $2000。`, 'event-bad');
        showFloatingText(`-$2000`, 'red', document.getElementById(`space-${player.position}`));
        updateGameDisplay();
    }
    
    // 關閉 Modal 並推進回合
    closeModal('recycle-match-modal', true);
}


// =======================================
// === 啟動與事件監聽 (Initialization) ===
// =======================================

/**
 * 處理地塊點擊事件的函數
 */
function handleTileClick(e) {
    const target = e.target.closest('.tile');
    if (!target) {
        // 如果點擊到棋盤其他地方，關閉所有已開啟的框
        document.querySelectorAll('.tile.show-popover').forEach(t => t.classList.remove('show-popover'));
        return;
    }

    // 1. 關閉所有其他已開啟的框
    document.querySelectorAll('.tile.show-popover').forEach(t => {
        if (t !== target) {
            t.classList.remove('show-popover');
        }
    });

    // 2. 切換當前點擊地塊的解釋框狀態
    // 為了防止棋子點擊時觸發，確保只有地塊本身觸發
    if (e.target.closest('.pawn')) {
        // 如果點擊到棋子，則不觸發點擊解釋框 (但仍允許棋子移動時觸發)
        return;
    }
    
    target.classList.toggle('show-popover');
}

function initializeGameListeners() {
    // 確保 RecycleMatchModule 被初始化
    if (typeof RecycleMatchModule !== 'undefined' && RecycleMatchModule.initialize) {
        RecycleMatchModule.initialize();
    }
    
    if (gameBoardEl) {
        // 1.【點擊事件】切換顯示 (Click to Toggle)
        // 當玩家點擊格子時，打開解釋框
        gameBoardEl.addEventListener('click', (e) => {
            const target = e.target.closest('.tile');
            
            // 如果點到的不是格子，或者點到的是棋子，則忽略
            if (!target || e.target.closest('.pawn')) return;

            // 先關閉所有其他的提示框 (避免同時開好幾個)
            document.querySelectorAll('.tile.show-popover').forEach(t => {
                if (t !== target) t.classList.remove('show-popover');
            });

            // 切換當前格子的顯示狀態
            // 如果已經開著，點擊會關閉；如果關著，點擊會打開
            target.classList.toggle('show-popover');
        });

        // 2.【滑鼠離開事件】自動關閉 (Mouse Leave to Hide) - 改良版
        // 當滑鼠「真的」移出格子範圍時，自動關閉
        gameBoardEl.addEventListener('mouseout', (e) => {
            const target = e.target.closest('.tile');
            
            // 只有當目標是格子，且該格子目前是打開的狀態才處理
            if (target && target.classList.contains('show-popover')) {
                
                // 🌟 關鍵改良：檢查滑鼠要去的地方 (relatedTarget)
                // 如果滑鼠只是移動到格子內部的圖示(icon)或文字(p)上，
                // 瀏覽器也會觸發 mouseout，我們要過濾掉這種情況。
                // 只有當滑鼠「真的」去了格子以外的元素，才執行關閉。
                if (!target.contains(e.relatedTarget)) {
                    target.classList.remove('show-popover');
                }
            }
        });
    }
    
    // 3.【全域點擊】點擊空白處關閉
    document.addEventListener('click', (e) => {
        // 如果點擊的地方既不是格子，也不是彈出視窗(modal)
        if (!e.target.closest('.tile') && !e.target.closest('.modal')) { 
            document.querySelectorAll('.tile.show-popover').forEach(t => t.classList.remove('show-popover'));
        }
    });
}


window.onload = () => {
    try {
        // 預先初始化連連看模組 (綁定 Canvas 和滑鼠事件)
        RecycleMatchModule.initialize(); 
        
        // 初始化點擊監聽器
        initializeGameListeners();
        
        setTimeout(() => {
             // *** 修正點：載入完成後顯示 mainMenu-overlay (ID 已在 screens 中修正) ***
             showScreen('mainMenu'); 
        }, 1000);
    } catch (e) {
         console.error("初始化錯誤:", e);
    }
};

window.showScreen = showScreen;
window.startGame = startGame;
window.rollDice = rollDice;
window.endTurn = () => checkDoubleRollAndProceed(); 
window.startChallenge = openRecycleMatchGame; 
window.closeModal = closeModal;
window.selectCharacterType = selectCharacterType;
window.quizAnswer = quizAnswer;
window.handleDecisionChoice = handleDecisionChoice;
window.buyProperty = buyProperty; 

// 暴露連連看和問答函式給 HTML
window.startQuiz = startQuiz;
window.closeRecycleMatch = closeRecycleMatch;
window.initRecycleMatchGame = RecycleMatchModule.initGame;
window.showModal = showModal;
// =======================================
// === 流動背景動畫邏輯 (Blob Animation) ===
// =======================================

(function() {
    const MIN_SPEED = 0.2; // 稍微調慢一點，讓感覺更優雅
    const MAX_SPEED = 1.5;

    function randomNumber(min, max) {
        return Math.random() * (max - min) + min;
    }

    class Blob {
        constructor(el) {
            this.el = el;
            const boundingRect = this.el.getBoundingClientRect();
            this.size = boundingRect.width;
            
            // 隨機初始位置
            this.initialX = randomNumber(0, window.innerWidth - this.size);
            this.initialY = randomNumber(0, window.innerHeight - this.size);
            this.el.style.top = `${this.initialY}px`;
            this.el.style.left = `${this.initialX}px`;
            
            // 隨機速度與方向
            this.vx = randomNumber(MIN_SPEED, MAX_SPEED) * (Math.random() > 0.5 ? 1 : -1);
            this.vy = randomNumber(MIN_SPEED, MAX_SPEED) * (Math.random() > 0.5 ? 1 : -1);
            
            this.x = this.initialX;
            this.y = this.initialY;
        }

        update() {
            this.x += this.vx;
            this.y += this.vy;

            // 邊界檢查：碰到邊緣反彈
            if (this.x >= window.innerWidth - this.size / 2) { // 寬鬆邊界
                this.vx *= -1;
            }
            if (this.y >= window.innerHeight - this.size / 2) {
                this.vy *= -1;
            }
            if (this.x <= -this.size / 2) {
                this.vx *= -1;
            }
            if (this.y <= -this.size / 2) {
                this.vy *= -1;
            }

            // 更新位置
            this.el.style.transform = `translate(${this.x - this.initialX}px, ${this.y - this.initialY}px)`;
        }
    }

    function initBlobs() {
        const blobEls = document.querySelectorAll('.blob');
        // 確保有元素才執行
        if (blobEls.length === 0) return;

        const blobs = Array.from(blobEls).map((blobEl) => new Blob(blobEl));

        function update() {
            requestAnimationFrame(update);
            blobs.forEach((blob) => blob.update());
        }
        requestAnimationFrame(update);
    }

    // 啟動動畫
    initBlobs();
})();

// =======================================
// === 🎆 煙火特效引擎 (Fireworks Engine) ===
// =======================================

function startFireworks() {
    const canvas = document.getElementById('fireworks-canvas');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    let particles = [];
    
    function createParticle(x, y, color) {
        const particleCount = 30; // 爆炸粒子數量
        for (let i = 0; i < particleCount; i++) {
            particles.push({
                x: x,
                y: y,
                color: color,
                radius: Math.random() * 3 + 1,
                velocity: {
                    x: (Math.random() - 0.5) * 8, // 爆炸擴散範圍
                    y: (Math.random() - 0.5) * 8
                },
                alpha: 1, // 透明度
                decay: Math.random() * 0.015 + 0.005 // 消失速度
            });
        }
    }

    function animate() {
        // 產生拖尾效果 (不要完全清除畫布)
        ctx.fillStyle = 'rgba(0, 0, 0, 0.1)'; 
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        particles.forEach((p, index) => {
            if (p.alpha > 0) {
                ctx.save();
                ctx.globalAlpha = p.alpha;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
                ctx.fillStyle = p.color;
                ctx.fill();
                ctx.restore();

                // 更新物理狀態
                p.velocity.y += 0.05; // 重力
                p.x += p.velocity.x;
                p.y += p.velocity.y;
                p.alpha -= p.decay;
            } else {
                particles.splice(index, 1); // 移除消失的粒子
            }
        });

        // 隨機自動發射煙火
        if (Math.random() < 0.05) { // 調整這裡改變頻率
            const x = Math.random() * canvas.width;
            const y = Math.random() * (canvas.height / 2); // 只在上半部爆炸
            const colors = ['#FFD700', '#FF1493', '#00BFFF','#00FF7F','#FFFFFF','#FF4500'];
            const color = colors[Math.floor(Math.random() * colors.length)];
            createParticle(x, y, color);
        }

        requestAnimationFrame(animate);
    }
    
    animate();
    
    // 視窗大小改變時重置
    window.addEventListener('resize', () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    });
}