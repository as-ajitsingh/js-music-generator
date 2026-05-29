import * as Tone from 'tone';
import * as acorn from 'acorn';

const SCALES: { [key: string]: number[] } = {
  'major': [0, 2, 4, 5, 7, 9, 11],
  'minor': [0, 2, 3, 5, 7, 8, 10],
  'pentatonic': [0, 2, 4, 7, 9],
  'dorian': [0, 2, 3, 5, 7, 9, 10],
  'blues': [0, 3, 5, 6, 7, 10],
  'chromatic': [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
};

export interface NodeInfo {
  type: string;
  start: number;
  end: number;
}

export class MusicEngine {
  private static instance: MusicEngine;
  private synths: { [key: string]: Tone.PolySynth<any> } = {};
  private part: Tone.Part | null = null;
  private analyser: Tone.Analyser | null = null;
  private reverb: Tone.Reverb | null = null;
  private delay: Tone.FeedbackDelay | null = null;
  
  private currentScale = 'major';
  private currentKey = 'C';
  private onTriggerCallback: ((node: NodeInfo) => void) | null = null;

  private constructor() {
    this.initAudioChain();
  }

  public static getInstance(): MusicEngine {
    if (!MusicEngine.instance) {
      MusicEngine.instance = new MusicEngine();
    }
    return MusicEngine.instance;
  }

  private initAudioChain() {
    // 1. Reverb & Delay Effects
    this.reverb = new Tone.Reverb({ decay: 2.5, wet: 0.35 }).toDestination();
    this.delay = new Tone.FeedbackDelay("8n.", 0.2).connect(this.reverb);

    // 2. Map different constructs to synths routed through delay/reverb
    this.synths = {
      'VariableDeclaration': new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sine' },
        envelope: { attack: 0.05, decay: 0.1, sustain: 0.8, release: 0.8 }
      }).connect(this.delay),
      
      'FunctionDeclaration': new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.1, decay: 0.3, sustain: 0.6, release: 1.2 }
      }).connect(this.reverb),
      
      'IfStatement': new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'square' },
        envelope: { attack: 0.01, decay: 0.15, sustain: 0.2, release: 0.4 }
      }).connect(this.delay),
      
      'ForStatement': new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sawtooth' },
        envelope: { attack: 0.05, decay: 0.1, sustain: 0.4, release: 0.6 }
      }).connect(this.reverb),
      
      'ExpressionStatement': new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.02, decay: 0.08, sustain: 0.1, release: 0.2 }
      }).connect(this.delay),
      
      'default': new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sine' },
        envelope: { attack: 0.05, decay: 0.1, sustain: 0.5, release: 0.5 }
      }).connect(this.delay)
    };

    // 3. Analyser connected to Master Destination
    this.analyser = new Tone.Analyser('waveform', 256);
    Tone.getDestination().connect(this.analyser);

    // Set defaults
    Tone.getTransport().bpm.value = 140;
    Tone.getDestination().volume.value = -6; // Default safe volume
  }

  public async start(): Promise<void> {
    await Tone.start();
  }

  public stop(): void {
    Tone.getTransport().stop();
    Tone.getTransport().cancel();
    if (this.part) {
      this.part.dispose();
      this.part = null;
    }
  }

  public getAnalyser(): Tone.Analyser | null {
    return this.analyser;
  }

  public setBpm(bpm: number): void {
    Tone.getTransport().bpm.value = bpm;
  }

  public setVolume(volumePct: number): void {
    if (volumePct === 0) {
      Tone.getDestination().mute = true;
    } else {
      Tone.getDestination().mute = false;
      const dbVal = volumePct === 100 ? 0 : (volumePct - 100) * 0.4;
      Tone.getDestination().volume.value = dbVal;
    }
  }

  public setScale(scaleName: string): void {
    if (SCALES[scaleName]) {
      this.currentScale = scaleName;
    }
  }

  public setKey(keyName: string): void {
    this.currentKey = keyName;
  }

  public onNodeTrigger(callback: (node: NodeInfo) => void): void {
    this.onTriggerCallback = callback;
  }

  private getScaleNotes(): string[] {
    const notes = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    let rootIndex = notes.indexOf(this.currentKey);
    if (rootIndex === -1) rootIndex = 0;
    
    const scaleOffsets = SCALES[this.currentScale] || SCALES['major'];
    const scaleNotes: string[] = [];
    
    for (let octave = 3; octave <= 5; octave++) {
      scaleOffsets.forEach(offset => {
        const index = (rootIndex + offset) % 12;
        const noteName = notes[index];
        const adjustedOctave = octave + Math.floor((rootIndex + offset) / 12);
        scaleNotes.push(`${noteName}${adjustedOctave}`);
      });
    }
    return scaleNotes;
  }

  private getNoteForConstruct(type: string, scaleNotes: string[]): string {
    const mappings: { [key: string]: number } = {
      'VariableDeclaration': 0,
      'FunctionDeclaration': 4,
      'IfStatement': 2,
      'ForStatement': 6,
      'ExpressionStatement': 7,
      'Identifier': 1,
      'Literal': 3,
      'BinaryExpression': 5,
      'ReturnStatement': 8,
      'CallExpression': 9,
      'BlockStatement': 11,
      'ArrowFunctionExpression': 4
    };
    
    const index = mappings[type] ?? Math.floor(Math.random() * scaleNotes.length);
    return scaleNotes[index % scaleNotes.length];
  }

  private getDuration(type: string): string {
    if (type.includes('Statement')) return '8n';
    if (type.includes('Declaration')) return '4n';
    if (type === 'IfStatement' || type === 'ForStatement' || type === 'WhileStatement') return '4n';
    return '16n';
  }

  public translateCodeToMusic(code: string): void {
    this.stop();
    
    try {
      const ast = acorn.parse(code, { ecmaVersion: 2020, sourceType: 'module' });
      const events: any[] = [];
      let currentTime = 0;
      const scaleNotes = this.getScaleNotes();

      const walk = (node: any) => {
        if (!node) return;

        const type = node.type;
        const note = this.getNoteForConstruct(type, scaleNotes);
        const duration = this.getDuration(type);
        
        events.push({
          time: currentTime,
          note: note,
          duration: duration,
          synthType: this.synths[type] ? type : 'default',
          nodeInfo: {
            type: type,
            start: node.start,
            end: node.end
          }
        });

        currentTime += Tone.Time(duration).toSeconds();

        for (const key in node) {
          if (node[key] && typeof node[key] === 'object') {
            if (Array.isArray(node[key])) {
              node[key].forEach((child: any) => walk(child));
            } else if (node[key] && node[key].type) {
              walk(node[key]);
            }
          }
        }
      };

      walk(ast);

      this.part = new Tone.Part((time, event) => {
        const synth = this.synths[event.synthType] || this.synths['default'];
        synth.triggerAttackRelease(event.note, event.duration, time);
        
        if (this.onTriggerCallback) {
          Tone.Draw.schedule(() => {
            this.onTriggerCallback?.(event.nodeInfo);
          }, time);
        }
      }, events).start(0);

      Tone.getTransport().start();
    } catch (err) {
      throw err;
    }
  }
}

