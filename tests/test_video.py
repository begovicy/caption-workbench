import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from publish_video import publish,read_track

@unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"),"FFmpeg required")
class VideoTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory(prefix="caption test ")
        self.addCleanup(self.tmp.cleanup)
        self.root=Path(self.tmp.name)
        self.video=self.root/"original video.mp4"
        self.track=self.root/"captions.srt"
        self.track.write_text("1\n00:00:00,500 --> 00:00:02,000\nMerhaba dünya\n",encoding="utf-8")
        subprocess.run(["ffmpeg","-v","error","-f","lavfi","-i","color=black:s=320x240:r=24:d=3","-f","lavfi","-i","sine=frequency=440:duration=3","-c:v","libx264","-pix_fmt","yuv420p","-c:a","aac",str(self.video)],check=True)
        self.original=self.video.read_bytes()
    def test_selectable(self):
        out=self.root/"selectable.mp4"
        self.assertEqual(publish(self.video,self.track,out,language="tur")["cues"],1)
        s=subprocess.check_output(["ffmpeg","-v","error","-i",str(out),"-map","0:s:0","-f","srt","-"]).decode("utf-8")
        self.assertIn("Merhaba dünya",s)
        self.assertIn("00:00:00,500 --> 00:00:02,000",s)
        self.assertEqual(self.video.read_bytes(),self.original)
    def test_burned_visible_only_during_cue(self):
        out=self.root/"burned.mp4"
        publish(self.video,self.track,out,"burned")
        def frame(time):
            return subprocess.check_output(["ffmpeg","-v","error","-ss",str(time),"-i",str(out),"-frames:v","1","-f","rawvideo","-pix_fmt","gray","-"])
        before,inside,after=frame(.1),frame(1),frame(2.5)
        self.assertGreater(sum(v>180 for v in inside),20)
        self.assertLess(sum(v>180 for v in before),5)
        self.assertLess(sum(v>180 for v in after),5)
    def test_no_overwrite(self):
        out=self.root/"existing.mp4";out.write_bytes(b"keep")
        with self.assertRaises(ValueError):publish(self.video,self.track,out)
        self.assertEqual(out.read_bytes(),b"keep")
    def test_reject_overlapping(self):
        self.track.write_text("1\n00:00:00,000 --> 00:00:02,000\nA\n\n2\n00:00:01,000 --> 00:00:03,000\nB\n",encoding="utf-8")
        with self.assertRaisesRegex(ValueError,"Overlapping"):read_track(self.track)
    def test_out_of_media(self):
        self.track.write_text("1\n00:00:00,000 --> 00:00:04,000\nA\n",encoding="utf-8")
        out=self.root/"bad.mp4"
        with self.assertRaisesRegex(ValueError,"after the media"):publish(self.video,self.track,out)
        self.assertFalse(out.exists())
    def test_markup_rejected(self):
        self.track.write_text("1\n00:00:00,000 --> 00:00:01,000\n{\\an8}Hello\n",encoding="utf-8")
        with self.assertRaisesRegex(ValueError,"markup"):read_track(self.track)

if __name__=="__main__":unittest.main(verbosity=2)
