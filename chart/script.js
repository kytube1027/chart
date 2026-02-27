
let candleSeries;
let chart;
let currentInterval = '1m';
let atrLineSeries;
let markers = [];
let bfvgAreaSeries = [];
let discordWebhookUrl = 'https://discord.com/api/webhooks/1436745633393279186/riJcI6CVSTRyLhVebLZydXvhL6lYLxWjfoht7NX395CvXzwzlTb7-BFvKTIe1qZluNp9';
let lastProcessedStarSignalTime = null; // 마지막으로 알림을 보낸 ★ 시그널의 시간
let lastCandleTime = null; // 마지막으로 처리한 캔들의 시간

document.addEventListener('DOMContentLoaded', function() {
    // localStorage에서 웹훅 URL 로드 (저장된 값이 있으면 사용, 없으면 기본값 사용)
    const savedWebhookUrl = localStorage.getItem('discordWebhookUrl');
    if (savedWebhookUrl) {
        discordWebhookUrl = savedWebhookUrl;
        document.getElementById('webhook-url-input').value = savedWebhookUrl;
    } else {
        // 기본 웹훅 URL이 설정되어 있으면 입력란에 표시
        if (discordWebhookUrl) {
            document.getElementById('webhook-url-input').value = discordWebhookUrl;
            localStorage.setItem('discordWebhookUrl', discordWebhookUrl);
        }
    }
    
    // 설정 모달 열기/닫기
    const settingsBtn = document.getElementById('settings-btn');
    const settingsModal = document.getElementById('settings-modal');
    const closeModal = document.getElementById('close-modal');
    const saveWebhookBtn = document.getElementById('save-webhook-btn');
    const testWebhookBtn = document.getElementById('test-webhook-btn');
    const webhookUrlInput = document.getElementById('webhook-url-input');
    const webhookStatus = document.getElementById('webhook-status');
    
    settingsBtn.addEventListener('click', () => {
        settingsModal.classList.remove('hidden');
        settingsModal.classList.add('flex');
        feather.replace();
    });
    
    closeModal.addEventListener('click', () => {
        settingsModal.classList.add('hidden');
        settingsModal.classList.remove('flex');
    });
    
    // 모달 외부 클릭 시 닫기
    settingsModal.addEventListener('click', (e) => {
        if (e.target === settingsModal) {
            settingsModal.classList.add('hidden');
            settingsModal.classList.remove('flex');
        }
    });
    
    // 웹훅 URL 저장
    saveWebhookBtn.addEventListener('click', () => {
        const url = webhookUrlInput.value.trim();
        if (url) {
            discordWebhookUrl = url;
            localStorage.setItem('discordWebhookUrl', url);
            webhookStatus.innerHTML = '<span class="text-green-400">✓ 웹훅 URL이 저장되었습니다.</span>';
            setTimeout(() => {
                webhookStatus.innerHTML = '';
            }, 3000);
        } else {
            discordWebhookUrl = '';
            localStorage.removeItem('discordWebhookUrl');
            webhookStatus.innerHTML = '<span class="text-yellow-400">웹훅 URL이 제거되었습니다.</span>';
            setTimeout(() => {
                webhookStatus.innerHTML = '';
            }, 3000);
        }
    });
    
    // 웹훅 테스트
    testWebhookBtn.addEventListener('click', async () => {
        const url = webhookUrlInput.value.trim();
        if (!url) {
            webhookStatus.innerHTML = '<span class="text-red-400">웹훅 URL을 입력하세요.</span>';
            return;
        }
        
        webhookStatus.innerHTML = '<span class="text-yellow-400">테스트 메시지 전송 중...</span>';
        
        const testEmbed = {
            title: '🧪 웹훅 테스트',
            description: 'Discord 웹훅이 정상적으로 작동합니다!',
            color: 0x5c6bc0,
            fields: [
                {
                    name: '상태',
                    value: '연결 성공',
                    inline: true
                },
                {
                    name: '시간',
                    value: new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }),
                    inline: true
                }
            ],
            timestamp: new Date().toISOString(),
            footer: {
                text: 'EtherEyes Trading Bot'
            }
        };
        
        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    embeds: [testEmbed]
                })
            });
            
            if (response.ok) {
                webhookStatus.innerHTML = '<span class="text-green-400">✓ 테스트 메시지가 성공적으로 전송되었습니다!</span>';
            } else {
                webhookStatus.innerHTML = `<span class="text-red-400">✗ 전송 실패: ${response.status} ${response.statusText}</span>`;
            }
        } catch (error) {
            webhookStatus.innerHTML = `<span class="text-red-400">✗ 오류: ${error.message}</span>`;
        }
    });
    
// Display current time in UTC+9
    function updateCurrentTime() {
        const now = new Date();
        // Convert to UTC+9 (Korea/Japan timezone)
        const utcHours = now.getUTCHours();
        const hours = String((utcHours + 9) % 24).padStart(2, '0');
        const minutes = String(now.getUTCMinutes()).padStart(2, '0');
        const seconds = String(now.getUTCSeconds()).padStart(2, '0');
document.getElementById('current-time').textContent = `${hours}:${minutes}:${seconds}`;
    }
updateCurrentTime();
    setInterval(updateCurrentTime, 1000);
// Initialize chart
    // Initialize chart
    const chartContainer = document.getElementById('chart-container');
    chart = LightweightCharts.createChart(chartContainer, {
layout: {
            backgroundColor: '#1F2937',
            textColor: '#D1D5DB',
        },
        grid: {
            vertLines: {
                color: '#374151',
            },
            horzLines: {
                color: '#374151',
            },
        },
        crosshair: {
            mode: LightweightCharts.CrosshairMode.Normal,
        },
        rightPriceScale: {
            borderColor: '#374151',
        },
        timeScale: {
            borderColor: '#374151',
            timeVisible: true,
            secondsVisible: true,
        },
    });
    candleSeries = chart.addCandlestickSeries({
upColor: '#10B981',
        downColor: '#EF4444',
        borderDownColor: '#EF4444',
        borderUpColor: '#10B981',
        wickDownColor: '#EF4444',
        wickUpColor: '#10B981',
    });
    
    // Add ATR line series
    atrLineSeries = chart.addLineSeries({
        color: '#FFFF00',
        lineWidth: 2,
        title: 'ATR',
        priceLineVisible: false,
        lastValueVisible: true,
    });
    
    let currentInterval = '1m';
    let ws;
    // Update price displays
    function updatePriceDisplays(data) {
        if (data && data.length > 1) {
            const latest = data[data.length - 1];
            document.getElementById('open-price').textContent = `Open: ${latest.open.toFixed(2)}`;
            document.getElementById('high-price').textContent = `High: ${latest.high.toFixed(2)}`;
            document.getElementById('low-price').textContent = `Low: ${latest.low.toFixed(2)}`;
            document.getElementById('close-price').textContent = `Close: ${latest.close.toFixed(2)}`;
            
            // Calculate price change percentage
            const prevClose = data[data.length - 2].close;
            const changePercent = ((latest.close - prevClose) / prevClose * 100).toFixed(2);
            const changeElement = document.getElementById('price-change');
            changeElement.textContent = `${changePercent > 0 ? '+' : ''}${changePercent}%`;
            changeElement.className = changePercent >= 0 ? 'text-green-400' : 'text-red-400';
        }
    }
    
    // Calculate True Range
    function calculateTR(high, low, prevClose) {
        return Math.max(
            high - low,
            Math.abs(high - prevClose),
            Math.abs(low - prevClose)
        );
    }
    
    // Calculate ATR (Average True Range)
    function calculateATR(data, period = 21) {
        const atrValues = [];
        for (let i = 0; i < data.length; i++) {
            if (i === 0) {
                atrValues.push(data[i].high - data[i].low);
            } else {
                const tr = calculateTR(data[i].high, data[i].low, data[i-1].close);
                if (i < period) {
                    atrValues.push((atrValues[i-1] * (i) + tr) / (i + 1));
                } else {
                    atrValues.push((atrValues[i-1] * (period - 1) + tr) / period);
                }
            }
        }
        return atrValues;
    }
    
    // Calculate VWMA (Volume Weighted Moving Average)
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
    
    // Calculate ATR Trailing Stop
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
                
                if (close < prevTrailingStop && i > 0 && data[i-1].close < prevTrailingStop) {
                    newTrailingStop = Math.min(prevTrailingStop, close + nLoss);
                } else if (close > prevTrailingStop && i > 0 && data[i-1].close > prevTrailingStop) {
                    newTrailingStop = Math.max(prevTrailingStop, close - nLoss);
                }
            }
            
            xATRTrailingStop = newTrailingStop;
            trailingStops.push(xATRTrailingStop);
        }
        
        return trailingStops;
    }
    
    // Calculate position signals
    function calculatePosition(data, trailingStops) {
        const positions = [];
        let pos = 0;
        
        for (let i = 1; i < data.length; i++) {
            if (trailingStops[i-1] === null || trailingStops[i] === null) {
                positions.push(pos);
                continue;
            }
            
            const prevClose = data[i-1].close;
            const currentClose = data[i].close;
            const prevTrailingStop = trailingStops[i-1];
            const currentTrailingStop = trailingStops[i];
            
            if (prevClose > prevTrailingStop && currentClose < currentTrailingStop) {
                pos = -1;
            } else if (prevClose < prevTrailingStop && currentClose > currentTrailingStop) {
                pos = 1;
            }
            
            positions.push(pos);
        }
        positions.unshift(0); // Add initial position
        
        return positions;
    }
    
    // Discord 웹훅으로 알림 전송
    async function sendDiscordNotification(signalType, price, time, interval, isStarSignal = false) {
        if (!discordWebhookUrl) {
            console.log('Discord 웹훅 URL이 설정되지 않았습니다.');
            return;
        }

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
                    value: 'ETH/USDT',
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
                text: 'EtherEyes Trading Bot'
            }
        };
        
        // Discord 사용자에게 멘션 추가 (선택사항)
        const content = isStarSignal ? `<@${1436743780526067724}>` : '';

        try {
            const response = await fetch(discordWebhookUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    content: content,
                    embeds: [embed]
                })
            });

            if (response.ok) {
                console.log('Discord 알림 전송 성공:', signalType);
            } else {
                console.error('Discord 알림 전송 실패:', response.status, response.statusText);
            }
        } catch (error) {
            console.error('Discord 웹훅 오류:', error);
        }
    }

    // Process indicators and add to chart
    function processIndicators(candlestickData) {
        // Calculate indicators
        const atrValues = calculateATR(candlestickData, 21);
        const trailingStops = calculateATRTrailingStop(candlestickData, atrValues, 6.3);
        const vwmaValues = calculateVWMA(candlestickData, 100);
        const positions = calculatePosition(candlestickData, trailingStops);
        
        // Calculate ATR line (average of VWMA and ATR Trailing Stop)
        const atrLineData = [];
        for (let i = 0; i < candlestickData.length; i++) {
            if (vwmaValues[i] !== null && trailingStops[i] !== null) {
                const avg = (vwmaValues[i] + trailingStops[i]) / 2;
                atrLineData.push({
                    time: candlestickData[i].time,
                    value: avg
                });
            }
        }
        
        // Set ATR line data
        if (atrLineData.length > 0) {
            atrLineSeries.setData(atrLineData);
        }
        
        // Track signals and find matching BFVG
        const signals = []; // {time, type: 'LONG' or 'SHORT', index}
        let isLong = false;
        let isShort = false;
        
        // 새로운 캔들이 추가되었는지 확인 (마지막 캔들의 시간 비교)
        const latestCandleTime = candlestickData.length > 0 ? candlestickData[candlestickData.length - 1].time : null;
        const hasNewCandles = latestCandleTime !== null && latestCandleTime !== lastCandleTime;
        
        // Find all signals
        for (let i = 1; i < candlestickData.length; i++) {
            const pos = positions[i];
            
            const LONG = !isLong && pos === 1;
            const SHORT = !isShort && pos === -1;
            
            if (LONG) {
                isLong = true;
                isShort = false;
                signals.push({
                    time: candlestickData[i].time,
                    type: 'LONG',
                    index: i
                });
            } else if (SHORT) {
                isLong = false;
                isShort = true;
                signals.push({
                    time: candlestickData[i].time,
                    type: 'SHORT',
                    index: i
                });
            }
        }
        
        // Calculate BFVG boxes
        const length = 20;
        const bfvgBoxes = [];
        
        for (let i = 2; i < candlestickData.length; i++) {
            if (i < length) continue;
            
            const current = candlestickData[i];
            const prev1 = candlestickData[i-1];
            const prev2 = candlestickData[i-2];
            
            // Calculate upper and lower for 2 bars ago
            let upper2, lower2;
            if (i >= length + 2) {
                upper2 = Math.max(...candlestickData.slice(i - length - 2, i - 2).map(d => d.high));
                lower2 = Math.min(...candlestickData.slice(i - length - 2, i - 2).map(d => d.low));
            } else {
                upper2 = prev2.high;
                lower2 = prev2.low;
            }
            
            // Check for Bullish BFVG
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
            
            // Check for Bearish BFVG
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
        
        // Match signals with BFVG
        // Rule: Find first matching BFVG after signal
        // If signal changes before finding BFVG, use the new signal's BFVG type
        const starMarkers = new Set(); // Track which BFVG should have star (★ 시그널)
        const processedSignals = new Set(); // Track which signals we've processed
        const starSignals = []; // ★ 시그널 목록 (시그널 + 매칭된 BFVG 정보)
        
        for (let signalIdx = 0; signalIdx < signals.length; signalIdx++) {
            if (processedSignals.has(signalIdx)) continue;
            
            const signal = signals[signalIdx];
            const nextSignal = signals[signalIdx + 1];
            
            // Determine which signal type to use for BFVG search
            let activeSignal = signal;
            let activeSignalIdx = signalIdx;
            
            // If there's a next signal before we find a BFVG, use the next signal
            // Check all BFVGs to see if next signal comes first
            if (nextSignal) {
                // Check if any BFVG occurs between current signal and next signal
                let bfvgBeforeNextSignal = false;
                for (const bfvg of bfvgBoxes) {
                    if (bfvg.index > signal.index && bfvg.index < nextSignal.index) {
                        // Check if this BFVG matches current signal type
                        if ((signal.type === 'LONG' && bfvg.type === 'bullish') ||
                            (signal.type === 'SHORT' && bfvg.type === 'bearish')) {
                            bfvgBeforeNextSignal = true;
                            break;
                        }
                    }
                }
                
                // If no matching BFVG before next signal, use next signal
                if (!bfvgBeforeNextSignal) {
                    activeSignal = nextSignal;
                    activeSignalIdx = signalIdx + 1;
                    processedSignals.add(signalIdx); // Mark current signal as processed (skipped)
                }
            }
            
            // Find first matching BFVG after active signal
            let foundBFVG = null;
            for (const bfvg of bfvgBoxes) {
                if (bfvg.index <= activeSignal.index) continue;
                
                // Check if BFVG type matches active signal type
                if (activeSignal.type === 'LONG' && bfvg.type === 'bullish') {
                    foundBFVG = bfvg;
                    break;
                } else if (activeSignal.type === 'SHORT' && bfvg.type === 'bearish') {
                    foundBFVG = bfvg;
                    break;
                }
            }
            
            if (foundBFVG) {
                starMarkers.add(foundBFVG.endTime);
                processedSignals.add(activeSignalIdx);
                // ★ 시그널 정보 저장 (시그널 + 매칭된 BFVG)
                starSignals.push({
                    signal: activeSignal,
                    bfvg: foundBFVG,
                    starTime: foundBFVG.endTime // ★ 마커가 표시되는 시간
                });
            }
        }
        
        // ★ 시그널 알림 전송 (새로운 캔들이 추가되었고, 새로운 ★ 시그널이 있는 경우)
        if (hasNewCandles && starSignals.length > 0) {
            // 가장 최근에 추가된 ★ 시그널 찾기 (최근 캔들에서 발생한 것만)
            // starSignals는 시간순으로 추가되므로, 가장 최근 것부터 확인
            for (let i = starSignals.length - 1; i >= 0; i--) {
                const starSignal = starSignals[i];
                
                // 새로운 ★ 시그널인지 확인 (마지막으로 처리한 ★ 시그널보다 나중)
                if (lastProcessedStarSignalTime !== null && 
                    starSignal.starTime <= lastProcessedStarSignalTime) {
                    continue; // 이미 처리한 시그널이면 스킵
                }
                
                // 가장 최근 캔들에서 발생한 ★ 시그널인지 확인
                // BFVG가 완성된 시점이 최근 캔들 범위 내에 있는지 확인
                const isRecentStarSignal = starSignal.bfvg.index >= candlestickData.length - 5; // 최근 5개 캔들 내
                
                if (isRecentStarSignal) {
                    // ★ 시그널의 가격은 BFVG가 완성된 시점의 가격 사용
                    const bfvgCandle = candlestickData[starSignal.bfvg.index];
                    const signalPrice = bfvgCandle ? bfvgCandle.close : candlestickData[candlestickData.length - 1].close;
                    
                    sendDiscordNotification(
                        starSignal.signal.type,
                        signalPrice,
                        starSignal.starTime,
                        currentInterval,
                        true // ★ 시그널임을 표시
                    );
                    lastProcessedStarSignalTime = starSignal.starTime;
                    break; // 가장 최근 시그널만 처리하고 종료
                }
            }
        }
        
        // 새로운 캔들이 추가되었으면 마지막 캔들 시간 업데이트
        if (hasNewCandles && latestCandleTime !== null) {
            lastCandleTime = latestCandleTime;
        }
        
        // Add markers for signals
        const newMarkers = [];
        signals.forEach(signal => {
            newMarkers.push({
                time: signal.time,
                position: signal.type === 'LONG' ? 'belowBar' : 'aboveBar',
                color: signal.type === 'LONG' ? '#10B981' : '#EF4444',
                shape: signal.type === 'LONG' ? 'arrowUp' : 'arrowDown',
                text: signal.type === 'LONG' ? '상승' : '하락',
                size: 1
            });
        });
        
        // Add star markers for BFVG that match signals
        bfvgBoxes.forEach(bfvg => {
            if (starMarkers.has(bfvg.endTime)) {
                newMarkers.push({
                    time: bfvg.endTime,
                    position: bfvg.type === 'bullish' ? 'belowBar' : 'aboveBar',
                    color: bfvg.type === 'bullish' ? '#10B981' : '#EF4444',
                    shape: 'circle',
                    text: '★',
                    size: 2
                });
            }
        });
        
        // Update markers
        markers = newMarkers;
        candleSeries.setMarkers(markers);
        
        // Remove old BFVG area series
        bfvgAreaSeries.forEach(series => {
            chart.removeSeries(series);
        });
        bfvgAreaSeries = [];
        
        // Create area series for each BFVG box (limit to last 50 boxes for performance)
        const boxesToShow = bfvgBoxes.slice(-50);
        boxesToShow.forEach((box, index) => {
            const areaSeries = chart.addAreaSeries({
                lineColor: box.type === 'bullish' ? 'rgba(16, 185, 129, 0.8)' : 'rgba(239, 68, 68, 0.8)',
                topColor: box.type === 'bullish' ? 'rgba(16, 185, 129, 0.4)' : 'rgba(239, 68, 68, 0.4)',
                bottomColor: box.type === 'bullish' ? 'rgba(16, 185, 129, 0.4)' : 'rgba(239, 68, 68, 0.4)',
                priceLineVisible: false,
                lastValueVisible: false,
                lineWidth: 2,
            });
            
            // Create data points for the box
            const boxData = [];
            boxData.push({ time: box.startTime, value: box.topPrice });
            boxData.push({ time: box.startTime, value: box.bottomPrice });
            boxData.push({ time: box.endTime, value: box.bottomPrice });
            boxData.push({ time: box.endTime, value: box.topPrice });
            boxData.push({ time: box.startTime, value: box.topPrice });
            
            areaSeries.setData(boxData);
            bfvgAreaSeries.push(areaSeries);
        });
    }
    // Fetch candlestick data from Binance API
    async function fetchChartData(interval = currentInterval) {
        try {
            const response = await fetch(`https://api.binance.com/api/v3/klines?symbol=ETHUSDT&interval=${interval}&limit=1000`);
            const data = await response.json();
            
            // Process the data for candlestick chart
            const candlestickData = data.map(item => {
                return {
                    time: item[0] / 1000,
                    open: parseFloat(item[1]),
                    high: parseFloat(item[2]),
                    low: parseFloat(item[3]),
                    close: parseFloat(item[4]),
                    volume: parseFloat(item[5])
                };
            });

            candleSeries.setData(candlestickData);
            updatePriceDisplays(candlestickData);
            
            // Process and add indicators
            processIndicators(candlestickData);
            
        } catch (error) {
            console.error('Error fetching data:', error);
        }
    }
    // Initialize WebSocket connection
    function initWebSocket(interval) {
        if (ws) ws.close();
        ws = new WebSocket(`wss://stream.binance.com:9443/ws/ethusdt@kline_${interval}`);
        
        ws.onmessage = (event) => {
            const message = JSON.parse(event.data);
            const candle = message.k;
            
            const newCandle = {
                time: candle.t / 1000,
                open: parseFloat(candle.o),
                high: parseFloat(candle.h),
                low: parseFloat(candle.l),
                close: parseFloat(candle.c),
                volume: parseFloat(candle.v)
            };
            
            candleSeries.update(newCandle);
            document.getElementById('close-price').textContent = `Close: ${newCandle.close.toFixed(2)}`;
            
            // Update indicators when new candle is complete
            if (candle.x) { // x indicates if candle is closed
                // Re-fetch data to recalculate indicators
                // lastProcessedSignalIndex는 유지하여 중복 알림 방지
                fetchChartData(currentInterval);
            }
        };
        
        ws.onerror = (error) => {
            console.error('WebSocket error:', error);
        };
    }
    // Handle interval button clicks
    document.querySelectorAll('.interval-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const interval = this.dataset.interval;
            currentInterval = interval;
            
            // Update button styles
            document.querySelectorAll('.interval-btn').forEach(b => {
                b.classList.remove('bg-primary-500');
                b.classList.add('bg-gray-700');
            });
            this.classList.add('bg-primary-500');
            this.classList.remove('bg-gray-700');
            
            // Clear previous markers and BFVG boxes
            markers = [];
            candleSeries.setMarkers([]);
            bfvgAreaSeries.forEach(series => {
                chart.removeSeries(series);
            });
            bfvgAreaSeries = [];
            
            // 인터벌 변경 시 시그널 추적 초기화
            lastProcessedSignalTime = null;
            lastCandleTime = null;
            
            // Fetch new data and update WebSocket
            fetchChartData(interval);
            initWebSocket(interval);
        });
    });
    
    // Initialize with default interval
    fetchChartData(currentInterval);
    initWebSocket(currentInterval);
});