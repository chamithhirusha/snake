"use client";

import { useEffect, useState, useRef } from "react";

type Position = { x: number; y: number };

const env = process.env;

const GRID_SIZE = parseInt(env.NEXT_PUBLIC_APP_GRID_SIZE || "20", 10);
const CELL_SIZE = parseInt(env.NEXT_PUBLIC_APP_CELL_SIZE || "22", 10);
const GAME_SPEED = parseInt(env.NEXT_PUBLIC_APP_GAME_SPEED || "120", 10);
const FAST_EFFECT = parseInt(env.NEXT_PUBLIC_APP_FAST_EFFECT || "60", 10); // faster speed when lemon eaten

// ---------------- Color Utils ----------------
const COLOR_PALETTE = [
  "#FF6B6B",
  "#FFD93D",
  "#6BCB77",
  "#4D96FF",
  "#FF6EC7",
  "#FFA15C",
  "#8E44AD",
  "#00C9A7",
  "#FF9F1C",
  "#3DDC97",
];

const getRandomBaseColor = () => {
  const index = Math.floor(Math.random() * COLOR_PALETTE.length);
  return COLOR_PALETTE[index];
};

const adjustColor = (hex: string, percent: number) => {
  const num = parseInt(hex.replace("#", ""), 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) * (1 + percent)));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) * (1 + percent)));
  const b = Math.min(255, Math.max(0, (num & 0xff) * (1 + percent)));
  return `rgb(${r}, ${g}, ${b})`;
};

// ---------------- Game Component ----------------
export default function Home() {
  const [snake, setSnake] = useState<Position[]>([
    { x: 10, y: 10 },
    { x: 10, y: 11 },
  ]);
  const [food, setFood] = useState<Position>({ x: 5, y: 5 });
  const [lemon, setLemon] = useState<Position | null>(null);
  const [bomb, setBomb] = useState<Position | null>(null);
  const [direction, setDirection] = useState<Position>({ x: 0, y: -1 });
  const [gameOver, setGameOver] = useState(false);
  const [bombHit, setBombHit] = useState(false);
  const [baseColor, setBaseColor] = useState(getRandomBaseColor());
  const [applesEaten, setApplesEaten] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [fast, setFast] = useState(false); // 🍋 effect
  const [paused, setPaused] = useState(false);
  const [time, setTime] = useState(0); // timer in seconds
  const appleBoostMode = env.NEXT_PUBLIC_APP_APPLE_BOOST_MODE === "true"; // ⚡ optional speed-up mode
  const [bombMode, setBombMode] = useState(
    env.NEXT_PUBLIC_APP_BOMB_MODE === "true",
  ); // enable/disable bombs

  const gameLoopRef = useRef<NodeJS.Timeout | null>(null);
  const restartButtonRef = useRef<HTMLButtonElement | null>(null);

  const randomPosition = (): Position => ({
    x: Math.floor(Math.random() * GRID_SIZE),
    y: Math.floor(Math.random() * GRID_SIZE),
  });

  const isOpposite = (newDir: Position) =>
    newDir.x === -direction.x && newDir.y === -direction.y;

  // ---------------- Keyboard Controls ----------------
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        setPaused((prev) => !prev);
        return;
      }

      const newDir =
        e.key === "ArrowUp"
          ? { x: 0, y: -1 }
          : e.key === "ArrowDown"
            ? { x: 0, y: 1 }
            : e.key === "ArrowLeft"
              ? { x: -1, y: 0 }
              : e.key === "ArrowRight"
                ? { x: 1, y: 0 }
                : null;

      if (newDir && !isOpposite(newDir)) setDirection(newDir);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [direction]);

  // ---------------- Game Loop ----------------
  useEffect(() => {
    if (gameOver || paused) return;

    // Determine current speed
    const speed = fast
      ? FAST_EFFECT
      : appleBoostMode
        ? Math.max(40, GAME_SPEED - applesEaten * 2) // faster per apple
        : GAME_SPEED;

    gameLoopRef.current = setInterval(() => {
      setSnake((prev) => {
        const head = prev[0];
        const newHead = { x: head.x + direction.x, y: head.y + direction.y };

        // Wall collision
        if (
          newHead.x < 0 ||
          newHead.x >= GRID_SIZE ||
          newHead.y < 0 ||
          newHead.y >= GRID_SIZE
        ) {
          clearInterval(gameLoopRef.current!);
          setGameOver(true);
          setHighScore((prevHigh) => Math.max(prevHigh, applesEaten));
          return prev;
        }

        // Self collision
        if (prev.some((seg) => seg.x === newHead.x && seg.y === newHead.y)) {
          clearInterval(gameLoopRef.current!);
          setGameOver(true);
          setHighScore((prevHigh) => Math.max(prevHigh, applesEaten));
          return prev;
        }

        const newSnake = [newHead, ...prev];

        // Eat apple
        if (newHead.x === food.x && newHead.y === food.y) {
          setFood(randomPosition());
          setApplesEaten((count) => count + 1);
        } else {
          newSnake.pop();
        }

        // Eat lemon 🍋 → make snake faster
        if (lemon && newHead.x === lemon.x && newHead.y === lemon.y) {
          setFast(true);
          setTimeout(() => setFast(false), 3000);
          setLemon(null);
        }

        // Eat bomb 💥
        if (bomb && newHead.x === bomb.x && newHead.y === bomb.y) {
          setBomb(null);
          setHighScore(0);
          setApplesEaten(0);
          clearInterval(gameLoopRef.current!);
          setBombHit(true);
          setGameOver(true);
          return newSnake;
        }

        return newSnake;
      });
    }, speed);

    return () => clearInterval(gameLoopRef.current!);
  }, [
    direction,
    food,
    gameOver,
    applesEaten,
    fast,
    lemon,
    bomb,
    paused,
    appleBoostMode,
  ]);

  // ---------------- Timer ----------------
  useEffect(() => {
    if (gameOver || paused) return;

    const timer = setInterval(() => {
      setTime((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [gameOver, paused]);

  // ---------------- Spawn Lemon ----------------
  useEffect(() => {
    if (!lemon && !gameOver && Math.random() < 0.02) {
      setLemon(randomPosition());
    }
  }, [snake, lemon, gameOver]);

  // ---------------- Spawn Bomb ----------------
  useEffect(() => {
    // Only spawn a bomb when there isn't one and the game is running
    if (!bomb && !gameOver && Math.random() < 0.01) {
      setBomb(randomPosition());
    }
  }, [snake, bomb, gameOver]);

  useEffect(() => {
    if (!bomb || gameOver) return;
    const timer = setTimeout(() => setBomb(null), 5000);
    return () => clearTimeout(timer);
  }, [bomb, gameOver]);

  // ---------------- Focus Restart Button ----------------
  useEffect(() => {
    if (gameOver && restartButtonRef.current) {
      restartButtonRef.current.focus();
    }
  }, [gameOver]);

  // ---------------- Start Game ----------------
  const startGame = () => {
    const color = getRandomBaseColor();
    setBaseColor(color);
    setSnake([
      { x: 10, y: 10 },
      { x: 10, y: 11 },
    ]);
    setDirection({ x: 0, y: -1 });
    setFood(randomPosition());
    setLemon(null);
    setBomb(null);
    setGameOver(false);
    setBombHit(false);
    setApplesEaten(0);
    setFast(false);
    setPaused(false);
    setTime(0); // reset timer
  };

  const togglePause = () => setPaused((prev) => !prev);

  // ---------------- Render ----------------
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "100vh",
        gap: "50px",
      }}
    >
      {/* Timer */}
      <div
        style={{
          fontSize: "2rem",
          fontWeight: "bold",
          color: "#fff",
          textShadow: "0 0 8px rgba(0,0,0,0.8)",
          zIndex: 10000,
        }}
      >
        ⏱️ {Math.floor(time / 60)}:{String(time % 60).padStart(2, "0")}
      </div>

      {/* Score Panel + Play/Pause + AppleBoost Toggle */}
      <div
        style={{
          display: "flex",
          gap: "15px",
          fontSize: "1.5rem",
          fontWeight: "bold",
          color: "#fff",
          textShadow: "0 0 6px rgba(0,0,0,0.7)",
          alignItems: "center",
          zIndex: 10,
        }}
      >
        <button
          onClick={togglePause}
          style={{
            background: "none",
            padding: "2px 6px",
            fontSize: "1rem",
            color: "#fff",
            cursor: "pointer",
            outline: "3px dashed rgba(255,255,255,0.4)",
            outlineOffset: "2px",
          }}
        >
          {paused ? "▶️" : "⏸️"}
        </button>
        <div>🏆 {highScore}</div>
        <div>🍎 {applesEaten}</div>
        <div>🍋‍🟩 {lemon ? 1 : 0}</div>
        {bombMode && <div>💥</div>}
        {appleBoostMode && <div>⚡</div>}
      </div>

      {/* Game Grid */}
      <div
        style={{
          width: `${GRID_SIZE * CELL_SIZE}px`,
          height: `${GRID_SIZE * CELL_SIZE}px`,
          position: "relative",
          border: `3px solid ${baseColor}`,
          borderRadius: "20px",
          overflow: "hidden",
          background: "linear-gradient(145deg, #0f0f0f, #1a1a1a)",
          boxShadow: `0 0 40px ${adjustColor(baseColor, 0.3)}`,
        }}
      >
        {/* Snake, Apple, Lemon, Bomb */}
        {snake.map((segment, index) => {
          const isHead = index === 0;
          const isTail = index === snake.length - 1;
          const prev = snake[index - 1];
          const next = snake[index + 1];

          let borderRadius = "0px";

          if (isHead) {
            if (direction.x === 1) borderRadius = "0 50% 50% 0";
            if (direction.x === -1) borderRadius = "50% 0 0 50%";
            if (direction.y === 1) borderRadius = "0 0 50% 50%";
            if (direction.y === -1) borderRadius = "50% 50% 0 0";
          } else if (isTail && prev) {
            const dx = segment.x - prev.x;
            const dy = segment.y - prev.y;
            if (dx === 1) borderRadius = "0 50% 50% 0";
            if (dx === -1) borderRadius = "50% 0 0 50%";
            if (dy === 1) borderRadius = "0 0 50% 50%";
            if (dy === -1) borderRadius = "50% 50% 0 0";
          } else if (prev && next) {
            const dx1 = segment.x - prev.x;
            const dy1 = segment.y - prev.y;
            const dx2 = next.x - segment.x;
            const dy2 = next.y - segment.y;
            const turning = dx1 !== dx2 || dy1 !== dy2;
            if (turning) {
              const r = "14px";
              if ((dx1 === 1 && dy2 === 1) || (dy1 === -1 && dx2 === -1))
                borderRadius = `0 ${r} 0 0`;
              if ((dx1 === -1 && dy2 === 1) || (dy1 === -1 && dx2 === 1))
                borderRadius = `${r} 0 0 0`;
              if ((dx1 === 1 && dy2 === -1) || (dy1 === 1 && dx2 === -1))
                borderRadius = `0 0 ${r} 0`;
              if ((dx1 === -1 && dy2 === -1) || (dy1 === 1 && dx2 === 1))
                borderRadius = `0 0 0 ${r}`;
            }
          }

          const headColor = adjustColor(baseColor, 0.2);
          const tailColor = adjustColor(baseColor, -0.1);

          return (
            <div
              key={index}
              style={{
                position: "absolute",
                width: CELL_SIZE,
                height: CELL_SIZE,
                left: segment.x * CELL_SIZE,
                top: segment.y * CELL_SIZE,
                backgroundColor: isHead
                  ? headColor
                  : isTail
                    ? tailColor
                    : baseColor,
                borderRadius,
                boxShadow: isHead ? `0 0 15px ${headColor}` : "none",
                transition: "all 0.12s ease",
              }}
            >
              {isHead && (
                <>
                  <div
                    style={{
                      position: "absolute",
                      width: 4,
                      height: 4,
                      background: "#000",
                      borderRadius: "50%",
                      top: direction.y !== 1 ? 6 : 12,
                      left: direction.x === 1 ? 14 : direction.x === -1 ? 4 : 8,
                    }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      width: 4,
                      height: 4,
                      background: "#000",
                      borderRadius: "50%",
                      top: direction.y === -1 ? 4 : 14,
                      left: direction.x === 1 ? 14 : direction.x === -1 ? 4 : 8,
                    }}
                  />
                </>
              )}
            </div>
          );
        })}

        {/* Apple */}
        <div
          style={{
            position: "absolute",
            width: CELL_SIZE,
            height: CELL_SIZE,
            left: food.x * CELL_SIZE,
            top: food.y * CELL_SIZE,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: CELL_SIZE - 4,
            filter: "drop-shadow(0 0 16px rgba(255,0,0,2))",
            transition: "all 0.1s ease",
          }}
        >
          🍎
        </div>

        {/* Lemon */}
        {lemon && (
          <div
            style={{
              position: "absolute",
              width: CELL_SIZE,
              height: CELL_SIZE,
              left: lemon.x * CELL_SIZE,
              top: lemon.y * CELL_SIZE,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: CELL_SIZE - 4,
              filter: "drop-shadow(0 0 16px rgba(255,255,0,0.8))",
              transition: "all 0.1s ease",
            }}
          >
            🍋‍🟩
          </div>
        )}

        {/* Bomb */}
        {bomb && (
          <div
            style={{
              position: "absolute",
              width: CELL_SIZE,
              height: CELL_SIZE,
              left: bomb.x * CELL_SIZE,
              top: bomb.y * CELL_SIZE,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: CELL_SIZE - 4,
              filter: "drop-shadow(0 0 16px rgba(255,0,0,0.8))",
              transition: "all 0.1s ease",
            }}
          >
            💥
          </div>
        )}

        {/* Overlay for Game Over or Pause */}
        {(gameOver || paused) && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0,0,0,0.7)",
              backdropFilter: "blur(6px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 9999,
              flexDirection: "column",
              color: "#fff",
              fontSize: "2rem",
              fontWeight: "bold",
              textAlign: "center",
            }}
          >
            <div>
              {gameOver
                ? bombHit
                  ? "💥 BOOM..!!! Lil bro destroyed.. "
                  : "Game Over!"
                : "😵‍💫 Paused, Bro need some rest"}
            </div>
            {gameOver && (
              <button
                ref={restartButtonRef}
                style={{
                  marginTop: "20px",
                  padding: "10px 20px",
                  fontSize: "1rem",
                  borderRadius: "10px",
                  border: "none",
                  background: baseColor,
                  color: "#000",
                  cursor: "pointer",
                  fontWeight: "bold",
                  outline: "3px solid rgba(255,255,255,0.4)",
                  outlineOffset: "2px",
                }}
                onClick={() => {
                  setBombHit(false);
                  startGame();
                }}
              >
                Restart
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
