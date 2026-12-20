"""Testes estruturais e determinísticos. Não carregam pesos nem executam inferência."""
import json
import math
import subprocess
import sys
import tempfile
import unittest
from copy import deepcopy
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
import maestro_ia as m

class ConfigTests(unittest.TestCase):
    def setUp(self):
        self.doc=m.load_document()
        self.cfg=m.resolve_config(self.doc)

    def test_default_full_quality(self):
        self.assertEqual(m.selected_engines(self.cfg),list(m.ENGINES))
        self.assertEqual(self.cfg["input"]["maxDurationSeconds"],600)
        self.assertGreater(self.cfg["input"]["maxBytes"],600*192000*2*4+44)
        self.assertIsNone(self.cfg["output"]["maxPitchFramesPerEngine"])
        self.assertIsNone(self.cfg["output"]["maxBasicPitchNotes"])

    def test_presets_profiles_and_instruments(self):
        for profile in self.doc["profiles"]:
            m.resolve_config(self.doc,profile=profile)
        for instrument in self.doc["instruments"]:
            m.resolve_config(self.doc,instruments=[instrument])
        for engine, presets in self.doc["enginePresets"].items():
            for preset in presets:
                m.resolve_config(self.doc,presets={engine:preset})

    def test_order_and_instrument_union(self):
        document=deepcopy(self.doc)
        document["overrides"]={"engines":{"basicPitch":{"frameThreshold":0.44}}}
        cfg=m.resolve_config(document,profile="strict",instruments=["electric_bass","violin"],
          presets={"basicPitch":"sensitive"},overrides={"engines":{"basicPitch":{"frameThreshold":0.29}}})
        self.assertEqual(cfg["pitch"]["minHz"],28.0)
        self.assertEqual(cfg["pitch"]["maxHz"],4200.0)
        self.assertEqual(cfg["engines"]["basicPitch"]["onsetThreshold"],0.45)
        self.assertEqual(cfg["engines"]["basicPitch"]["frameThreshold"],0.29)
        self.assertEqual(self.doc["defaults"]["engines"]["basicPitch"]["frameThreshold"],0.30)

    def test_instrument_conflicts_and_unknown_keys(self):
        document=deepcopy(self.doc)
        document["instruments"]["piano"]["overrides"]={"pitch":{"fallbackConfidence":0.3}}
        document["instruments"]["violin"]["overrides"]={"pitch":{"fallbackConfidence":0.8}}
        with self.assertRaises(m.ConfigurationError):
            m.resolve_config(document,instruments=["piano","violin"])
        for overrides in ({"pitch":{"wrong":3}},{"pitch":{"minHz":1000,"maxHz":100}},
                          {"engines":{"swiftf0":{"sampleRateHz":44100}}},
                          {"execution":{"device":"cuda"}},{"input":{"maxDurationSeconds":601}},{"input":{"readBufferBytes":65536.0}},
                          {"pitch":{"chunking":{"coreSeconds":10,"overlapSeconds":5}}},
                          {"engines":{"pesto":{"predictArguments":{"step_size":7}}}},
                          {"engines":{"basicPitch":{"onsetThreshold":True}}}):
            with self.subTest(overrides=overrides),self.assertRaises(m.ConfigurationError):
                m.resolve_config(self.doc,overrides=overrides)
        with self.assertRaises(m.ConfigurationError):
            m.resolve_config(self.doc,instruments=["all","piano"])

    def test_legacy_and_cli(self):
        cfg=m.resolve_config(self.doc,overrides=m.parse_override('{"enable_highpass":false,"basic_pitch_min_note_ms":42,"chordino_output":"simplechord"}'))
        self.assertEqual(cfg["engines"]["basicPitch"]["minNoteLengthMs"],42)
        process=subprocess.run([sys.executable,str(m.ROOT/"maestro_ia.py"),"--dry-run","--profile","chords_only","--engine-preset","btc=large_170","--set","postprocessing.chords.minDurationSeconds=0.08"],capture_output=True,text=True)
        self.assertEqual(process.returncode,0,process.stderr)
        result=json.loads(process.stdout)
        self.assertEqual(result["execution"]["mode"],"chords")
        self.assertEqual(result["engines"]["btc"]["vocabulary"],"170")
        self.assertEqual(result["postprocessing"]["chords"]["minDurationSeconds"],0.08)
        with self.assertRaises(m.ConfigurationError):
            m.parse_json('{"x":1,"x":2}')
        with self.assertRaises(m.ConfigurationError):
            m.parse_json('{"x":1e999}')

    def test_duration_and_size_for_path(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory,"test.wav")
            path.write_bytes(b"wav")
            info=SimpleNamespace(format="WAV",frames=600*48000,samplerate=48000,channels=2)
            with patch.dict(sys.modules,{"soundfile":SimpleNamespace(info=lambda _:info)}):
                self.assertEqual(m.read_audio_metadata(path,self.cfg)[1],600)
                info.frames+=1
                with self.assertRaisesRegex(ValueError,"excede"):
                    m.read_audio_metadata(path,self.cfg)
                info.frames-=1
                tiny=m.resolve_config(self.doc,overrides={"input":{"maxBytes":2}})
                with self.assertRaisesRegex(ValueError,"maxBytes"):
                    m.read_audio_metadata(path,tiny)

    def test_short_chords_and_gaps(self):
        cfg=self.cfg
        events=[(0,"C"),(.1,"D"),(.2,"C"),(.4,"C"),(.6,"G")]
        result=m.merge_chord_events(events,0.8,cfg)
        self.assertEqual([s["chord"] for s in result],["C","D","C","G"])
        self.assertEqual(result[2]["end"],.6)
        # Filtering must not bridge an intervening short chord.
        cfg=m.resolve_config(self.doc,overrides={"postprocessing":{"chords":{"minDurationSeconds":0.07}}})
        result=m.merge_chord_events([(0,"C"),(.2,"D"),(.24,"C")],.5,cfg)
        self.assertEqual(len(result),2)
        self.assertEqual(result[0]["end"],.2)
        self.assertEqual(result[1]["start"],.24)
        self.assertEqual(m.merge_chord_events([(0,"C"),(2,"D")],1,cfg),[{"chord":"C","start":0.0,"end":1.0}])

    def test_pitch_export_limit(self):
        try:
            import numpy
        except ImportError:
            self.skipTest("numpy não instalado")
        raw=[(i/100,440.0,0.9) for i in range(1000)]
        result=m.summarize_frames(raw[:],"pesto",self.cfg)
        self.assertEqual(len(result["frames"]),1000)
        limited=m.resolve_config(self.doc,overrides={"output":{"maxPitchFramesPerEngine":25}})
        result=m.summarize_frames(raw[:],"pesto",limited)
        self.assertEqual(len(result["frames"]),25)
        self.assertTrue(result["truncated"])
        self.assertEqual(result["total_frames"],1000)
        self.assertEqual(result["frames"][-1]["time_s"],9.99)

    def test_pitch_chunk_offsets_for_ten_minutes(self):
        try:
            import numpy as np
        except ImportError:
            self.skipTest("numpy não instalado")
        class FakeSound:
            def __init__(self, path): self.position=0
            def __enter__(self): return self
            def __exit__(self,*args): pass
            def seek(self, position): self.position=position
            def read(self, frames, **kw): return np.zeros((frames,2),dtype=np.float32)
        class FakeDetector:
            def detect(self, mono, sr):
                return SimpleNamespace(timestamps=np.arange(len(mono))/10.0,
                  pitch_hz=np.full(len(mono),440.),confidence=np.full(len(mono),.9))
        with patch.dict(sys.modules,{"soundfile":SimpleNamespace(SoundFile=FakeSound),"swift_f0":SimpleNamespace(SwiftF0=FakeDetector)}),patch.object(m,"resample_audio",side_effect=lambda mono,*args:mono):
            result=m.run_pitch("swiftf0","fake.wav",(10,600.0,6000,2),self.cfg)
        self.assertEqual(result["total_frames"],6000)
        self.assertEqual(result["frames"][0]["time_s"],0.0)
        self.assertEqual(result["frames"][-1]["time_s"],599.9)
        self.assertEqual(len({r["time_s"] for r in result["frames"]}),6000)

    def test_partial_and_fail_fast(self):
        with patch.object(m,"read_audio_metadata",return_value=(48000,1.0,48000,2)),patch.object(m,"run_pitch",side_effect=ImportError("missing")),patch.object(m,"run_chordino",return_value={"engine":"chordino","segments":[]}),patch.object(m,"run_btc",return_value={"engine":"btc","segments":[]}),patch.object(m,"run_basic_pitch",return_value={"engine":"basic_pitch","notes":[]}):
            result,code=m.analyze("fake.wav",self.cfg)
            self.assertEqual(result["status"],"PartialSuccess")
            self.assertEqual(code,0)
            cfg=m.resolve_config(self.doc,overrides={"execution":{"continueOnEngineFailure":False}})
            result,code=m.analyze("fake.wav",cfg)
            self.assertEqual(result["engine_status"]["basic_pitch"],"Skipped")
            self.assertEqual(code,1)

if __name__=="__main__":
    unittest.main()
