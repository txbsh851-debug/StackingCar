        const field = document.getElementById('play-field');
        const pig = document.getElementById('pig-block');
        const droppingPig = document.getElementById('dropping-pig');
        const scoreDisplay = document.getElementById('score-container');

        // --- ゲーム設定の定数化 ---
        const FIELD_WIDTH = 600;
        const FIELD_HEIGHT = 700;
        const PIG_WIDTH = 150;
        const PIG_HEIGHT = 126;
        const GROUND_BOTTOM = 10; // CSSのbottom: 10px
        const BASE_PIG_TOP_Y = FIELD_HEIGHT - GROUND_BOTTOM - PIG_HEIGHT; // 土台の天面のY座標
        const MOVE_SPEED = 20;    // 土台の移動スピード
        const DROP_SPEED = 15;    // 落下スピード
        const HIT_TOLERANCE = 120;  // 許容されるズレ(px) - 全難易度で固定
        let TOP_MOVE_SPEED = 4;   // 上のブタの移動スピード - 初級の初期値

        // --- ゲームの状態管理 ---
        let pigX = 225; 
        let stackCount = 0;
        let currentXOffset = 0; 
        let isFalling = false;
        let isGameOver = false;
        let dropY = 0;
        let droppingPigX = 225; 
        let moveDirection = 1; 
        let isPaused = true; 
        let maxUnlockedLevel = 1; // 1: 初級, 2: 中級, 3: 上級

        // --- 難易度設定 ---
        let difficulty = 'Beginner';

        function applyDifficultySettings(level) {
            difficulty = level;
            if (level === 'Beginner') {
                TOP_MOVE_SPEED = 4;
            } else if (level === 'Intermediate') {
                TOP_MOVE_SPEED = 5.5; // 初期の移動速度を7から5.5に下方修正
            } else if (level === 'Advanced') {
                TOP_MOVE_SPEED = 9; // 初期の移動速度を12から9に下方修正
            }

            const btns = document.querySelectorAll('.diff-btn');
            const levels = ['Beginner', 'Intermediate', 'Advanced'];
            btns.forEach((btn, index) => {
                const isUnlocked = (index + 1 <= maxUnlockedLevel);
                btn.classList.toggle('active', level === levels[index]);
                // 解放されていないボタンを半透明にする
                btn.style.opacity = isUnlocked ? "1" : "0.4";
                btn.style.cursor = isUnlocked ? "pointer" : "not-allowed";
            });
        }

        window.selectDifficulty = function(level) {
            if (stackCount > 0 || isFalling || isGameOver) return;
            
            const levelMap = { 'Beginner': 1, 'Intermediate': 2, 'Advanced': 3 };
            if (levelMap[level] > maxUnlockedLevel) {
                const prevLevelName = level === 'Intermediate' ? '初級' : '中級';
                alert(`${prevLevelName}をクリアしてから挑戦してね！`);
                return;
            }
            applyDifficultySettings(level);
        };

        // --- キーボード操作 ---
        document.addEventListener('keydown', (event) => {
            if (isGameOver) return;
            if (event.key === 'ArrowLeft') {
                pigX = Math.max(0, pigX - MOVE_SPEED);
            } else if (event.key === 'ArrowRight') {
                pigX = Math.min(FIELD_WIDTH - PIG_WIDTH, pigX + MOVE_SPEED);
            }
            pig.style.left = pigX + 'px';
        });

        // --- 上部の豚の往復移動 ---
        function moveTopPig() {
            if (!isFalling && !isGameOver && !isPaused) {
                droppingPigX += TOP_MOVE_SPEED * moveDirection;
                if (droppingPigX <= 0 || droppingPigX >= FIELD_WIDTH - PIG_WIDTH) {
                    moveDirection *= -1; // 端に到達したら反転
                }
                droppingPig.style.left = droppingPigX + 'px';
            }
            requestAnimationFrame(moveTopPig);
        }
        moveTopPig();

        // --- クリックで切り離し ---
        field.addEventListener('click', () => {
            if (isGameOver) return;

            // ゲーム開始前や一時停止中にクリックされた場合、スタートまたは再開させる
            if (isPaused && !isFalling) {
                const countdownOverlay = document.getElementById('countdown-overlay');
                // カウントダウン演出中でなければ実行
                if (countdownOverlay && countdownOverlay.style.display !== 'flex') {
                    if (stackCount === 0) {
                        // 初回スタート（startGameはindex_game_top.htmlで定義）
                        if (typeof startGame === 'function') startGame();
                    } else {
                        // ポーズ中なら再開
                        if (typeof togglePause === 'function') togglePause();
                    }
                }
                return;
            }

            if (isFalling || isPaused) return;
            isFalling = true;
            droppingPig.classList.add('falling');
            animateDrop();
        });

        // --- 落下と積み上げ判定 ---
        function animateDrop() {
            if (!isFalling) return;
            
            if (!isPaused) {
                dropY += DROP_SPEED;
                droppingPig.style.top = dropY + 'px';

                // 常に同じ高さ（最初のブタの上）をターゲットにする
                const targetY = BASE_PIG_TOP_Y - PIG_HEIGHT;

                // 成功判定: 指定の高さに到達し、かつ左右のズレが許容範囲内か
                if (dropY >= targetY && dropY < targetY + 30) {
                    const offsetX = droppingPigX - pigX;
                    const distance = Math.abs(droppingPigX - (pigX + currentXOffset));

                    if (distance < HIT_TOLERANCE) {
                        stackCount++;

                        // スコアが上がるごとに上のブタの移動スピードをアップさせる
                        if (difficulty === 'Beginner') {
                            TOP_MOVE_SPEED += 0.8; // 初級：1つ積むごとに0.8ずつ速くする（加速を強めに設定）
                        } else if (difficulty === 'Intermediate') {
                            TOP_MOVE_SPEED += 1.0; // 積み上げごとの加速を1.5から1.0に緩和
                        } else if (difficulty === 'Advanced') {
                            TOP_MOVE_SPEED += 1.5; // 積み上げごとの加速を3.0から1.5に緩和
                        }

                        currentXOffset = offsetX; 
                        scoreDisplay.innerText = `スコア: ${stackCount}`;
                        addPigToStack(offsetX);
                    
                    if (stackCount >= 10) {
                        if (difficulty === 'Beginner') {
                            levelUp('Intermediate');
                        } else if (difficulty === 'Intermediate') {
                            levelUp('Advanced');
                        } else {
                            gameClear();
                        }
                    } else {
                        resetDroppingPig();
                    }
                        return;
                    }
                }

                // 失敗判定: 地面まで落下した場合
                if (dropY >= FIELD_HEIGHT - PIG_HEIGHT) {
                    droppingPig.style.top = (FIELD_HEIGHT - PIG_HEIGHT) + 'px';
                    gameOver();
                    return;
                }
            }

            requestAnimationFrame(animateDrop);
        }

        // --- スタックへの追加処理 ---
        function addPigToStack(offsetX) {
            const newPig = document.createElement('div');
            newPig.className = 'stacked-pig';
            // 積み上がった分だけ高い位置に配置
            newPig.style.bottom = (stackCount * PIG_HEIGHT) + 'px';
            newPig.style.left = offsetX + 'px'; 
            pig.appendChild(newPig);

            // 親要素（土台のブタ）を一段分下にずらすことで、タワー全体を下げる
            pig.style.bottom = (GROUND_BOTTOM - stackCount * PIG_HEIGHT) + 'px';
        }

        let pendingNextLevel = ''; // 次のレベルを一時保存

        // --- レベルアップ処理 ---
        function levelUp(nextLevel) {
            isFalling = false;
            isPaused = true; // 動きを一時停止
            pendingNextLevel = nextLevel;

            if (difficulty === 'Beginner' || difficulty === 'Intermediate') {
                const overlay = document.getElementById('stage-clear-overlay');
                const clearImg = document.getElementById('stage-clear-img');
                const clearText = document.getElementById('stage-clear-text');
                const nextBtn = document.getElementById('stage-clear-btn');

                if (difficulty === 'Beginner') {
                    clearImg.src = './image/first_stage_clear.png';
                    clearText.innerText = '初級クリアおめでとうだブー！';
                    nextBtn.innerText = '中級に挑戦する！';
                } else if (difficulty === 'Intermediate') {
                    clearImg.src = './image/2nd_stage_clear.png';
                    clearText.innerText = '中級クリアおめでとうだブー！';
                    nextBtn.innerText = '上級に挑戦する！';
                }
                overlay.style.display = 'flex';
            } else {
                executeLevelUp(nextLevel);
            }
        }

        // オーバーレイのボタンから呼ばれる関数
        window.continueToNextLevel = function() {
            document.getElementById('stage-clear-overlay').style.display = 'none';
            executeLevelUp(pendingNextLevel);
        };

        // --- カウントダウン演出 ---
        function runCountdown() {
            const overlay = document.getElementById('countdown-overlay');
            const display = document.getElementById('countdown-number');
            if (!overlay || !display) return;

            isPaused = true; // カウントダウン中は動きを止める
            overlay.style.display = 'flex';

            // カウントダウン中はブタ（土台と上部両方）を非表示にする
            pig.style.visibility = 'hidden';
            droppingPig.style.visibility = 'hidden';

            let count = 3;
            display.innerText = count;

            const interval = setInterval(() => {
                count--;
                if (count > 0) {
                    display.innerText = count;
                } else if (count === 0) {
                    display.innerText = "GO!";
                } else {
                    clearInterval(interval);
                    overlay.style.display = 'none';

                    // ゲーム開始に合わせてブタを表示する
                    pig.style.visibility = 'visible';
                    droppingPig.style.visibility = 'visible';

                    isPaused = false; // カウントダウン終了で動きを再開
                }
            }, 800); // 0.8秒間隔でカウント
        }

        // --- 一時停止・再開の切り替え ---
        window.togglePause = function() {
            // ゲームオーバー時やカウントダウン中は無効
            if (isGameOver || document.getElementById('countdown-overlay').style.display === 'flex') return;

            isPaused = !isPaused;
            const pauseBtn = document.getElementById('pause-btn');
            if (pauseBtn) {
                pauseBtn.innerText = isPaused ? 'ゲーム再開' : 'ゲーム一時停止';
            }
        };

        // --- ゲームスタート ---
        window.startGame = function() {
            const countdownOverlay = document.getElementById('countdown-overlay');
            if (countdownOverlay && countdownOverlay.style.display === 'flex') return;

            executeLevelUp(difficulty);
        };

        function executeLevelUp(nextLevel) {
            // 次のレベルへ進む時のみアラートを表示（画像を表示するレベルクリア時は表示しない）
            if (nextLevel !== 'Intermediate' && nextLevel !== 'Advanced' && nextLevel !== difficulty) {
                alert(`レベルクリア！次は ${nextLevel === 'Intermediate' ? '中級' : '上級'} だブー！`);
            }

            // 解放状況を更新
            const levelMap = { 'Beginner': 1, 'Intermediate': 2, 'Advanced': 3 };
            if (levelMap[nextLevel] > maxUnlockedLevel) {
                maxUnlockedLevel = levelMap[nextLevel];
            }
            
            // 状態をリセット
            isGameOver = false;
            isPaused = true;
            const pauseBtn = document.getElementById('pause-btn');
            if (pauseBtn) pauseBtn.innerText = 'ゲーム一時停止';

            document.getElementById('game-over').style.display = 'none';
            document.getElementById('game-clear').style.display = 'none';
            // クリア演出のお花を削除
            document.querySelectorAll('.clear-flower').forEach(f => f.remove());

            stackCount = 0;
            currentXOffset = 0;
            scoreDisplay.innerText = `スコア: ${stackCount}`;
            pigX = 225;
            droppingPigX = 225;
            moveDirection = 1;
            
            // 積まれたブタを削除
            document.querySelectorAll('.stacked-pig').forEach(p => p.remove());
            pig.style.bottom = GROUND_BOTTOM + 'px';
            pig.style.left = pigX + 'px';
            droppingPig.style.left = droppingPigX + 'px';
            
            applyDifficultySettings(nextLevel);
            resetDroppingPig();
            runCountdown(); // レベルアップ後にカウントダウン開始
        }

        // 現在の難易度を維持したままゲームをリスタートする関数
        window.resetGameSession = function() {
            executeLevelUp(difficulty);
        };

        function resetDroppingPig() {
            isFalling = false;
            dropY = 0;
            droppingPig.style.top = '0px';
            droppingPig.classList.remove('falling');
        }

        function gameOver() {
            isFalling = false;
            isGameOver = true;
            document.getElementById('game-over').style.display = 'block';
        }

    function gameClear() {
        isFalling = false;
        isGameOver = true;
        const clearImg = document.getElementById('game-clear-img');
        if (clearImg) clearImg.src = './image/game_clear.png';
        document.getElementById('game-clear').style.display = 'block';
        createFlowerField();
    }

    // --- お花畑の演出 ---
    function createFlowerField() {
        const flowers = ['🌸', '🌼', '🌷', '🌻', '🌺'];
        for (let i = 0; i < 100; i++) {
            const flower = document.createElement('div');
            flower.className = 'clear-flower';
            flower.innerText = flowers[Math.floor(Math.random() * flowers.length)];
            flower.style.position = 'absolute';
            flower.style.left = Math.random() * 100 + '%';
            flower.style.top = Math.random() * 100 + '%';
            flower.style.fontSize = (Math.random() * 30 + 50) + 'px';
            flower.style.zIndex = '5'; // ブタやメッセージの背後、または前景に調整
            flower.style.pointerEvents = 'none';
            field.appendChild(flower);
        }
    }

window.openManual = function() {
    const manualPanel = document.getElementById('manual-panel');
    const manualButton = document.getElementById('manual-btn');
    if (manualPanel) {
        manualPanel.showModal();
        if (manualButton) manualButton.setAttribute('aria-expanded', 'true');
        // 説明書を読んでいる間はゲームを一時停止する
        if (!isPaused) togglePause();
    }
};

window.closeManual = function() {
    const manualPanel = document.getElementById('manual-panel');
    const manualButton = document.getElementById('manual-btn');
    if (manualPanel) {
        manualPanel.close();
        if (manualButton) manualButton.setAttribute('aria-expanded', 'false');
    }
};

// モーダルの背景をクリックした時に閉じる機能
document.getElementById('manual-panel')?.addEventListener('click', (event) => {
    if (event.target.id === 'manual-panel') {
        closeManual();
    }
});