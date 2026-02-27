const WebSocket = require('ws');
const axios = require('axios');
const https = require('https');

// 설정 (BitMEX ETHUSD 1분봉)
const DISCORD_WEBHOOK_URL = 'https://discord.com/api/webhooks/1436745633393279186/riJcI6CVSTRyLhVebLZydXvhL6lYLxWjfoht7NX395CvXzwzlTb7-BFvKTIe1qZluNp9';
const DISCORD_USER_ID = '1436743780526067724';
const SYMBOL = 'ETHUSD';
const INTERVAL = '1m'; // BitMEX tradeBin1m
const BITMEX_API_URL = 'https://www.bitmex.com/api/v1/trade/bucketed';
const BITMEX_WS_URL = 'wss://ws.bitmex.com/realtime?subscribe=tradeBin1m:ETHUSD';

// 상태 관리
let candlestickData = [];
let lastProcessedStarSignalTime = null;
let lastCandleTime = null;
let lastProcessedFirstTriangleTime = null;
let afterShort = false;
let afterLong = false;
let seenFirstBear = false;
let seenFirstBull = false;

// True Range 계산
function calculateTR(high, low, prevClose) {
    return Math.max(
        high - low,
        Math.abs(high - prevClose),
        Math.abs(low - prevClose)
    );
}

// ATR 계산
function calculateATR(data, period = 21) {
    const atrValues = [];
    for (let i = 0; i < data.length; i++) {
        if (i === 0) {
            atrValues.push(data[i].high - data[i].low);
        } else {
            const tr = calculateTR(data[i].high, data[i].low, data[i - 1].close);
            if (i < period) {
                atrValues.push((atrValues[i - 1] * i + tr) / (i + 1));
            } else {
                atrValues.push((atrValues[i - 1] * (period - 1) + tr) / period);
            }
        }
    }
    return atrValues;
}

// VWMA 계산
function calculateVWMA(data, period = 100) {
    const vwmaValues = [];
    for (let i = 0; i < data.length; i++) {
        if (i < period - 1) {
            vwmaValues.push(null);
        } else {
            let sumPriceVolume = 0;
            let sumVolume = 0;
            for (let j = i - period + 1; j <= i; j++) {
                sumPriceVolume += data[j].close * data[j].volume;
                sumVolume += data[j].volume;
            }
            vwmaValues.push(sumVolume > 0 ? sumPriceVolume / sumVolume : null);
        }
    }
    return vwmaValues;
}

// ATR Trailing Stop 계산
function calculateATRTrailingStop(data, atrValues, nATRMultip = 6.3) {
    const trailingStops = [];
    let xATRTrailingStop = null;

    for (let i = 0; i < data.length; i++) {
        if (atrValues[i] === null || atrValues[i] === undefined) {
            trailingStops.push(null);
            continue;
        }

        const nLoss = nATRMultip * atrValues[i];
        const close = data[i].close;
        const prevTrailingStop = xATRTrailingStop;

        let newTrailingStop;
        if (prevTrailingStop === null) {
            newTrailingStop = close - nLoss;
        } else {
            if (close > prevTrailingStop) {
                newTrailingStop = close - nLoss;
            } else {
                newTrailingStop = close + nLoss;
            }

            if (close < prevTrailingStop && i > 0 && data[i - 1].close < prevTrailingStop) {
                newTrailingStop = Math.min(prevTrailingStop, close + nLoss);
            } else if (close > prevTrailingStop && i > 0 && data[i - 1].close > prevTrailingStop) {
                newTrailingStop = Math.max(prevTrailingStop, close - nLoss);
            }
        }

        xATRTrailingStop = newTrailingStop;
        trailingStops.push(xATRTrailingStop);
    }

    return trailingStops;
}

// 포지션 계산
function calculatePosition(data, trailingStops) {
    const positions = [];
    let pos = 0;

    for (let i = 1; i < data.length; i++) {
        if (trailingStops[i - 1] === null || trailingStops[i] === null) {
            positions.push(pos);
            continue;
        }

        const prevClose = data[i - 1].close;
        const currentClose = data[i].close;
        const prevTrailingStop = trailingStops[i - 1];
        const currentTrailingStop = trailingStops[i];

        if (prevClose > prevTrailingStop && currentClose < currentTrailingStop) {
            pos = -1;
        } else if (prevClose < prevTrailingStop && currentClose > currentTrailingStop) {
            pos = 1;
        }

        positions.push(pos);
    }
    positions.unshift(0);

    return positions;
}

// RSI 계산
function calculateRSI(data, period = 14) {
    const rsi = [];
    let gains = 0;
    let losses = 0;

    for (let i = 0; i < data.length; i++) {
        if (i === 0) {
            rsi.push(null);
            continue;
        }

        const change = data[i].close - data[i - 1].close;
        const gain = Math.max(change, 0);
        const loss = Math.max(-change, 0);

        if (i <= period) {
            gains += gain;
            losses += loss;
            rsi.push(null);
        } else if (i === period + 1) {
            gains = (gains + gain) / period;
            losses = (losses + loss) / period;
            const rs = losses === 0 ? 100 : gains / losses;
            rsi.push(100 - 100 / (1 + rs));
        } else {
            gains = (gains * (period - 1) + gain) / period;
            losses = (losses * (period - 1) + loss) / period;
            const rs = losses === 0 ? 100 : gains / losses;
            rsi.push(100 - 100 / (1 + rs));
        }
    }

    return rsi;
}

// Stochastic %K, %D 계산
function calculateStochastic(data, kPeriod = 14, dPeriod = 3, smoothK = 3) {
    const kValues = [];
    const dValues = [];

    for (let i = 0; i < data.length; i++) {
        if (i < kPeriod - 1) {
            kValues.push(null);
            dValues.push(null);
            continue;
        }

        let highestHigh = -Infinity;
        let lowestLow = Infinity;
        for (let j = i - kPeriod + 1; j <= i; j++) {
            highestHigh = Math.max(highestHigh, data[j].high);
            lowestLow = Math.min(lowestLow, data[j].low);
        }

        const close = data[i].close;
        const k =
            highestHigh === lowestLow
                ? 50
                : ((close - lowestLow) / (highestHigh - lowestLow)) * 100;
        kValues.push(k);

        if (i < kPeriod - 1 + smoothK - 1) {
            dValues.push(null);
        } else {
            let sumK = 0;
            let countK = 0;
            for (let j = i - smoothK + 1; j <= i; j++) {
                if (kValues[j] != null) {
                    sumK += kValues[j];
                    countK += 1;
                }
            }
            const smoothKValue = countK > 0 ? sumK / countK : null;

            if (smoothKValue == null || i < kPeriod - 1 + smoothK - 1 + dPeriod - 1) {
                dValues.push(null);
            } else {
                let sumD = 0;
                let countD = 0;
                for (let j = i - dPeriod + 1; j <= i; j++) {
                    const v = kValues[j];
                    if (v != null) {
                        sumD += v;
                        countD += 1;
                    }
                }
                dValues.push(countD > 0 ? sumD / countD : null);
            }
        }
    }

    return { kValues, dValues };
}

// BFVG 박스 계산
function calculateBFVGBoxes(data, length = 20) {
    const bfvgBoxes = [];

    for (let i = 2; i < data.length; i++) {
        if (i < length) continue;

        const current = data[i];
        const prev1 = data[i - 1];
        const prev2 = data[i - 2];

        let upper2, lower2;
        if (i >= length + 2) {
            const slice = data.slice(i - length - 2, i - 2);
            upper2 = Math.max(...slice.map(d => d.high));
            lower2 = Math.min(...slice.map(d => d.low));
        } else {
            upper2 = prev2.high;
            lower2 = prev2.low;
        }

        // Bullish BFVG
        const bull_fvg = current.low > prev2.high && prev1.close > prev2.high;
        if (current.low > upper2 && bull_fvg) {
            bfvgBoxes.push({
                startTime: prev2.time,
                endTime: current.time,
                topPrice: prev2.high,
                bottomPrice: current.low,
                type: 'bullish',
                index: i
            });
        }

        // Bearish BFVG
        const bear_fvg = current.high < prev2.low && prev1.close < prev2.low;
        if (current.high < lower2 && bear_fvg) {
            bfvgBoxes.push({
                startTime: prev2.time,
                endTime: current.time,
                topPrice: current.high,
                bottomPrice: prev2.low,
                type: 'bearish',
                index: i
            });
        }
    }

    return bfvgBoxes;
}

// 시그널과 BFVG 매칭
function matchSignalsWithBFVG(signals, bfvgBoxes) {
    const starSignals = [];
    const processedSignals = new Set();

    for (let signalIdx = 0; signalIdx < signals.length; signalIdx++) {
        if (processedSignals.has(signalIdx)) continue;

        const signal = signals[signalIdx];
        const nextSignal = signals[signalIdx + 1];

        let activeSignal = signal;
        let activeSignalIdx = signalIdx;

        if (nextSignal) {
            let bfvgBeforeNextSignal = false;
            for (const bfvg of bfvgBoxes) {
                if (bfvg.index > signal.index && bfvg.index < nextSignal.index) {
                    if ((signal.type === 'LONG' && bfvg.type === 'bullish') ||
                        (signal.type === 'SHORT' && bfvg.type === 'bearish')) {
                        bfvgBeforeNextSignal = true;
                        break;
                    }
                }
            }

            if (!bfvgBeforeNextSignal) {
                activeSignal = nextSignal;
                activeSignalIdx = signalIdx + 1;
                processedSignals.add(signalIdx);
            }
        }

        let foundBFVG = null;
        for (const bfvg of bfvgBoxes) {
            if (bfvg.index <= activeSignal.index) continue;

            if (activeSignal.type === 'LONG' && bfvg.type === 'bullish') {
                foundBFVG = bfvg;
                break;
            } else if (activeSignal.type === 'SHORT' && bfvg.type === 'bearish') {
                foundBFVG = bfvg;
                break;
            }
        }

        if (foundBFVG) {
            starSignals.push({
                signal: activeSignal,
                bfvg: foundBFVG,
                starTime: foundBFVG.endTime
            });
            processedSignals.add(activeSignalIdx);
        }
    }

    return starSignals;
}

// Discord 알림 전송
async function sendDiscordNotification(signalType, price, time, interval, isStarSignal = false) {
    const signalEmoji = signalType === 'LONG' ? '🟢' : '🔴';
    const starEmoji = '★';
    const signalText = signalType === 'LONG' ? '상승 (LONG)' : '하락 (SHORT)';
    const color = signalType === 'LONG' ? 0x10B981 : 0xEF4444;

    const date = new Date(time * 1000);
    const koreaTime = new Date(date.getTime() + 9 * 60 * 60 * 1000);
    const timeString = koreaTime.toISOString().replace('T', ' ').substring(0, 19) + ' KST';

    const title = isStarSignal
        ? `${starEmoji} ${signalEmoji} ★ 시그널 알림`
        : `${signalEmoji} 트레이딩 시그널 알림`;

    const description = isStarSignal
        ? `**${starEmoji} ${signalText}** 시그널이 발생했습니다! (BFVG 매칭)`
        : `**${signalText}** 시그널이 발생했습니다!`;

    const embed = {
        title: title,
        description: description,
        color: color,
        fields: [
            {
                name: '심볼',
                value: `${SYMBOL}`,
                inline: true
            },
            {
                name: '가격',
                value: `$${price.toFixed(2)}`,
                inline: true
            },
            {
                name: '인터벌',
                value: interval,
                inline: true
            },
            {
                name: '시간',
                value: timeString,
                inline: false
            }
        ],
        timestamp: new Date().toISOString(),
        footer: {
            text: 'EtherEyes Trading Bot (Server)'
        }
    };

    const content = isStarSignal ? `<@${DISCORD_USER_ID}>` : '';

    try {
        const response = await axios.post(DISCORD_WEBHOOK_URL, {
            content: content,
            embeds: [embed]
        }, {
            headers: {
                'Content-Type': 'application/json'
            },
            httpsAgent: new https.Agent({ rejectUnauthorized: false })
        });

        if (response.status === 204 || response.status === 200) {
            console.log(`[${new Date().toISOString()}] Discord 알림 전송 성공: ${signalType} (${isStarSignal ? '★' : '일반'})`);
        }
    } catch (error) {
        console.error(`[${new Date().toISOString()}] Discord 웹훅 오류:`, error.message);
    }
}

// 첫 삼각형 시그널 Discord 알림
async function sendFirstTriangleNotification(signalType, price, time, interval) {
    const signalEmoji = signalType === 'LONG' ? '🟢' : '🔴';
    const signalText = signalType === 'LONG' ? '상승 (LONG)' : '하락 (SHORT)';
    const color = signalType === 'LONG' ? 0x10b981 : 0xef4444;

    const date = new Date(time * 1000);
    const koreaTime = new Date(date.getTime() + 9 * 60 * 60 * 1000);
    const timeString =
        koreaTime.toISOString().replace('T', ' ').substring(0, 19) + ' KST';

    const embed = {
        title: `🔺 첫 삼각형 시그널`,
        description: `**${signalText} 첫 삼각형 시그널**이 발생했습니다.`,
        color: color,
        fields: [
            {
                name: '심볼',
                value: `${SYMBOL}`,
                inline: true,
            },
            {
                name: '가격',
                value: `$${price.toFixed(2)}`,
                inline: true,
            },
            {
                name: '인터벌',
                value: interval,
                inline: true,
            },
            {
                name: '시간',
                value: timeString,
                inline: false,
            },
        ],
        timestamp: new Date().toISOString(),
        footer: {
            text: 'EtherEyes First Triangle (Server)',
        },
    };

    const content = `<@${DISCORD_USER_ID}>`;

    try {
        const response = await axios.post(
            DISCORD_WEBHOOK_URL,
            {
                content: content,
                embeds: [embed],
            },
            {
                headers: {
                    'Content-Type': 'application/json',
                },
                httpsAgent: new https.Agent({ rejectUnauthorized: false }),
            }
        );

        if (response.status === 204 || response.status === 200) {
            console.log(
                `[${new Date().toISOString()}] Discord 첫 삼각형 알림 전송 성공: ${signalType}`
            );
        }
    } catch (error) {
        console.error(
            `[${new Date().toISOString()}] Discord 첫 삼각형 웹훅 오류:`,
            error.message
        );
    }
}

// 시그널 처리
function processIndicators(data) {
    const atrValues = calculateATR(data, 21);
    const trailingStops = calculateATRTrailingStop(data, atrValues, 6.3);
    const vwmaValues = calculateVWMA(data, 100);
    const positions = calculatePosition(data, trailingStops);

    const signals = [];
    let currentIsLong = false;
    let currentIsShort = false;

    const latestCandleTime = data.length > 0 ? data[data.length - 1].time : null;
    const hasNewCandles = latestCandleTime !== null && latestCandleTime !== lastCandleTime;

    for (let i = 1; i < data.length; i++) {
        const pos = positions[i];
        const LONG = !currentIsLong && pos === 1;
        const SHORT = !currentIsShort && pos === -1;

        if (LONG) {
            currentIsLong = true;
            currentIsShort = false;
            signals.push({
                time: data[i].time,
                type: 'LONG',
                index: i
            });
        } else if (SHORT) {
            currentIsLong = false;
            currentIsShort = true;
            signals.push({
                time: data[i].time,
                type: 'SHORT',
                index: i
            });
        }
    }

    const bfvgBoxes = calculateBFVGBoxes(data, 20);
    const starSignals = matchSignalsWithBFVG(signals, bfvgBoxes);

    // ★ 시그널 알림 전송
    if (hasNewCandles && starSignals.length > 0) {
        for (let i = starSignals.length - 1; i >= 0; i--) {
            const starSignal = starSignals[i];

            if (lastProcessedStarSignalTime !== null &&
                starSignal.starTime <= lastProcessedStarSignalTime) {
                continue;
            }

            const isRecentStarSignal = starSignal.bfvg.index >= data.length - 5;

            if (isRecentStarSignal) {
                const bfvgCandle = data[starSignal.bfvg.index];
                const signalPrice = bfvgCandle ? bfvgCandle.close : data[data.length - 1].close;

                sendDiscordNotification(
                    starSignal.signal.type,
                    signalPrice,
                    starSignal.starTime,
                    INTERVAL,
                    true
                );
                lastProcessedStarSignalTime = starSignal.starTime;
                break;
            }
        }
    }

    if (hasNewCandles && latestCandleTime !== null) {
        lastCandleTime = latestCandleTime;
    }

    // ---------- 첫 삼각형 시그널 (간단 버전) ----------
    if (data.length >= 2) {
        const rsi = calculateRSI(data, 14);
        const { kValues, dValues } = calculateStochastic(data, 14, 3, 3);

        const len = data.length;
        const lastIdx = len - 1;
        const prevIdx = len - 2;

        const prevPos = positions[prevIdx] ?? 0;
        const currPos = positions[lastIdx] ?? 0;

        // LONG/SHORT 전환 감지
        const newShort = prevPos !== -1 && currPos === -1;
        const newLong = prevPos !== 1 && currPos === 1;

        if (newShort) {
            afterShort = true;
            afterLong = false;
            seenFirstBear = false;
        }
        if (newLong) {
            afterLong = true;
            afterShort = false;
            seenFirstBull = false;
        }

        const rsiCurr = rsi[lastIdx];
        const rsiPrev = rsi[prevIdx];
        const kCurr = kValues[lastIdx];
        const kPrev = kValues[prevIdx];
        const dCurr = dValues[lastIdx];
        const dPrev = dValues[prevIdx];

        const bearAny =
            (rsiCurr != null &&
                rsiPrev != null &&
                rsiCurr < 60 &&
                rsiPrev >= 60) ||
            (kCurr != null &&
                kPrev != null &&
                dCurr != null &&
                dPrev != null &&
                kPrev > dPrev &&
                kCurr < dCurr &&
                kPrev > 70);

        const bullAny =
            (rsiCurr != null &&
                rsiPrev != null &&
                rsiCurr > 40 &&
                rsiPrev <= 40) ||
            (kCurr != null &&
                kPrev != null &&
                dCurr != null &&
                dPrev != null &&
                kPrev < dPrev &&
                kCurr > dCurr &&
                kPrev < 30);

        const firstBearBar = afterShort && bearAny && !seenFirstBear;
        const firstBullBar = afterLong && bullAny && !seenFirstBull;

        if (firstBearBar) {
            seenFirstBear = true;
            afterShort = false;
        }
        if (firstBullBar) {
            seenFirstBull = true;
            afterLong = false;
        }

        if (
            hasNewCandles &&
            (firstBearBar || firstBullBar) &&
            latestCandleTime != null &&
            latestCandleTime !== lastProcessedFirstTriangleTime
        ) {
            const lastCandle = data[lastIdx];
            const signalType = firstBullBar ? 'LONG' : 'SHORT';
            const price = lastCandle.close;

            sendFirstTriangleNotification(
                signalType,
                price,
                latestCandleTime,
                INTERVAL
            );
            lastProcessedFirstTriangleTime = latestCandleTime;
        }
    }
}

// 초기 데이터 로드
async function loadInitialData() {
    try {
        console.log(`[${new Date().toISOString()}] 초기 데이터 로드 중...`);
        const response = await axios.get(BITMEX_API_URL, {
            params: {
                binSize: '1m',
                partial: false,
                symbol: SYMBOL,
                count: 1000,
                reverse: false
            }
        });

        candlestickData = response.data.map(item => ({
            time: new Date(item.timestamp).getTime() / 1000,
            open: parseFloat(item.open),
            high: parseFloat(item.high),
            low: parseFloat(item.low),
            close: parseFloat(item.close),
            volume: parseFloat(item.volume)
        })).sort((a, b) => a.time - b.time);

        console.log(`[${new Date().toISOString()}] ${candlestickData.length}개의 캔들 데이터 로드 완료`);
        
        // 초기 처리
        processIndicators(candlestickData);
        
        // 마지막 캔들 시간 설정 (초기 알림 방지)
        if (candlestickData.length > 0) {
            lastCandleTime = candlestickData[candlestickData.length - 1].time;
        }
    } catch (error) {
        console.error(`[${new Date().toISOString()}] 초기 데이터 로드 오류:`, error.message);
        setTimeout(loadInitialData, 5000); // 5초 후 재시도
    }
}

// WebSocket 연결
function connectWebSocket() {
    console.log(`[${new Date().toISOString()}] WebSocket 연결 중...`);
    
    const ws = new WebSocket(BITMEX_WS_URL);

    ws.on('open', () => {
        console.log(`[${new Date().toISOString()}] WebSocket 연결 성공`);
    });

    ws.on('message', (data) => {
        try {
            const message = JSON.parse(data.toString());

            // BitMEX tradeBin1m 테이블만 처리
            if (message.table !== 'tradeBin1m' || !Array.isArray(message.data)) {
                return;
            }

            message.data.forEach(bar => {
                const newCandle = {
                    time: new Date(bar.timestamp).getTime() / 1000,
                    open: parseFloat(bar.open),
                    high: parseFloat(bar.high),
                    low: parseFloat(bar.low),
                    close: parseFloat(bar.close),
                    volume: parseFloat(bar.volume)
                };

                const lastCandle = candlestickData[candlestickData.length - 1];

                if (lastCandle && lastCandle.time === newCandle.time) {
                    // 같은 시간의 캔들 업데이트
                    candlestickData[candlestickData.length - 1] = newCandle;
                } else {
                    // 새로운 캔들 추가
                    candlestickData.push(newCandle);
                    if (candlestickData.length > 1000) {
                        candlestickData.shift();
                    }
                }
            });

            // tradeBin1m 의 insert 는 완료된 1분봉이므로 바로 지표 계산
            if (message.action === 'insert' || message.action === 'update') {
                processIndicators(candlestickData);
            }
        } catch (error) {
            console.error(`[${new Date().toISOString()}] WebSocket 메시지 처리 오류:`, error.message);
        }
    });

    ws.on('error', (error) => {
        console.error(`[${new Date().toISOString()}] WebSocket 오류:`, error.message);
    });

    ws.on('close', () => {
        console.log(`[${new Date().toISOString()}] WebSocket 연결 종료. 5초 후 재연결...`);
        setTimeout(connectWebSocket, 5000);
    });
}

// 서버 시작
async function start() {
    console.log(`[${new Date().toISOString()}] EtherEyes Trading Bot 서버 시작`);
    console.log(`[${new Date().toISOString()}] 심볼: ${SYMBOL}, 인터벌: ${INTERVAL}`);
    
    await loadInitialData();
    connectWebSocket();
    
    // 주기적으로 상태 출력 (선택사항)
    setInterval(() => {
        console.log(`[${new Date().toISOString()}] 서버 실행 중... (캔들: ${candlestickData.length}개)`);
    }, 60000); // 1분마다
}

// 에러 핸들링
process.on('uncaughtException', (error) => {
    console.error(`[${new Date().toISOString()}] 처리되지 않은 오류:`, error);
});

process.on('unhandledRejection', (reason, promise) => {
    console.error(`[${new Date().toISOString()}] 처리되지 않은 Promise 거부:`, reason);
});

// 서버 시작
start();

