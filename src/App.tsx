import { useState, useCallback, useRef, useEffect } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { MusicEngine } from './MusicEngine';
import type { NodeInfo } from './MusicEngine';
import './App.css';

const PRESETS = [
  {
    name: 'Melodic Arpeggio',
    description: 'Clean variables and arithmetic calculations producing an uplifting loop.',
    code: `// Melodic Arpeggio
const root = 60;
const rate = 1.25;

function process(input) {
  const multiplier = 3;
  const output = input * multiplier + rate;
  return output;
}

process(root);
`
  },
  {
    name: 'Conditional Beats',
    description: 'If-else statements and comparisons generating rhythmic patterns.',
    code: `// Conditional Beats
const velocity = 80;
const threshold = 50;

function checkRhythm(step) {
  if (step > threshold) {
    const play = true;
    return play;
  } else {
    for (let i = 0; i < 4; i++) {
      const subStep = i * 10;
    }
    return false;
  }
}

checkRhythm(velocity);
`
  },
  {
    name: 'Recursive Bach',
    description: 'Recursive functions that walk depths to build complex fractal melodies.',
    code: `// Recursive Bach
const seed = 5;

function fib(n) {
  if (n <= 1) {
    return n;
  }
  return fib(n - 1) + fib(n - 2);
}

fib(seed);
`
  }
];

const CONSTRUCTS = [
  { type: 'VariableDeclaration', name: 'Variable', instrument: 'Sine Lead', note: 'Root (1st)' },
  { type: 'FunctionDeclaration', name: 'Function', instrument: 'Warm Poly', note: 'Fifth (5th)' },
  { type: 'IfStatement', name: 'If Statement', instrument: 'Square Pluck', note: 'Third (3rd)' },
  { type: 'ForStatement', name: 'For Loop', instrument: 'Saw Lead', note: 'Seventh (7th)' },
  { type: 'ExpressionStatement', name: 'Expression', instrument: 'Tri Bell', note: 'Octave (8th)' },
  { type: 'CallExpression', name: 'Call Expr', instrument: 'Poly Arp', note: 'Oct + 3rd' }
];

function App() {
  const [code, setCode] = useState(PRESETS[0].code);
  const [error, setError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [bpm, setBpm] = useState(140);
  const [volume, setVolume] = useState(80);
  const [key, setKey] = useState('C');
  const [scale, setScale] = useState('major');
  const [activeNode, setActiveNode] = useState<NodeInfo | null>(null);
  const [nowPlayingCode, setNowPlayingCode] = useState<string>('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Sync volume, bpm, scale, key to MusicEngine when they change
  useEffect(() => {
    const engine = MusicEngine.getInstance();
    engine.setBpm(bpm);
  }, [bpm]);

  useEffect(() => {
    const engine = MusicEngine.getInstance();
    engine.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    const engine = MusicEngine.getInstance();
    engine.setKey(key);
  }, [key]);

  useEffect(() => {
    const engine = MusicEngine.getInstance();
    engine.setScale(scale);
  }, [scale]);

  // Real-time audio visualizer loop
  useEffect(() => {
    let animationFrameId: number;

    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const width = canvas.width;
      const height = canvas.height;

      // Dark trail clear
      ctx.fillStyle = 'rgba(8, 8, 12, 0.2)';
      ctx.fillRect(0, 0, width, height);

      const engine = MusicEngine.getInstance();
      const analyser = engine.getAnalyser();

      // Draw subtle grid lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)';
      ctx.lineWidth = 1;
      for (let i = 0; i < width; i += 40) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, height);
        ctx.stroke();
      }
      for (let i = 0; i < height; i += 30) {
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(width, i);
        ctx.stroke();
      }

      if (!isPlaying || !analyser) {
        // Flat center line
        ctx.beginPath();
        ctx.moveTo(0, height / 2);
        ctx.lineTo(width, height / 2);
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.3)';
        ctx.lineWidth = 2;
        ctx.shadowBlur = 8;
        ctx.shadowColor = 'rgba(168, 85, 247, 0.5)';
        ctx.stroke();
        ctx.shadowBlur = 0;
        return;
      }

      const values = analyser.getValue() as Float32Array;

      // Draw background spectrum bars
      ctx.fillStyle = 'rgba(168, 85, 247, 0.04)';
      const barCount = 40;
      const barWidth = width / barCount;
      for (let i = 0; i < barCount; i++) {
        const valIdx = Math.floor(i * (values.length / barCount));
        const val = Math.abs(values[valIdx] || 0) * 1.5;
        const barHeight = val * height;
        ctx.fillRect(i * barWidth + 1, height - barHeight, barWidth - 2, barHeight);
      }

      // Draw glowing waveform
      ctx.beginPath();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#06b6d4'; // neon cyan
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#06b6d4';

      const sliceWidth = width / values.length;
      let x = 0;

      for (let i = 0; i < values.length; i++) {
        const v = values[i] || 0;
        const y = (v * (height / 2) * 0.9) + (height / 2);

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
        x += sliceWidth;
      }

      ctx.lineTo(width, height / 2);
      ctx.stroke();
      ctx.shadowBlur = 0;

      animationFrameId = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [isPlaying]);

  // Subscribe to code node triggers
  useEffect(() => {
    const engine = MusicEngine.getInstance();
    engine.onNodeTrigger((node) => {
      setActiveNode(node);
      if (node && node.start !== undefined && node.end !== undefined) {
        const snippet = code.substring(node.start, node.end);
        setNowPlayingCode(snippet.trim());
      }
    });

    return () => {
      engine.onNodeTrigger(() => {});
    };
  }, [code]);

  // Pulse flash timer
  useEffect(() => {
    if (!activeNode) return;
    const timer = setTimeout(() => {
      setActiveNode(null);
    }, 200);
    return () => clearTimeout(timer);
  }, [activeNode]);

  const handlePlay = useCallback(async () => {
    setError(null);
    try {
      const engine = MusicEngine.getInstance();
      await engine.start();
      engine.setBpm(bpm);
      engine.setVolume(volume);
      engine.setKey(key);
      engine.setScale(scale);
      engine.translateCodeToMusic(code);
      setIsPlaying(true);
    } catch (err: any) {
      setError(err.toString());
      setIsPlaying(false);
    }
  }, [code, bpm, volume, key, scale]);

  const handleStop = useCallback(() => {
    const engine = MusicEngine.getInstance();
    engine.stop();
    setIsPlaying(false);
    setActiveNode(null);
    setNowPlayingCode('');
  }, []);

  const onChange = useCallback((value: string) => {
    setCode(value);
  }, []);

  const loadPresetCode = (presetCode: string) => {
    handleStop();
    setCode(presetCode);
  };

  return (
    <div className="app-container">
      <header>
        <div className="logo-section">
          <h1>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--accent-purple)' }}>
              <path d="M9 18V5l12-2v13"></path>
              <circle cx="6" cy="18" r="3"></circle>
              <circle cx="18" cy="16" r="3"></circle>
            </svg>
            JS Music Generator
          </h1>
          <div className="subtitle">Convert Abstract Syntax Trees into ambient musical sequences</div>
        </div>
        <div className="header-controls">
          {!isPlaying ? (
            <button className="btn play-btn" onClick={handlePlay}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="5 3 19 12 5 21 5 3"></polygon>
              </svg>
              Compile & Play
            </button>
          ) : (
            <button className="btn stop-btn" onClick={handleStop}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <rect x="4" y="4" width="16" height="16" rx="2"></rect>
              </svg>
              Stop Transmit
            </button>
          )}
        </div>
      </header>

      <main>
        <div className="left-column">
          <div className="glass-panel" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
            <div className="panel-header">
              <div className="panel-title">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="16 18 22 12 16 6"></polyline>
                  <polyline points="8 6 2 12 8 18"></polyline>
                </svg>
                Source Code Editor
              </div>
            </div>
            <div className="editor-wrapper" style={{ flex: 1 }}>
              <CodeMirror
                value={code}
                height="450px"
                theme="dark"
                extensions={[javascript({ jsx: true })]}
                onChange={onChange}
                className="codemirror-editor"
              />
            </div>
          </div>

          <div className="glass-panel">
            <div className="panel-header">
              <div className="panel-title">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path>
                  <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path>
                </svg>
                Presets Library
              </div>
            </div>
            <div className="presets-grid">
              {PRESETS.map((preset) => (
                <div
                  key={preset.name}
                  className="preset-card"
                  onClick={() => loadPresetCode(preset.code)}
                >
                  <div className="preset-name">{preset.name}</div>
                  <div className="preset-desc">{preset.description}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="right-column">
          <div className="glass-panel">
            <div className="panel-header">
              <div className="panel-title">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                </svg>
                Oscilloscope Visualizer
              </div>
            </div>
            <div className="visualizer-wrapper">
              <canvas
                ref={canvasRef}
                className="visualizer-canvas"
                width={500}
                height={180}
              />
            </div>
          </div>

          <div className="glass-panel">
            <div className="panel-header">
              <div className="panel-title">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="3"></circle>
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
                </svg>
                Synthesizer Controls
              </div>
            </div>
            <div className="controls-grid">
              <div className="control-group">
                <div className="control-label">
                  Tempo <span>BPM</span>
                </div>
                <div className="slider-container">
                  <input
                    type="range"
                    min="60"
                    max="240"
                    value={bpm}
                    onChange={(e) => setBpm(parseInt(e.target.value))}
                    className="control-slider"
                  />
                  <span className="control-value">{bpm}</span>
                </div>
              </div>

              <div className="control-group">
                <div className="control-label">
                  Volume <span>GAIN</span>
                </div>
                <div className="slider-container">
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={volume}
                    onChange={(e) => setVolume(parseInt(e.target.value))}
                    className="control-slider"
                  />
                  <span className="control-value">{volume}%</span>
                </div>
              </div>

              <div className="control-group">
                <label className="control-label">Root Key</label>
                <select
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  className="control-select"
                >
                  {['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].map((k) => (
                    <option key={k} value={k}>{k}</option>
                  ))}
                </select>
              </div>

              <div className="control-group">
                <label className="control-label">Musical Scale</label>
                <select
                  value={scale}
                  onChange={(e) => setScale(e.target.value)}
                  className="control-select"
                >
                  <option value="major">Major (Ionian)</option>
                  <option value="minor">Natural Minor</option>
                  <option value="pentatonic">Pentatonic</option>
                  <option value="dorian">Dorian Mode</option>
                  <option value="blues">Blues Scale</option>
                  <option value="chromatic">Chromatic</option>
                </select>
              </div>
            </div>
          </div>

          <div className="glass-panel">
            <div className="panel-header">
              <div className="panel-title">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                  <line x1="9" y1="3" x2="9" y2="21"></line>
                  <line x1="15" y1="3" x2="15" y2="21"></line>
                  <line x1="3" y1="9" x2="21" y2="9"></line>
                  <line x1="3" y1="15" x2="21" y2="15"></line>
                </svg>
                AST Synthesizer Matrix
              </div>
            </div>
            <div className="constructs-grid">
              {CONSTRUCTS.map((item) => {
                const isActive = activeNode?.type === item.type;
                return (
                  <div
                    key={item.type}
                    className={`construct-card ${isActive ? `active-${item.type}` : ''}`}
                  >
                    <span className="construct-type">{item.name}</span>
                    <div className="construct-meta">
                      <span>{item.instrument}</span>
                      <span>{item.note}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {isPlaying && nowPlayingCode && (
            <div className="glass-panel now-playing-hud">
              <div className="hud-meta">Active AST Node Transmit</div>
              <div className="hud-details">
                <div className="hud-code">{nowPlayingCode}</div>
              </div>
            </div>
          )}
        </div>
      </main>

      {error && (
        <div className="error-console">
          <h3>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="8" x2="12" y2="12"></line>
              <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
            AST Parser Error
          </h3>
          <pre>{error}</pre>
        </div>
      )}

      <footer>
        <p>Built with Tone.js, Acorn AST, and React 19</p>
        <div>
          <a href="https://tonejs.github.io/" target="_blank" rel="noreferrer">Tone.js Docs</a>
        </div>
      </footer>
    </div>
  );
}

export default App;

