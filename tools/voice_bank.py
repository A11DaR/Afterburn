"""Prepare bilingual speech assets. See warning_voices.py for prerequisites.
English radio also uses the RMS and AWB voices supplied by Flite.
Run python tools/voice_bank.py --rhvoice /path/to/RHVoice-test
"""
import json
import argparse
from xml.sax.saxutils import escape
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess
import numpy as np
from scipy.io import wavfile
from scipy.ndimage import uniform_filter1d, maximum_filter1d
from scipy.signal import butter, resample_poly, sosfilt
from warning_voices import OUTPUT, RATE, load_english, render_english, clean_take

def band(a,low,high):
    return sosfilt(butter(2,[low,high],btype='bandpass',fs=RATE,output='sos'),a)

def master(a,radio):
    # Short look-ahead compressor. Bring out quiet consonants without clipping vowels.
    a = band(a,225,4050) if radio else band(a,98,9000)
    a += (.42 if radio else .23)*band(a,1500,3750)
    a /= max(1e-6, np.sqrt(np.mean(a*a)))
    env = uniform_filter1d(maximum_filter1d(np.abs(a),900),1200)
    a *= np.clip((2.0 / np.maximum(.1,env))**.64,.27,1.55)
    a = np.tanh(a*(.50 if radio else .26))
    return a / np.sqrt(np.mean(a*a)) * (.175 if radio else .20)

def render_calls(out,exe):
    meta = (OUTPUT.parents[1]/'voice-lines.js').read_text()
    lines = json.loads(meta.split('LINES=')[1].rstrip(';\n'))
    ens = {k:load_english(k) for k in ['slt','awb','rms']}
    voices = {'tower':('slt',188,101,96,100),'pilot':('rms',115,74,103,91),
              'wing':('awb',126,94,110,95),'control':('awb',109,84,98,94)}
    rand = np.random.default_rng(70)
    with TemporaryDirectory() as work:
        for lang in ['ru','en']:
            folder = out / 'radio' / lang
            folder.mkdir(exist_ok=True,parents=True)
            for key,(role,ru,en) in lines.items():
                model,hz,pitch,rate,formant = voices[role]
                tmp = Path(work)/'voice.wav'
                if lang=='en':
                    render_english(ens[model],tmp,key,en,0,
                         {'int_f0_target_mean':hz,'int_f0_target_stddev':hz*.135,'duration_stretch':.966})
                    a = clean_take(tmp)
                else:
                    text = f'<speak><prosody rate="{rate}%" pitch="{pitch}%">{escape(ru)}</prosody></speak>'
                    subprocess.run([exe,'-s','-p','Elena','-o',str(tmp)],input=text.encode(),check=True)
                    a = resample_poly(clean_take(tmp),100,formant)
                a = np.pad(master(a,True),(1320,2540))
                t=np.arange(len(a))/RATE
                # A short squelch at the edges, and low-level carrier noise behind the voice.
                hiss=band(rand.normal(size=len(a)),450,4050)
                a += hiss*(.016+.20*np.exp(-t*88)+.125*np.exp(-np.abs(t-t[-1]+.081)*52))
                a *= np.clip(np.minimum(t,t[-1]-t)*180,0,1)
                a = resample_poly(a,320,441)
                wavfile.write(folder/(key+'.wav'),16000,np.rint(np.clip(a,-.94,.94)*32767).astype('<i2'))

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--rhvoice',required=True)
    args=parser.parse_args()
    with TemporaryDirectory() as work:
        root=Path(work)
        subprocess.run(['python3',str(Path(__file__).with_name('warning_voices.py')),
                        '--rhvoice',args.rhvoice,'--output',str(root)],check=True)
        for path in root.rglob('*.wav'):
            rate,pcm=wavfile.read(path)
            a=master(pcm/32768.,False)
            a*=min(1,.94/np.max(np.abs(a)))
            wavfile.write(OUTPUT/path.relative_to(root),rate,np.rint(32767*a).astype('<i2'))
    render_calls(OUTPUT,args.rhvoice)
if __name__=='__main__':
    main()
